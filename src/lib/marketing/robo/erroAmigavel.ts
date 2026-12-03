// 03/12/2026 (guia do Conteúdo, Fase 1): erro do robô em português simples. A mensagem técnica inteira continua
// guardada e aparece em "ver detalhes". Lib pura (tela e servidor usam).

export type ErroAmigavel = { texto: string; trocarFoto: boolean; soTexto: boolean }

export function erroAmigavel(tecnico: string | null | undefined): ErroAmigavel {
  const m = String(tecnico || '')
  if (/^\[cultura\]/.test(m)) return { texto: 'A imagem mostrou a máquina numa lavoura que não combina com ela.', trocarFoto: true, soTexto: true }
  if (/^\[marca\]/.test(m)) return { texto: 'A imagem mostrou trator de outra marca. Troque a foto por uma sem trator ou com Mahindra.', trocarFoto: true, soTexto: false }
  if (/^\[luz\]/.test(m)) return { texto: 'A máquina ficou escura na imagem.', trocarFoto: true, soTexto: true }
  if (/^Foto escura/i.test(m)) return { texto: 'A foto da máquina está escura demais. Troque a foto.', trocarFoto: true, soTexto: false }
  if (/^Sem cultura confirmada/i.test(m)) return { texto: 'Falta confirmar em que lavoura esta máquina trabalha.', trocarFoto: false, soTexto: false }
  if (/cena não ficou boa|não consegui conferir se/i.test(m)) return { texto: 'Não deu para fazer uma imagem boa com essa foto.', trocarFoto: true, soTexto: true }
  if (/não é desta máquina|sem foto certa|baixar a foto/i.test(m)) return { texto: 'A foto desta máquina não serve. Troque a foto.', trocarFoto: true, soTexto: false }
  if (/limit|quota|billing|rate|429|sobrecarreg|overloaded/i.test(m)) return { texto: 'A IA está ocupada agora. Tente de novo daqui a pouco.', trocarFoto: false, soTexto: false }
  if (/timeout|aborted|fetch failed|ECONN/i.test(m)) return { texto: 'Demorou demais e a conexão caiu. Tente de novo.', trocarFoto: false, soTexto: false }
  if (/não configurada/i.test(m)) return { texto: 'A IA não está ligada no portal. Avise a T.I.', trocarFoto: false, soTexto: false }
  return { texto: 'Não consegui fazer o post agora.', trocarFoto: false, soTexto: true }
}
