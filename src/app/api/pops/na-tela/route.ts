// POPs — "POP desta tela": os processos do Mapa que acontecem em cada tela do portal (pops_processos.tela)
// e o POP ligado a cada um. O ícone do cabeçalho (components/pops/PopNaTela.tsx) baixa esta lista
// uma vez e escolhe, no navegador, os processos da tela aberta. O conteúdo continua vindo do módulo:
// a tela só ESPELHA o que está centralizado em /pops.
// GET /api/pops/na-tela                  todo usuário logado: a lista (com a 1ª foto e o "para que serve")
// GET /api/pops/na-tela?lider=1           os processos das áreas que eu lidero (modal do líder)
// GET /api/pops/na-tela?processo=<uuid>  a explicação inteira de um processo, para mostrar ali mesmo
//     (01/12/2026, José: "quando clicar explica ali mesmo, no lugar de jogar para o POP").
//     Vale a versão publicada; sem publicada, o rascunho, marcado como "ainda não vale".
import { NextRequest, NextResponse } from 'next/server'
import { autenticar } from '@/lib/auth/server'
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin'
import { BUCKET_MIDIA, atorDe, erro, erroBanco, urlsAssinadas } from '@/lib/pops/server'
import { podeColocarEmPratica, podeEditarPop, uuidValido, type PopRef } from '@/lib/pops/regras'
import { situacaoDoProcesso, pronto } from '@/lib/pops/processos'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type Row = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

// A versão que a tela mostra: a publicada; senão a mais nova (rascunho / em revisão).
function versaoMostrada(vs: Row[]): Row | null {
  return vs.find((v) => v.estado === 'publicado')
    || [...vs].filter((v) => v.estado === 'rascunho' || v.estado === 'em_revisao').sort((a, b) => b.numero - a.numero)[0]
    || null
}

export async function GET(req: NextRequest) {
  const auth = await autenticar(req)
  if (!auth) return erro('Não autenticado', 401)
  try {
    const processo = req.nextUrl.searchParams.get('processo')
    if (processo) return detalhe(processo, auth)

    // ?lider=1 → os processos das áreas que EU lidero (com ou sem tela): o modal do líder (PopsDoLider).
    const lider = req.nextUrl.searchParams.get('lider') === '1'
    let areasLider: { id: string; nome: string }[] = []
    let q = sb.from('pops_processos').select('id, titulo, tela, dono_id, prazo, pop_id, area_id, prioridade').eq('arquivado', false).limit(1000)
    if (lider) {
      const ids = (await atorDe(auth)).lideraAreas || []
      if (!ids.length) return NextResponse.json({ itens: [], areas: [] })
      areasLider = ((await sb.from('pops_areas').select('id, nome').in('id', ids)).data || []) as { id: string; nome: string }[]
      q = q.in('area_id', ids)
    } else {
      q = q.not('tela', 'is', null)
    }
    const { data: procs, error } = await q
    if (error) {
      if (error.code === 'PGRST205' || error.code === '42P01') return NextResponse.json({ itens: [] })
      return erroBanco(error)
    }
    const lista = (procs || []) as Row[]
    const popIds = [...new Set(lista.map((p) => p.pop_id).filter(Boolean))] as string[]
    const donoIds = [...new Set(lista.map((p) => p.dono_id).filter(Boolean))] as string[]
    const [pops, versoes, donos] = await Promise.all([
      popIds.length ? sb.from('pops').select('id, codigo, titulo, arquivado').in('id', popIds) : Promise.resolve({ data: [] as Row[] }),
      popIds.length ? sb.from('pops_versoes').select('id, pop_id, estado, numero, objetivo').in('pop_id', popIds) : Promise.resolve({ data: [] as Row[] }),
      donoIds.length ? sb.from('financeiro_usu').select('id, nome').in('id', donoIds) : Promise.resolve({ data: [] as Row[] }),
    ])
    const popPor = new Map((pops.data || []).map((p: Row) => [p.id, p]))
    const donoPor = new Map((donos.data || []).map((u: Row) => [u.id, u.nome]))
    const mostrada = new Map<string, Row>()
    for (const id of popIds) {
      const v = versaoMostrada((versoes.data || []).filter((x: Row) => x.pop_id === id))
      if (v) mostrada.set(id, v)
    }
    // 1ª foto de cada POP (a do passo mais cedo que tem mídia) e quantos passos ele tem
    const vIds = [...mostrada.values()].map((v) => v.id as string)
    const passos = vIds.length
      ? ((await sb.from('pops_passos').select('versao_id, ordem, midia_path').in('versao_id', vIds).order('ordem')).data || []) as Row[]
      : []
    const fotoDa = new Map<string, string>()
    const nPassos = new Map<string, number>()
    for (const p of passos) {
      nPassos.set(p.versao_id, (nPassos.get(p.versao_id) || 0) + 1)
      if (p.midia_path && !fotoDa.has(p.versao_id) && /\.(jpe?g|png|webp)$/i.test(p.midia_path)) fotoDa.set(p.versao_id, p.midia_path)
    }
    // Capa do POP (pops-midia/capas/<pop_id>.webp, gerada por IA em 01/12/2026); se não houver, vale a 1ª foto
    // dos passos. URL assinada de arquivo que não existe simplesmente não volta.
    const capa = (popId: string) => `capas/${popId}.webp`
    const urls = await urlsAssinadas(BUCKET_MIDIA, [...fotoDa.values(), ...popIds.map(capa)])

    const itens = lista.map((p) => {
      const pop = p.pop_id ? popPor.get(p.pop_id) || null : null
      const estados = (versoes.data || []).filter((v: Row) => v.pop_id === p.pop_id).map((v: Row) => v.estado as string)
      const situacao = situacaoDoProcesso(pop as { arquivado: boolean } | null, estados)
      const v = p.pop_id ? mostrada.get(p.pop_id) : null
      const foto = v ? fotoDa.get(v.id) : null
      return {
        processo_id: p.id, titulo: p.titulo, tela: String(p.tela || '').trim(), area_id: p.area_id, prioridade: p.prioridade, situacao, valendo: pronto(situacao),
        dono: p.dono_id ? donoPor.get(p.dono_id) || null : null, prazo: p.prazo,
        pop: pop ? { id: pop.id, codigo: pop.codigo, titulo: pop.titulo } : null,
        objetivo: (v?.objetivo as string) || '', passos: v ? nPassos.get(v.id) || 0 : 0,
        imagem: (p.pop_id && urls[capa(p.pop_id)]) || (foto ? urls[foto] || null : null),
      }
    })
    return NextResponse.json(lider ? { itens, areas: areasLider } : { itens })
  } catch (e) {
    return erroBanco(e)
  }
}

async function detalhe(processoId: string, auth: NonNullable<Awaited<ReturnType<typeof autenticar>>>) {
  if (!uuidValido(processoId)) return erro('Processo inválido.')
  const { data: proc } = await sb.from('pops_processos').select('id, titulo, pop_id').eq('id', processoId).maybeSingle()
  if (!proc?.pop_id) return erro('Este processo ainda não tem POP.', 404)
  const [{ data: pop }, { data: vs }] = await Promise.all([
    sb.from('pops').select('id, codigo, titulo, area_id, dono_id, template_tipo').eq('id', proc.pop_id).maybeSingle(),
    sb.from('pops_versoes').select('id, estado, numero, objetivo, escopo, materiais').eq('pop_id', proc.pop_id),
  ])
  const v = versaoMostrada((vs || []) as Row[])
  if (!pop || !v) return erro('POP não encontrado.', 404)
  const { data: passos } = await sb.from('pops_passos').select('id, chave, tipo, titulo, ajuda, obrigatorio, config, midia_path').eq('versao_id', v.id).order('ordem')
  const urls = await urlsAssinadas(BUCKET_MIDIA, (passos || []).map((p: Row) => p.midia_path).filter(Boolean))
  // Quem edita (dev, admin, líder ou dono da área, dono do POP) mexe no passo a passo ali mesmo — só no rascunho.
  const ator = await atorDe(auth)
  const podeEditar = podeEditarPop(ator, pop as PopRef)
  return NextResponse.json({
    pode_editar: podeEditar,
    pode_publicar: podeColocarEmPratica(ator, pop as PopRef),
    pop: { id: pop.id, codigo: pop.codigo, titulo: pop.titulo }, versao: { id: v.id, numero: v.numero, estado: v.estado, objetivo: v.objetivo || '', escopo: v.escopo || '', materiais: v.materiais || '' },
    valendo: v.estado === 'publicado',
    passos: (passos || []).map((p: Row) => ({ id: p.id, chave: p.chave, config: p.config || {}, midia_path: p.midia_path || null, tipo: p.tipo, titulo: p.titulo, ajuda: p.ajuda || '', obrigatorio: p.obrigatorio, midia: p.midia_path ? urls[p.midia_path] || null : null })),
  })
}
