// ============================================================================
// Ponto: robô noturno do espelho de pessoas (D1 + D5 de docs/ponto/DECISOES.md).
//   1. copia os funcionários do RH para `ponto_pessoa` (só cadastro, sem salário);
//   2. liga a jornada padrão da empresa em quem ainda não tem nenhuma;
//   3. liga as batidas sem dono do AFD cujo CPF o RH acabou de cadastrar;
//   4. cria/atualiza os dias dos últimos 7 dias (é isso que faz a FALTA aparecer).
// Só servidor (service role). Chamado pelo agendador interno (tarefa ponto-pessoas em
// src/lib/agendador/tarefas.ts), que já registra a rodada em cron_runs e tem "rodar agora".
// ============================================================================
import { supabaseAdmin } from '@/lib/server/supabase-admin'
import { listarPessoasPontoRH } from '@/lib/frota/rh'
import { paraPessoaPonto, inicioJornada, INICIO_PONTO, type PessoaPonto } from './pessoas'

const MODELO_PADRAO = 'Padrão 8h40 seg–sex'

export interface ResumoPessoas {
  lidas: number
  gravadas: number
  fora: string[]            // empresa fora de NOVA/CASTRO/LEONARDO
  sem_setor: string[]       // ativos sem setor da lista (o RH resolve)
  sem_cpf: string[]         // ativos sem CPF válido (a batida do AFD não casa)
  jornadas_ligadas: number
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

  // 1. Espelho (upsert por id = id do RH).
  if (pessoas.length > 0) {
    const agora = new Date().toISOString()
    const { error } = await supabaseAdmin
      .from('ponto_pessoa')
      .upsert(pessoas.map((p) => ({ ...p, atualizado_em: agora })), { onConflict: 'id' })
    if (error) throw new Error('ponto_pessoa: ' + error.message)
  }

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

  const ativos = pessoas.filter((p) => !p.demissao && p.status !== 'demitido')
  return {
    lidas: rh.length,
    gravadas: pessoas.length,
    fora,
    sem_setor: ativos.filter((p) => !p.setor).map((p) => p.nome),
    sem_cpf: ativos.filter((p) => !p.cpf).map((p) => p.nome),
    jornadas_ligadas: novas.length,
    orfas_ligadas: Number(ligadas) || 0,
    dias_calculados: dias,
  }
}
