// CÓPIA para o servidor de vendas-pwa/src/lib/regrasVisita.js (10/12/2026) — mesma régua
// do app para o relatório semanal do supervisor e para o aviso das 17h30. Mudou lá? Mude aqui
// (o teste __tests__/qualidade-semanal.test.ts usa as mesmas frases reais).
export const PREFIXO_SEM_RETORNO = 'Sem retorno:'
export const PREFIXO_SEM_OPORTUNIDADE = 'Sem oportunidade:'

const norm = (s: unknown) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
const palavras = (s: unknown) => norm(s).replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean)

/** Motivos aceitos para não marcar data de retorno. "Outro" exige texto de verdade. */
export const MOTIVOS_SEM_RETORNO = [
  'Comprou com a concorrência',
  'Vendeu a propriedade ou parou de produzir',
  'Fora do perfil (não compra o que vendemos)',
  'Pediu para não ser mais procurado',
  'Contato com parceiro, sem venda envolvida',
]

/** Motivos aceitos para resumo com interesse que não vira negócio. */
export const MOTIVOS_SEM_OPORTUNIDADE = [
  'Só curiosidade, não vai comprar',
  'Já comprou (de nós ou de outro)',
  'Não tem condição de comprar',
  'O interesse é de outra pessoa / outro cliente',
]

// Frase que não diz o que fazer: "vamos conversar", "vou voltar", "aguardando", "evento".
const VAGO = /^(e\s+)?((a gente|nos)\s+)?(vamos|vou|iremos|vai|vamo)?\s*(conversa|conversar|conversando|voltar|retornar|aguardar|aguardando|aguardo|esperar|esperando|ver|vendo|pensar|pensando|evento|no evento|depois|negociar|quero negociar|quero conversar)\b/

/** O texto é só uma intenção solta, sem ação nem data. */
export function textoVago(texto: unknown): boolean {
  const t = norm(texto).replace(/[.!,;]+$/g, '')
  if (!t) return true
  const n = palavras(t).length
  if (n < 2) return true // "ok", "conversar"; "Levar proposta" já diz o que fazer
  // tem data ou prazo ("dia 15", "em março", "semana que vem"): já diz quando
  if (/\d|\b(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|segunda|terca|quarta|quinta|sexta|sabado|amanha|semana que vem|proxima semana|mes que vem)\b/.test(t)) return false
  // começa com frase vaga e é curto: "vamos conversar", "vou voltar até fazer negócio com eles"
  return VAGO.test(t) && n <= 7
}

const primeiraLinhaCom = (texto: unknown, prefixo: string) => String(texto || '').split(/\r?\n/).map((l) => l.trim()).find((l) => norm(l).startsWith(norm(prefixo)))

function motivoValido(motivo: string, lista: string[]): boolean {
  const m = norm(motivo).replace(/^[\s,.:;-]+/, '')
  if (!m) return false
  if (lista.some((x) => m.startsWith(norm(x)))) return true
  // "Outro": pelo menos 3 palavras ("vendeu a fazenda") e não pode ser uma frase vaga
  return palavras(m).length >= 3 && !VAGO.test(m)
}

/** "Sem retorno: <motivo da lista ou explicado>" em qualquer linha dos próximos passos. */
export function semRetornoJustificado(proximosPassos: unknown): boolean {
  const l = primeiraLinhaCom(proximosPassos, PREFIXO_SEM_RETORNO)
  return !!l && motivoValido(l.slice(PREFIXO_SEM_RETORNO.length), MOTIVOS_SEM_RETORNO)
}

/** "Sem oportunidade: <motivo>" — o vendedor disse por que o interesse não vira negócio. */
export function semOportunidadeJustificada(proximosPassos: unknown): boolean {
  const l = primeiraLinhaCom(proximosPassos, PREFIXO_SEM_OPORTUNIDADE)
  return !!l && motivoValido(l.slice(PREFIXO_SEM_OPORTUNIDADE.length), MOTIVOS_SEM_OPORTUNIDADE)
}

/** Próximos passos sem as linhas de "Sem retorno:" e "Sem oportunidade:". */
export function passosSemPrefixos(proximosPassos: unknown): string {
  return String(proximosPassos || '').split(/\r?\n/)
    .filter((l) => { const n = norm(l); return !n.startsWith(norm(PREFIXO_SEM_RETORNO)) && !n.startsWith(norm(PREFIXO_SEM_OPORTUNIDADE)) })
    .join('\n').trim()
}

/** Próximo passo que diz o que fazer. Com "sem retorno" justificado não há próximo passo a cobrar. */
export function passosConcretos(proximosPassos: unknown): boolean {
  if (semRetornoJustificado(proximosPassos)) return true
  return !textoVago(passosSemPrefixos(proximosPassos))
}

/** Linha com o prefixo trocada (ou incluída no começo). */
export function comLinha(proximosPassos: unknown, prefixo: string, motivo: unknown): string {
  const resto = String(proximosPassos || '').split(/\r?\n/).filter((l) => !norm(l).startsWith(norm(prefixo)))
  return [`${prefixo} ${String(motivo || '').trim()}`, ...resto].join('\n').trim()
}

// ─── Interesse ────────────────────────────────────────────────────────────────
// Sinais de interesse que o leitor de família (analiseResumo.interessesDoTexto) não pega
// porque ficam longe do nome da máquina: "passei os valores e as formas de pagamento".
const SINAIS_INTERESSE = [
  /\b(quer|queria|querem|quero|querendo) (negociar|comprar|fechar|trocar|ver o valor|orcamento|uma? )/,
  /\b(mostrou|tem|tinha|teve|demonstrou|com) (bastante |muito |grande )?interesse\b/,
  /\binteressad[oa]s?\b/,
  /\bpediu (o |um |uma )?(preco|valor|orcamento|proposta|cotacao)/,
  /\bpassei (o |os |a |as )?(valor|valores|preco|precos|orcamento|proposta)/,
  /\bformas? de pagamento\b/,
  /\bfech(ar|amos|ou) (o )?negocio\b/,
  /\b(orcamento|proposta|cotacao|financiamento|finame) (de|do|da|para|pra)\b/,
  /\b(vai|vao|vamos|ele vai|eles vao) precisar de\b/,
  /\bprecisando de (um|uma|implemento|trator|rocadeira|pulverizador|grade|carreta)/,
  /\bgostou (muito |bastante )?d[oa]s? (trator|tratores|rocadeira|pulverizador|implemento|tanque|grade|plantadeira|carreta|guincho|trincha|modelo|maquina|subsolador|distribuidor|vagao|ensiladeira)/,
]

/** O texto mostra interesse de compra (para cobrar negócio). */
export function temSinalDeInteresse(...textos: unknown[]): boolean {
  const t = norm(textos.filter(Boolean).join(' \n '))
  return SINAIS_INTERESSE.some((re) => re.test(t))
}

// ─── "Implemento" genérico ─────────────────────────────────────────────────────
export const TIPOS_IMPLEMENTO = [
  'Roçadeira', 'Trincha', 'Pulverizador', 'Grade', 'Plantadeira/Semeadeira', 'Carreta', 'Guincho',
  'Distribuidor', 'Subsolador', 'Ensiladeira/Forrageira', 'Enxada rotativa', 'Lâmina/Concha', 'Vagão',
]
const TIPO_NO_TEXTO = /\b(rocadeiras?|trinchas?|pulverizador(es)?|atomizador(es)?|arbo|turbo|bombas?|grades?|gradao|arados?|plantadeiras?|semeadeiras?|plantadoras?|carretas?|carretinhas?|guinchos?|distribuidor(es)?|calcareadeiras?|adubadeiras?|subsolador(es)?|escarificador(es)?|terraceador(es)?|ensiladeiras?|forrageiras?|enxadas?|rotativas?|rotativo|encanteirador(es)?|laminas?|conchas?|vagao|vagoes|perfurador(es)?|sulcador(es)?|colhedoras?|tanques?|big ?bag|pa carregadeira|carregadeira)\b/

/** Usa "implemento(s)" sem dizer qual em lugar nenhum do texto. */
export function implementoGenerico(resumo: unknown): boolean {
  const t = norm(resumo)
  return /\bimplementos?\b/.test(t) && !TIPO_NO_TEXTO.test(t)
}

// ─── Qualidade do resumo (nota nova, 10/12/2026) ──────────────────────────────
const MARCA_MODELO = /\b(mahindra|massey|ferguson|john deere|deere|new holland|valtra|kubota|yanmar|agrale|ls tractor|tramontini|jacto|stara|baldan|kuhn|camac|marispan|casale|menta|jivo|yuvo|novo 6075|\d{2,3} ?(cv|cavalos|hp)\b|\d{4}e?\b)/

/** O resumo diz QUAL máquina (tipo de implemento, marca, modelo ou potência) — "implemento" sozinho não conta. */
export function maquinaEspecifica(resumo: unknown): boolean {
  const t = norm(resumo)
  if (implementoGenerico(resumo)) return false
  return TIPO_NO_TEXTO.test(t) || MARCA_MODELO.test(t) || /\btrator(es)?\b.*\b\d{2,3}\b/.test(t)
}

/** O resumo conta o tamanho do cliente com número: "4 mil pés", "10 estufas", "30 alqueires", "200 cabeças". */
export function situacaoComNumero(resumo: unknown): boolean {
  const t = norm(resumo)
  return /\b\d+([.,]\d+)?\s*(mil\s+)?(alqueires?|hectares?|ha|pes|plantas|cabecas|vacas|bois|novilhas|estufas?|litros?|caixas|sacas|toneladas|ton|arrobas|matrizes|aves|frangos|porcos|tanques?|goiabas?|cafe|cafeeiros?|laranjas?|bananas?|uvas?|eucaliptos?|pimentao|tomates?|limoes?|abacates?|mangas?)\b/.test(t)
    || /\b(um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|vinte|trinta|cinquenta|cem|mil)\s+(mil\s+)?(alqueires?|hectares?|pes|cabecas|vacas|estufas?)\b/.test(t)
}


// Interesse "clássico" da nota da visita (completudeVisita.INTERESSE) + os sinais acima.
const INTERESSE = /\b(vai precisar|precisa de|quer (comprar|trocar|ver|um|uma)|querendo|interess|comprar|trocar o|trocar a|or[cç]amento|proposta|cota[cç][aã]o|financiamento|finame|pensando em)/
export function indicaInteresse(resumo: unknown, proximosPassos?: unknown): boolean {
  return INTERESSE.test(norm(resumo)) || temSinalDeInteresse(resumo, proximosPassos)
}

// Parentes/cargos citados no resumo (lista do app: analiseResumo.RELACOES, sem "responsável"/"comprador")
const RELACAO = /\b(filho|filha|filhos|esposa|esposo|marido|irmao|irma|genro|nora|sobrinho|sobrinha|cunhado|cunhada|sogro|sogra|gerente|administrador|encarregado|tratorista|operador|caseiro|socio|socia)\b/
export function citaOutraPessoa(resumo: unknown): boolean {
  return RELACAO.test(norm(resumo))
}
