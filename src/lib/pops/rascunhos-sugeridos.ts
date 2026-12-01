// POPs — rascunhos sugeridos para os processos do Mapa que ainda não têm POP (01/12/2026).
// José: "analisa o que é feito e o que deveria ser feito e pode criar eles, e deixa editável
// para dev ou líder de equipe". O conteúdo (rascunhos-sugeridos.json) saiu da leitura das telas
// de cada processo: o cabeçalho diz COMO É HOJE e O QUE MUDA; os passos são o checklist proposto.
// Nasce sempre como RASCUNHO: ninguém executa antes de alguém revisar e publicar.
// SÓ SERVIDOR (o JSON é grande; o navegador só recebe "tem sugestão: sim/não").
import dados from './rascunhos-sugeridos.json'
import type { PassoEntrada } from './regras'

export interface RascunhoSugerido {
  sigla: string
  titulo: string
  objetivo: string
  escopo: string
  materiais: string
  hoje: string
  deveria: string
  passos: PassoEntrada[]
}

const LISTA = dados as RascunhoSugerido[]

// Título do processo pode ter sido retocado no Mapa: compara sem acento, caixa e pontuação.
const chave = (sigla: string, titulo: string) =>
  `${sigla}|${titulo.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()}`
const POR_CHAVE = new Map(LISTA.map((r) => [chave(r.sigla, r.titulo), r]))

export function sugestaoPara(sigla: string | null | undefined, titulo: string): RascunhoSugerido | null {
  return sigla ? POR_CHAVE.get(chave(sigla, titulo)) || null : null
}

/** Cabeçalho do POP: o escopo leva junto "como é hoje" e "o que muda". */
export function cabecalhoDe(r: RascunhoSugerido): { objetivo: string; escopo: string; materiais: string } {
  const escopo = [
    r.escopo,
    r.hoje ? `Como é feito hoje: ${r.hoje}` : '',
    r.deveria ? `O que este POP muda: ${r.deveria}` : '',
    'Rascunho sugerido a partir das telas do portal. O dono ou o líder da área revisa, ajusta e envia para aprovação.',
  ].filter(Boolean).join('\n\n')
  return { objetivo: r.objetivo.slice(0, 4000), escopo: escopo.slice(0, 4000), materiais: (r.materiais || '').slice(0, 4000) }
}
