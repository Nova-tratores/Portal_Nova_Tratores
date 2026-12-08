import 'server-only'
import { enviarEmail as enviarSMTP } from '@/lib/ajustes/email'

// E-mails da área do parceiro saem pelo MESMO SMTP do portal (lib/ajustes/email.ts).
// Sem SMTP configurado: em desenvolvimento o e-mail aparece no terminal; em produção dá erro.
export async function enviarEmail(para: string, assunto: string, html: string, texto: string): Promise<void> {
  const r = await enviarSMTP({ to: para, subject: assunto, html, text: texto })
  if (r.ok) return
  if (r.motivo === 'smtp_nao_configurado' && process.env.NODE_ENV !== 'production') {
    console.log(`\n[e-mail de teste, não enviado] Para: ${para}\nAssunto: ${assunto}\n${texto}\n`)
    return
  }
  throw new Error(`e-mail não saiu: ${r.motivo ?? ''} ${r.erro ?? ''}`.trim())
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/** E-mail simples com um botão. Sem imagens externas. */
export function emailComBotao(titulo: string, paragrafos: string[], botao: string, link: string) {
  const html = `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#ffffff;font-family:Segoe UI,Roboto,Arial,sans-serif;color:#13213c">
<div style="max-width:520px;margin:0 auto;padding:28px 20px">
<p style="font-weight:800;letter-spacing:.12em;color:#c8102e;font-size:13px;margin:0 0 12px">NOVA TRATORES</p>
<h1 style="font-size:22px;margin:0 0 16px">${esc(titulo)}</h1>
${paragrafos.map((p) => `<p style="font-size:16px;line-height:1.5;margin:0 0 14px">${esc(p)}</p>`).join('')}
<p style="margin:24px 0"><a href="${esc(link)}" style="background:#c8102e;color:#ffffff;text-decoration:none;font-weight:700;padding:13px 22px;border-radius:10px;display:inline-block">${esc(botao)}</a></p>
<p style="font-size:13px;color:#13213cb3;margin:0">Se o botão não abrir, copie este endereço no navegador:<br>${esc(link)}</p>
</div></body></html>`
  const texto = `${titulo}\n\n${paragrafos.join('\n\n')}\n\n${botao}: ${link}`
  return { html, texto }
}
