// POPs — Demandas de redação (fila de POPs a escrever por setor). Ver lib/pops/demandas.ts.
// GET  /api/pops/demandas            → confere a fila (anda o que andou) e lista tudo
//      quem vê: admin do módulo, quem tem papel em alguma área; os demais só as próprias
// POST /api/pops/demandas { acao }   → só o admin do módulo
//   criar { area_id, titulo, escritor_id, prioridade, modelo_codigo?, pop_codigo? }
//   cancelar { id, motivo } · escritor { id, escritor_id } · mover { id, direcao: -1|1 }
import { NextRequest, NextResponse } from 'next/server'
import { autenticar } from '@/lib/auth/server'
import { auditarPop } from '@/lib/pops/auditoria'
import { supabaseAdmin } from '@/lib/server/supabase-admin'
import { migrationFaltou } from '@/lib/marketing/erros'
import { atorDe, erro, erroBanco, usuarioAtivo, usuariosMin } from '@/lib/pops/server'
import { ehAdminPops, uuidValido } from '@/lib/pops/regras'
import type { Prioridade } from '@/lib/pops/demandas'
import {
  MSG_MIGRATION_DEMANDAS, cancelarDemanda, carregarDemanda, carregarDemandas, criarDemanda, moverNaFila,
  sincronizarDemandas, trocarEscritor,
} from '@/lib/pops/demandas-server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

let ultimaSync = 0

export async function GET(req: NextRequest) {
  const auth = await autenticar(req)
  if (!auth) return erro('Não autenticado', 401)
  try {
    const ator = await atorDe(auth)
    if (Date.now() - ultimaSync > 20_000) {
      ultimaSync = Date.now()
      await sincronizarDemandas().catch((e) => console.error('[pops-demandas] sync', e))
    }
    let demandas
    try { demandas = await carregarDemandas() } catch (e) {
      if (migrationFaltou(e)) return NextResponse.json({ migracaoFaltando: true, mensagem: MSG_MIGRATION_DEMANDAS, demandas: [] })
      throw e
    }
    const veTudo = ehAdminPops(ator) || ator.papeisArea.length > 0
    if (!veTudo) demandas = demandas.filter((d) => d.escritor_id === auth.userId)
    const popIds = [...new Set(demandas.map((d) => d.pop_id).filter(Boolean) as string[])]
    const [areas, pops, papeis, modelos] = await Promise.all([
      supabaseAdmin.from('pops_areas').select('id, sigla, nome, ativo').order('sigla'),
      popIds.length ? supabaseAdmin.from('pops').select('id, codigo').in('id', popIds) : Promise.resolve({ data: [] }),
      supabaseAdmin.from('pops_area_papeis').select('area_id, user_id, papel'),
      supabaseAdmin.from('pops').select('codigo, titulo').eq('eh_template', true).eq('arquivado', false).order('codigo'),
    ])
    const usuarios = await usuariosMin([
      ...demandas.map((d) => d.escritor_id),
      ...((papeis.data || []) as { user_id: string }[]).map((p) => p.user_id),
    ])
    const codigos: Record<string, string> = {}
    for (const p of (pops.data || []) as { id: string; codigo: string }[]) codigos[p.id] = p.codigo
    return NextResponse.json({
      demandas, areas: areas.data || [], papeis: papeis.data || [], usuarios, codigos, modelos: modelos.data || [],
      eu: { id: auth.userId, admin: ehAdminPops(ator), veTudo },
    })
  } catch (e) { return erroBanco(e) }
}

export async function POST(req: NextRequest) {
  const auth = await autenticar(req)
  if (!auth) return erro('Não autenticado', 401)
  let body: Record<string, unknown>
  try { body = await req.json() } catch { return erro('JSON inválido') }
  try {
    const ator = await atorDe(auth)
    if (!ehAdminPops(ator)) return erro('Só o admin do módulo de POPs mexe nas demandas.', 403)
    const acao = String(body.acao || '')

    if (acao === 'criar') {
      const areaId = String(body.area_id || '')
      const titulo = String(body.titulo || '').trim()
      const escritor = String(body.escritor_id || '')
      const prioridade = String(body.prioridade || 'B') as Prioridade
      if (!uuidValido(areaId)) return erro('Escolha a área.')
      if (!titulo || titulo.length > 160) return erro('Título obrigatório (até 160 caracteres).')
      if (!uuidValido(escritor) || !(await usuarioAtivo(escritor))) return erro('Escolha quem escreve.')
      if (!['A', 'B', 'R', 'C'].includes(prioridade)) return erro('Prioridade inválida.')
      let popId: string | null = null
      const popCodigo = String(body.pop_codigo || '').trim().toUpperCase()
      if (popCodigo) {
        const { data } = await supabaseAdmin.from('pops').select('id').eq('codigo', popCodigo).maybeSingle()
        if (!data) return erro(`Não achei o POP ${popCodigo}.`)
        popId = (data as { id: string }).id
      }
      const d = await criarDemanda({
        area_id: areaId, titulo, escritor_id: escritor, prioridade, pop_id: popId,
        modelo_codigo: String(body.modelo_codigo || '') || null,
      }, auth.userId)
      await auditarPop(auth, 'demanda_criar', { id: d.id, titulo })
      await sincronizarDemandas().catch(() => {})
      return NextResponse.json({ ok: true, id: d.id }, { status: 201 })
    }

    const id = String(body.id || '')
    if (!uuidValido(id)) return erro('Demanda inválida.')
    const d = await carregarDemanda(id)
    if (!d) return erro('Demanda não encontrada.', 404)

    if (acao === 'cancelar') {
      const motivo = String(body.motivo || '').trim()
      if (motivo.length < 3) return erro('Diga o motivo.')
      if (d.situacao === 'cancelada' || d.situacao === 'publicada') return erro('Esta demanda já terminou.')
      await cancelarDemanda(d, motivo)
      await auditarPop(auth, 'demanda_cancelar', { id: d.id, titulo: d.titulo })
      await sincronizarDemandas().catch(() => {})
      return NextResponse.json({ ok: true })
    }
    if (acao === 'escritor') {
      const para = String(body.escritor_id || '')
      if (!uuidValido(para) || !(await usuarioAtivo(para))) return erro('Escolha quem escreve.')
      if (d.situacao === 'cancelada' || d.situacao === 'publicada') return erro('Esta demanda já terminou.')
      await trocarEscritor(d, para, auth.userId)
      await auditarPop(auth, 'demanda_escritor', { id: d.id, titulo: d.titulo })
      await sincronizarDemandas().catch(() => {})
      return NextResponse.json({ ok: true })
    }
    if (acao === 'mover') {
      const dir = Number(body.direcao) === -1 ? -1 : 1
      if (d.situacao !== 'na_fila') return erro('Só dá para mudar a ordem do que ainda está na fila.')
      await moverNaFila(d, dir)
      return NextResponse.json({ ok: true })
    }
    return erro('Ação desconhecida.')
  } catch (e) { return erroBanco(e) }
}
