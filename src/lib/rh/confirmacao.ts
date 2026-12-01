// Confirmação para o candidato que mandou currículo em /vagas (José, 01/12/2026: "assim que ele enviar,
// manda pelo email dele, pelo chatwoot: recebemos o seu currículo com sucesso, aguarde...").
// SÓ SERVIDOR. Nunca lança: devolve se cada canal deu certo (fica gravado no candidato).
import { avisarPeloChatwoot } from '@/lib/chatwoot/avisar-pessoa'
import { enviarEmail } from '@/lib/ajustes/email'

export interface Candidato { nome: string; celular: string | null; email: string | null; vaga: string }

const primeiroNome = (n: string) => {
  const p = n.trim().split(/\s+/)[0] || ''
  return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase()
}
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))

export function textoWhatsApp(c: Candidato): string {
  return [
    `Olá, ${primeiroNome(c.nome)}! Aqui é da *Nova Tratores*.`,
    '',
    `Recebemos o seu currículo para a vaga de *${c.vaga}* com sucesso.`,
    '',
    'Nossa equipe vai analisar com calma. Se o seu perfil combinar com a vaga, a gente chama você por aqui mesmo para os próximos passos.',
    '',
    'Obrigado pelo interesse em fazer parte do nosso time!',
  ].join('\n')
}

function htmlEmail(c: Candidato): string {
  const nome = esc(primeiroNome(c.nome)); const vaga = esc(c.vaga)
  return `<!doctype html><html><body style="margin:0;background:#f2f2f3;font-family:Arial,Helvetica,sans-serif;color:#4D4D4F">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f2f3;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden">
<tr><td style="height:6px;background:#E31837"></td></tr>
<tr><td style="padding:32px 32px 8px"><img src="https://portal.novatratores.com/Logo_Nova.png" alt="Nova Tratores" height="36" style="display:block;height:36px"></td></tr>
<tr><td style="padding:16px 32px 8px"><h1 style="margin:0;font-size:24px;line-height:1.25;color:#231F20">Recebemos seu currículo, ${nome}!</h1></td></tr>
<tr><td style="padding:8px 32px 0;font-size:16px;line-height:1.6">
<p style="margin:0 0 14px">Seu currículo para a vaga de <b style="color:#231F20">${vaga}</b> chegou com sucesso.</p>
<p style="margin:0 0 14px">Nossa equipe vai analisar com calma. Se o seu perfil combinar com a vaga, entramos em contato pelo WhatsApp que você informou para os próximos passos.</p>
<p style="margin:0 0 24px">Obrigado pelo interesse em fazer parte do nosso time!</p></td></tr>
<tr><td style="padding:0 32px 32px;font-size:14px;color:#8a8b8d">Nova Tratores · Concessionária Mahindra · Piraju/SP</td></tr>
</table></td></tr></table></body></html>`
}

/** Manda a confirmação no WhatsApp (NovaZap) e no e-mail (se tiver). Os dois ao mesmo tempo. */
export async function confirmarCandidato(c: Candidato): Promise<{ whats: boolean; email: boolean | null }> {
  const [w, e] = await Promise.allSettled([
    c.celular ? avisarPeloChatwoot(c.celular, c.nome, textoWhatsApp(c)) : Promise.resolve({ ok: false as const, motivo: 'sem_celular' as const }),
    c.email
      ? enviarEmail({ to: c.email, subject: 'Recebemos seu currículo · Nova Tratores', html: htmlEmail(c), text: textoWhatsApp(c).replace(/\*/g, '') })
      : Promise.resolve(null),
  ])
  const whats = w.status === 'fulfilled' && w.value.ok
  const email = e.status === 'fulfilled' ? (e.value === null ? null : !!(e.value as { ok?: boolean }).ok) : false
  if (!whats) console.warn('[vagas] confirmação no WhatsApp não foi:', w.status === 'fulfilled' ? w.value : w.reason)
  if (email === false) console.warn('[vagas] confirmação por e-mail não foi:', e.status === 'fulfilled' ? e.value : e.reason)
  return { whats, email }
}
