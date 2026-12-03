// =============================================================================
// IA de reserva do Marketing (02/12/2026). A conta da Anthropic bateu o limite de uso (volta 01/01/2027) e o robô de
// posts parou. Quando o Claude responde "limite de uso"/"sem crédito", o mesmo pedido (mesmas instruções e mesmo
// molde JSON) vai para a OpenAI, que já é usada nas imagens. Com o limite liberado, volta sozinho para o Claude.
// Modelo: MARKETING_IA_RESERVA (padrão gpt-5.5). Desligar: MARKETING_IA_RESERVA=off.
// =============================================================================

/** Erro do Claude que vale tentar na reserva (limite de uso, crédito, sobrecarga). */
export function caiNaReserva(e: unknown): boolean {
  if (process.env.MARKETING_IA_RESERVA === 'off' || !process.env.OPENAI_API_KEY) return false
  return /usage limits|credit balance|billing|rate_limit|overloaded|ANTHROPIC_API_KEY/i.test(String((e as Error)?.message || e))
}

/** Pede um JSON no molde à OpenAI. `imagem`/`imagens` = URL (ou data:) de fotos para a IA olhar, na ordem. */
export async function jsonPelaReserva<T>(o: { sistema?: string; pedido: string; imagem?: string | null; imagens?: string[]; molde: Record<string, unknown>; nome: string }): Promise<T> {
  const modelo = process.env.MARKETING_IA_RESERVA && process.env.MARKETING_IA_RESERVA !== 'off' ? process.env.MARKETING_IA_RESERVA : 'gpt-5.5'
  const fotos = [...(o.imagem ? [o.imagem] : []), ...(o.imagens || [])]
  const conteudo = fotos.length ? [...fotos.map((url) => ({ type: 'image_url', image_url: { url } })), { type: 'text', text: o.pedido }] : o.pedido
  const r = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: modelo,
      max_completion_tokens: 8000,
      response_format: { type: 'json_schema', json_schema: { name: o.nome, strict: true, schema: o.molde } },
      messages: [...(o.sistema ? [{ role: 'system', content: o.sistema }] : []), { role: 'user', content: conteudo }],
    }),
    signal: AbortSignal.timeout(180_000),
  })
  const j = (await r.json().catch(() => ({}))) as { choices?: { message?: { content?: string; refusal?: string } }[]; error?: { message?: string } }
  if (!r.ok) throw new Error(`IA de reserva (OpenAI): ${j.error?.message || `HTTP ${r.status}`}`)
  const msg = j.choices?.[0]?.message
  if (msg?.refusal) throw new Error('a IA recusou este pedido')
  if (!msg?.content) throw new Error('a IA de reserva não respondeu')
  return JSON.parse(msg.content) as T
}
