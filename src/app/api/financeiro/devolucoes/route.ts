// Financeiro › Caixa › Compensar devoluções (08/12/2026).
// GET  ?conta=NOVA|CASTRO                       → casos (títulos de devolução) + configuração
// GET  ?conta&candidatos=<codigo>&lado=&q=       → títulos da venda/compra para compensar
// GET  ?conta&zeradas=1                          → títulos quitados com desconto de 100%
// GET  ?conta&contasCorrentes=1                  → contas correntes da Omie (para configurar)
// POST { acao: 'simular'|'compensar', conta, lado, codigo, originais[], decisaoSobra? }
// POST { acao: 'credito'|'dinheiro'|'ignorar'|'reabrir', conta, lado, codigo, motivo? }
// POST { acao: 'config', conta, contaCorrente }  (admin)
// Ver = financeiro:devolucoes. Compensar mexe na Omie: exige também Baixar contas.
import { NextRequest, NextResponse } from 'next/server'
import { autorDe, protegerRota } from '@/lib/ajustes/permissao-server'
import { permite } from '@/lib/permissoes/explicitas'
import {
  ErroDevolucao, candidatos, compensar, contasCorrentes, decidir, lerConfig, listarCasos, salvarConfig, titulosZerados,
  type Conta,
} from '@/lib/financeiro/devolucoes-server'
import type { Lado } from '@/lib/financeiro/devolucoes'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

const contaDe = (v: unknown): Conta => (String(v || '').toUpperCase() === 'CASTRO' ? 'CASTRO' : 'NOVA')
const ladoDe = (v: unknown): Lado => (v === 'receber' ? 'receber' : 'pagar')

function falha(e: unknown) {
  if (e instanceof ErroDevolucao) return NextResponse.json({ ok: false, erro: e.message }, { status: e.status })
  console.error('[devolucoes]', e)
  return NextResponse.json({ ok: false, erro: e instanceof Error ? e.message : 'Erro' }, { status: 500 })
}

export async function GET(req: NextRequest) {
  const g = await protegerRota(req, [{ modulo: 'financeiro', acao: 'devolucoes' }])
  if (g.resposta) return g.resposta
  const sp = req.nextUrl.searchParams
  const conta = contaDe(sp.get('conta'))
  try {
    if (sp.get('candidatos')) {
      const r = await candidatos(conta, Number(sp.get('candidatos')), ladoDe(sp.get('lado')), sp.get('q') || undefined)
      return NextResponse.json({ ok: true, ...r })
    }
    if (sp.get('zeradas')) return NextResponse.json({ ok: true, zeradas: await titulosZerados(conta) })
    if (sp.get('contasCorrentes')) return NextResponse.json({ ok: true, contas: await contasCorrentes(conta) })
    const [{ casos, migracaoFaltando }, cfg] = await Promise.all([listarCasos(conta), lerConfig(conta)])
    const u = g.user
    return NextResponse.json({
      ok: true, conta, casos, config: cfg.config, migracaoFaltando: migracaoFaltando || cfg.migracaoFaltando,
      podeCompensar: u.isAdmin || permite(u.modulos, false, 'financeiro', 'baixa-contas') || u.modulos.includes('ajustes:baixa-contas'),
      podeConfigurar: u.isAdmin,
    })
  } catch (e) { return falha(e) }
}

export async function POST(req: NextRequest) {
  const g = await protegerRota(req, [{ modulo: 'financeiro', acao: 'devolucoes' }])
  if (g.resposta) return g.resposta
  const u = g.user
  const autor = autorDe(u)
  let b: any
  try { b = await req.json() } catch { return NextResponse.json({ ok: false, erro: 'Corpo inválido' }, { status: 400 }) }
  const conta = contaDe(b.conta)
  const acao = String(b.acao || '')
  try {
    if (acao === 'config') {
      if (!u.isAdmin) return NextResponse.json({ ok: false, erro: 'Só administrador configura a conta de compensação' }, { status: 403 })
      return NextResponse.json({ ok: true, config: await salvarConfig(conta, Number(b.contaCorrente), autor) })
    }
    const codigo = Number(b.codigo)
    if (!codigo) return NextResponse.json({ ok: false, erro: 'Informe o título de devolução' }, { status: 400 })
    const lado = ladoDe(b.lado)
    if (acao === 'simular' || acao === 'compensar') {
      if (acao === 'compensar' && !(u.isAdmin || permite(u.modulos, false, 'financeiro', 'baixa-contas') || u.modulos.includes('ajustes:baixa-contas'))) {
        return NextResponse.json({ ok: false, erro: 'Compensar dá baixa na Omie: precisa também da permissão Baixar contas' }, { status: 403 })
      }
      const originais = (Array.isArray(b.originais) ? b.originais : []).map(Number).filter((n: number) => n > 0)
      const decisaoSobra = b.decisaoSobra === 'credito' || b.decisaoSobra === 'dinheiro' ? b.decisaoSobra : null
      const r = await compensar({ conta, lado, codigoDev: codigo, originais, decisaoSobra, autor, simular: acao === 'simular' })
      return NextResponse.json(r, { status: r.ok ? 200 : 502 })
    }
    if (acao === 'credito' || acao === 'dinheiro' || acao === 'ignorar' || acao === 'reabrir') {
      return NextResponse.json(await decidir(conta, lado, codigo, acao, String(b.motivo || ''), autor))
    }
    return NextResponse.json({ ok: false, erro: 'Ação desconhecida' }, { status: 400 })
  } catch (e) { return falha(e) }
}
