// ============================================================================
// Ponto: robô noturno do espelho de pessoas (D1 + D5 de docs/ponto/DECISOES.md).
//   1. copia os funcionários do RH para `ponto_pessoa` (só cadastro, sem salário) e, quando o RH não
//      tem o login do portal, liga pelo nome (um só candidato);
//   1b. quem saiu (status demitido/inativo OU data de saída) perde a jornada dali em diante, e os dias
//      sem batida e as pendências abertas desse período somem (José, 08/12: "tem gente que nem trabalha mais");
//   2. liga a jornada padrão da empresa em quem ainda não tem nenhuma (só quem trabalha);
//   3. liga as batidas sem dono do AFD cujo CPF o RH acabou de cadastrar;
//   4. cria/atualiza os dias dos últimos 7 dias (é isso que faz a FALTA aparecer).
// Só servidor (service role). Chamado pelo agendador interno (tarefa ponto-pessoas em
// src/lib/agendador/tarefas.ts), que já registra a rodada em cron_runs e tem "rodar agora".
// ============================================================================
import { supabaseAdmin } from '@/lib/server/supabase-admin'
import { listarPessoasPontoRH } from '@/lib/frota/rh'
import { paraPessoaPonto, inicioJornada, foraDesde, loginPeloNome, saiuDaEmpresa, INICIO_PONTO, type PessoaPonto } from './pessoas'

const MODELO_PADRAO = 'Padrão 8h40 seg–sex'

export interface ResumoPessoas {
  lidas: number
  gravadas: number
  fora: string[]            // empresa fora de NOVA/CASTRO/LEONARDO
  sem_setor: string[]       // ativos sem setor da lista (o RH resolve)
  sem_cpf: string[]         // ativos sem CPF válido (a batida do AFD não casa)
  jornadas_ligadas: number
  logins_ligados: string[]  // login do portal achado pelo nome (o RH não tinha preenchido)
  desligados: string[]      // saíram: jornada encerrada e dias sem batida apagados nesta rodada
  orfas_ligadas: number     // batidas do AFD sem dono que casaram com um CPF novo do RH
  dias_calculados: number
}

/** Hoje em São Paulo, 'YYYY-MM-DD'. */
function hojeSP(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
}
function somaDias(iso: string, n: number): string {
  const d = new Date(iso + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export async function sincronizarPessoasPonto(): Promise<ResumoPessoas> {
  const rh = await listarPessoasPontoRH()
  const pessoas: PessoaPonto[] = []
  const fora: string[] = []
  for (const f of rh) {
    const p = paraPessoaPonto(f)
    if (p) pessoas.push(p)
    else fora.push(f.nome)
  }

  // 1. Login do portal pelo nome, para quem o RH não ligou (nunca reaproveita login já usado).
  const { data: usuarios } = await supabaseAdmin.from('financeiro_usu').select('id, nome, ativo')
  const usados = new Set(pessoas.map((p) => p.portal_user_id).filter(Boolean))
  const livres = ((usuarios || []) as { id: string; nome: string | null; ativo: boolean | null }[])
    .filter((u) => u.ativo !== false && !usados.has(u.id))
  const loginsLigados: string[] = []
  for (const p of pessoas) {
    if (p.portal_user_id || saiuDaEmpresa(p)) continue
    const id = loginPeloNome(p.nome, livres)
    if (id) { p.portal_user_id = id; usados.add(id); loginsLigados.push(p.nome) }
  }

  // Espelho (upsert por id = id do RH).
  if (pessoas.length > 0) {
    const agora = new Date().toISOString()
    const { error } = await supabaseAdmin
      .from('ponto_pessoa')
      .upsert(pessoas.map((p) => ({ ...p, atualizado_em: agora })), { onConflict: 'id' })
    if (error) throw new Error('ponto_pessoa: ' + error.message)
  }

  // 1b. Quem saiu: encerra a jornada e apaga o que o ponto inventou depois da saída.
  const desligados = await desligarQuemSaiu(pessoas)

  // 2. Jornada padrão para quem ainda não tem nenhuma atribuição.
  const [{ data: modelos, error: eM }, { data: comJornada, error: eA }] = await Promise.all([
    supabaseAdmin.from('ponto_jornada_modelo').select('id, empresa_ponto').eq('nome', MODELO_PADRAO).eq('ativo', true),
    supabaseAdmin.from('ponto_jornada_atribuicao').select('funcionario_id'),
  ])
  if (eM) throw new Error('ponto_jornada_modelo: ' + eM.message)
  if (eA) throw new Error('ponto_jornada_atribuicao: ' + eA.message)
  const modeloPorEmpresa = new Map((modelos || []).map((m) => [m.empresa_ponto as string, m.id as string]))
  const jaTem = new Set((comJornada || []).map((a) => a.funcionario_id as string))
  const novas = pessoas
    .filter((p) => !jaTem.has(p.id) && modeloPorEmpresa.has(p.empresa_ponto))
    .map((p) => ({ p, ini: inicioJornada(p) }))
    .filter((x): x is { p: PessoaPonto; ini: string } => !!x.ini)
    .map(({ p, ini }) => ({ funcionario_id: p.id, modelo_id: modeloPorEmpresa.get(p.empresa_ponto)!, vigencia: `[${ini},)` }))
  if (novas.length > 0) {
    const { error } = await supabaseAdmin.from('ponto_jornada_atribuicao').insert(novas)
    if (error) throw new Error('ponto_jornada_atribuicao: ' + error.message)
  }

  // 3. Batidas sem dono que agora têm CPF no espelho (sql/ponto-05-importar-afd.sql).
  const { data: ligadas, error: eO } = await supabaseAdmin.rpc('ponto_ligar_orfas')
  if (eO) throw new Error('ponto_ligar_orfas: ' + eO.message)
  // Competência (mês civil) do mês atual e do próximo (sql/ponto-07-acoes.sql).
  const { error: eC } = await supabaseAdmin.rpc('ponto_garantir_competencias')
  if (eC) throw new Error('ponto_garantir_competencias: ' + eC.message)

  // 4. Últimos 7 dias até ontem (o motor pula o que não mudou).
  const ontem = somaDias(hojeSP(), -1)
  const de = [somaDias(ontem, -6), INICIO_PONTO].sort()[1]
  let dias = 0
  if (de <= ontem) {
    const { data, error } = await supabaseAdmin.rpc('ponto_materializar', { p_de: de, p_ate: ontem })
    if (error) throw new Error('ponto_materializar: ' + error.message)
    dias = Number(data) || 0
  }

  const ativos = pessoas.filter((p) => !saiuDaEmpresa(p))
  return {
    lidas: rh.length,
    gravadas: pessoas.length,
    fora,
    sem_setor: ativos.filter((p) => !p.setor).map((p) => p.nome),
    sem_cpf: ativos.filter((p) => !p.cpf).map((p) => p.nome),
    jornadas_ligadas: novas.length,
    logins_ligados: loginsLigados,
    desligados,
    orfas_ligadas: Number(ligadas) || 0,
    dias_calculados: dias,
  }
}

/**
 * Quem saiu da empresa: a jornada termina no dia da saída (ou some, se nunca trabalhou no ponto),
 * e os dias SEM batida e as pendências abertas daí em diante são apagados. Dia com batida fica
 * (é registro real). Idempotente: na rodada seguinte não acha mais nada para fazer.
 */
async function desligarQuemSaiu(pessoas: PessoaPonto[]): Promise<string[]> {
  const saidas = new Map<string, { nome: string; desde: string }>()
  for (const p of pessoas) {
    const desde = foraDesde(p)
    if (desde) saidas.set(p.id, { nome: p.nome, desde })
  }
  if (saidas.size === 0) return []
  const ids = [...saidas.keys()]
  const { data: atribs, error } = await supabaseAdmin
    .from('ponto_jornada_atribuicao').select('id, funcionario_id, vigencia').in('funcionario_id', ids)
  if (error) throw new Error('ponto_jornada_atribuicao: ' + error.message)

  const mexidos = new Set<string>()
  for (const a of (atribs || []) as { id: string; funcionario_id: string; vigencia: string }[]) {
    const { desde } = saidas.get(a.funcionario_id)!
    const m = /^[[(]([^,]*),([^)\]]*)[)\]]$/.exec(a.vigencia)
    const ini = m?.[1] || ''
    const fim = m?.[2] || ''            // exclusivo; vazio = sem fim
    if (ini >= desde) {
      const { error: e } = await supabaseAdmin.from('ponto_jornada_atribuicao').delete().eq('id', a.id)
      if (e) throw new Error('apagar jornada: ' + e.message)
      mexidos.add(a.funcionario_id)
    } else if (!fim || fim > desde) {
      const { error: e } = await supabaseAdmin.from('ponto_jornada_atribuicao').update({ vigencia: `[${ini},${desde})` }).eq('id', a.id)
      if (e) throw new Error('encerrar jornada: ' + e.message)
      mexidos.add(a.funcionario_id)
    }
  }
  for (const [id, { desde }] of saidas) {
    const [dias, pend] = await Promise.all([
      supabaseAdmin.from('ponto_dia').delete({ count: 'exact' }).eq('funcionario_id', id).gte('data', desde).eq('marcacoes', '{}'),
      supabaseAdmin.from('ponto_excecao').delete({ count: 'exact' }).eq('funcionario_id', id).gte('data', desde).eq('status', 'aberta'),
    ])
    if (dias.error) throw new Error('apagar dias: ' + dias.error.message)
    if (pend.error) throw new Error('apagar pendências: ' + pend.error.message)
    if ((dias.count || 0) + (pend.count || 0) > 0) mexidos.add(id)
  }
  return [...mexidos].map((id) => saidas.get(id)!.nome)
}
