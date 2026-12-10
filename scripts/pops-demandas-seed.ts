// Carga inicial das Demandas de POP = os 21 POPs da triagem (docs/organograma-pops-triagem.md).
// Decisões do usuário (10/12/2026): escreve o DONO da área (área com 2 donos reveza), 1 dia útil por POP
// em fila, lista "como está". Onde já existe rascunho equivalente, a demanda aponta para ele (não duplica).
//
//   npx tsx --env-file=.env.local scripts/pops-demandas-seed.ts            → só mostra o plano
//   npx tsx --env-file=.env.local scripts/pops-demandas-seed.ts --gravar   → grava (idempotente: pula "Triagem #N" já gravada)
// A fila começa a andar na próxima conferência (tela /pops/demandas ou agendador, 15 min).
import { createClient } from '@supabase/supabase-js'
import { ordemInicial, revezar, type Prioridade } from '../src/lib/pops/demandas'

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
const GRAVAR = process.argv.includes('--gravar')

interface Linha { n: number; area: string; titulo: string; executa: string; tarefas: string; modelo?: string; pop?: string; prior: Prioridade }

const TRIAGEM: Linha[] = [
  { n: 1, area: 'OFI', titulo: 'Abrir OS (entrada na oficina, saída do técnico, revisão), com orçamento e pedido de venda da revisão', executa: 'Auxiliar Adm 1', tarefas: 'P1 Abrir O.S · P47 OS quando trator entra · P48 OS de revisão · P25 Orçamento de revisão · P7 Pedido de venda da revisão', modelo: 'MOD-OFI-002', pop: 'OFI-005', prior: 'A' },
  { n: 2, area: 'OFI', titulo: 'Entrega técnica e inspeção pré-entrega', executa: 'Auxiliar Adm 2', tarefas: 'P46 OS de entrega técnica · P49 OS de pré-entrega', modelo: 'MOD-OFI-001', pop: 'OFI-004', prior: 'B' },
  { n: 3, area: 'OFI', titulo: 'Atualizar e fechar a OS', executa: 'Auxiliar Adm 1', tarefas: 'P51 Atualizar OS com o talão · P3 Fechar O.S', prior: 'A' },
  { n: 4, area: 'OFI', titulo: 'Reembolso da revisão (cheque + e-mail à Mahindra)', executa: 'Auxiliar Adm 1', tarefas: 'P8 Enviar cheque de revisão · P77 E-mail de pagamento 50 h/900 h e pré-entrega', pop: 'OFI-011', prior: 'A' },
  { n: 5, area: 'OFI', titulo: 'Pós-venda ao cliente (3 e 10 dias depois)', executa: 'Estagiário', tarefas: 'P27 Satisfação 3 dias depois · P57 Mensagem 10 dias depois · P81 Coletar feedbacks', prior: 'B' },
  { n: 6, area: 'OFI', titulo: 'Receber trator/implemento e enviar o PDI à Mahindra (até 3 dias)', executa: 'Gerente Pós-Vendas / Auxiliar Adm 2', tarefas: 'P15 Receber tratores e implementos · P5 Enviar PDI', modelo: 'MOD-PEC-001', prior: 'A' },
  { n: 7, area: 'OFI', titulo: 'Pasta do trator', executa: 'Auxiliar Adm 1 / Gerente / Estagiário', tarefas: 'P12 Montar pasta do trator · P11 Organização de pastas', prior: 'C' },
  { n: 8, area: 'OFI', titulo: 'Garantia: abrir, montar, enviar (até 2 dias) e fechar', executa: 'Auxiliar Adm 2', tarefas: 'P6 Enviar SG · P34 Solicitação de garantia · P52 Abertura · P53 Montagem · P54 Envio · P55 Fechamento', pop: 'OFI-013', prior: 'A' },
  { n: 9, area: 'OFI', titulo: 'Faturamento errado: devolver NF e cancelar boleto', executa: 'Auxiliar Adm 1/2 (pede o cancelamento ao Financeiro)', tarefas: 'P14 Devolver NF · P13 Cancelar boleto', prior: 'A' },
  { n: 10, area: 'OFI', titulo: 'Reembolsos da fábrica no mês (dia 01)', executa: 'Financeiro × Auxiliar Adm 1', tarefas: 'P59 Cobrar pagamento de revisões · P78 NF de garantias recebidas', prior: 'A' },
  { n: 11, area: 'OFI', titulo: 'Fechamento do mês da oficina', executa: 'Gerente Pós-Vendas (+ Auxiliar Adm 1)', tarefas: 'P70 Folgas do mês · P71 Relatório de comissão · P72 Relatório de faturamento', prior: 'R' },
  { n: 12, area: 'OFI', titulo: 'Abertura do dia da oficina (agenda, lousa, quadros, distribuição)', executa: 'Auxiliar Adm 1', tarefas: 'P28 Agenda da oficina · P10 Lousa · P2 Quadros brancos · P21/P32 Distribuição de serviço · P4 Conferir relatório de status', modelo: 'MOD-ADM-001', prior: 'R' },
  { n: 13, area: 'OFI', titulo: 'Limpeza (pátio, lavador, oficina, banheiro, cozinha)', executa: 'Valdir', tarefas: 'P17 · P18 · P19 · P44 · P45', prior: 'R' },
  { n: 14, area: 'OFI', titulo: 'Organização do pátio (a cada 15 dias)', executa: 'Todos os mecânicos', tarefas: 'P16', prior: 'R' },
  { n: 15, area: 'FRO', titulo: 'Viagem do caminhão (buscar/entregar máquina, munck)', executa: 'Motorista', tarefas: 'P41 Buscar · P42 Entregar · P43 Operar munck', modelo: 'MOD-FRO-001', prior: 'B' },
  { n: 16, area: 'FRO', titulo: 'Frota: combustível, manutenção e deslocamento do caminhão', executa: 'Auxiliar Adm 2 (+ Adm 1)', tarefas: 'P67 Controle de deslocamento (semanal) · P20 Manutenção e combustível · P56 Financeiro combustível', prior: 'R' },
  { n: 17, area: 'PEC', titulo: 'Entrada de produtos (com cadastro quando é produto novo)', executa: 'Mariano', tarefas: 'M4 Entrada de produtos · M5 Cadastro no sistema', pop: 'PEC-005', prior: 'B' },
  { n: 18, area: 'PEC', titulo: 'Saída de produtos', executa: 'Mariano', tarefas: 'M6', modelo: 'MOD-FIS-001', prior: 'B' },
  { n: 19, area: 'PEC', titulo: 'Inventário rotativo', executa: 'Mariano', tarefas: 'M7', pop: 'PEC-008', prior: 'R' },
  { n: 20, area: 'PEC', titulo: 'Pedido na fábrica', executa: 'Mariano', tarefas: 'M11 (o fluxo pedido fábrica → SC → PC já existe na Central)', prior: 'C' },
  { n: 21, area: 'PEC', titulo: 'Conferência de NF de fornecedor', executa: 'Gerente Pós-Vendas', tarefas: 'P79', pop: 'PEC-004', prior: 'C' },
]

async function main() {
  const { data: areas } = await db.from('pops_areas').select('id, sigla')
  const { data: papeis } = await db.from('pops_area_papeis').select('area_id, user_id, papel, criado_em').eq('papel', 'dono').order('criado_em')
  const { data: usus } = await db.from('financeiro_usu').select('id, nome')
  const { data: ja, error: eJa } = await db.from('pops_demandas').select('origem')
  if (eJa) throw new Error(`pops_demandas: ${eJa.message} — aplique sql/pops-demandas.sql antes.`)
  const feitas = new Set((ja || []).map((x) => x.origem))
  const { data: autor } = await db.from('financeiro_usu').select('id').ilike('nome', 'Henri Irneh%').maybeSingle()
  const nome = (id: string) => usus?.find((u) => u.id === id)?.nome || id

  const linhas: Record<string, unknown>[] = []
  for (const sigla of ['OFI', 'FRO', 'PEC']) {
    const area = areas!.find((a) => a.sigla === sigla)!
    const donos = (papeis || []).filter((p) => p.area_id === area.id).map((p) => p.user_id as string)
    const itens = TRIAGEM.filter((t) => t.area === sigla).sort((a, b) => ordemInicial(a.prior, a.n) - ordemInicial(b.prior, b.n))
    for (const { item: t, escritor } of revezar(itens, donos)) {
      let popId: string | null = null
      if (t.pop) {
        const { data } = await db.from('pops').select('id').eq('codigo', t.pop).maybeSingle()
        popId = (data as { id: string } | null)?.id || null
      }
      const origem = `Triagem #${t.n}`
      console.log(`${feitas.has(origem) ? 'JÁ  ' : 'NOVA'} ${sigla} #${t.n} [${t.prior}] ${nome(escritor)} · ${t.titulo}${t.pop ? ` → ${t.pop}` : t.modelo ? ` (de ${t.modelo})` : ''}`)
      if (feitas.has(origem)) continue
      linhas.push({
        area_id: area.id, titulo: t.titulo.slice(0, 160), escritor_id: escritor, prioridade: t.prior,
        ordem: ordemInicial(t.prior, t.n), pop_id: popId, modelo_codigo: popId ? null : t.modelo || null,
        origem, quem_executa: t.executa, tarefas: t.tarefas, criado_por: autor?.id || null,
      })
    }
  }
  console.log(`\n${linhas.length} demanda(s) nova(s).`)
  if (!GRAVAR) { console.log('Simulação. Use --gravar para gravar.'); return }
  if (linhas.length) {
    const { error } = await db.from('pops_demandas').insert(linhas)
    if (error) throw error
  }
  console.log('Gravado.')
}

main().catch((e) => { console.error(e); process.exit(1) })
