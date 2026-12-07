// Guia de voz do robô de posts (07/12/2026, plano do gerador, Fase 1).
// Base: os 29 posts reais do @novatratores (radar, mkt_rivais_posts). O que funcionou foi gente real, máquina real e
// fato real: a nova fase da Nova (272 curtidas), a entrega do 6075 E (56), cliente já levando o trator pra lida (27),
// depoimento da piscicultura (19). Posts genéricos do robô ("na sua lavoura…", dica de pneu) ficaram em 3 curtidas.
// Para mudar o tom, edite AQUI: entra em todo texto que o robô escreve (ideia.ts → rodape).

/** Clichês proibidos (o diretor de arte confere no título, na frase e na legenda; robo/diretorArte.ts). */
export const CLICHES = ['você sabia', 'potência e eficiência', 'parceiro ideal', 'faz toda a diferença', 'fazendo a diferença', 'imperdível',
  'não fique de fora', 'próximo nível', 'solução completa', 'alta performance', 'transforme sua produção', 'o futuro do agro']
const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
/** Quais clichês aparecem no texto. */
export const clichesNoTexto = (texto: string) => CLICHES.filter((c) => semAcento(texto).includes(semAcento(c)))

export const GUIA_VOZ = [
  'GUIA DE VOZ DA NOVA TRATORES (obrigatório):',
  '- Fale como gente da Nova, de Piraju: quem vende, entrega e conserta trator. Tom técnico e direto, próximo, sem pose de propaganda.',
  '- Comece por um FATO concreto (uma máquina, um serviço, uma situação de campo, um número do folder), nunca por frase de efeito.',
  '- Frases curtas. Um assunto por post. Legenda de feed até ~600 caracteres; story é título + 1 frase.',
  '- Número só se estiver na descrição, nos pontos fortes aprovados ou no pedido. Nada de "o melhor", "o mais", "líder" sem fonte.',
  '- No máximo 1 emoji no post inteiro (ou nenhum). Nada de emoji em toda linha, nem 🚀✅✅.',
  '- Chamada final simples e uma só: "Chama a gente no WhatsApp" / "Passa aqui na Nova". Sem "não perca", sem urgência falsa.',
  '- PROIBIDO (clichê de IA e de propaganda): "Você sabia?", "potência e eficiência", "o parceiro ideal", "faz toda a diferença",',
  '  "fazendo a diferença", "imperdível", "não fique de fora", "leve seu campo ao próximo nível", "solução completa",',
  '  "alta performance", "robustez e confiabilidade" em frase solta, "transforme sua produção", "o futuro do agro".',
  '- Exemplos reais que funcionaram (imite o jeito, não copie o texto):',
  '  • "Entregar a chave desse Mahindra 6075 E hoje foi daquelas cenas que a gente guarda. Não é só uma máquina cruzando a porteira, é o resultado de um sonho que o cliente batalhou muito para realizar."',
  '  • "Na piscicultura, cada detalhe faz diferença no resultado. Neste depoimento, nosso cliente conta como usa o Mahindra no dia a dia da fazenda de peixes."',
  '  • "Olha como é simples verificar o filtro de ar do Mahindra 5050: acesso fácil, cuidado rápido, menos tempo parado."',
].join('\n')
