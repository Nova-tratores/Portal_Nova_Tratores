// =============================================================================
// Saúde das IAs (07/12/2026). O crédito da OpenAI acabou em 05/12 e 8 telas ficaram sem IA (Assistente, áudio do
// NovaZap, câmeras, contas a pagar, CRLV, patrimônio, artes) por 2 dias sem ninguém perceber.
// José: "sim" ao aviso, "mas só para o T.I.". Todo dia às 08:00 (agendador 'ti-saude-ia') faz uma chamada mínima
// à OpenAI e ao Claude (fração de centavo); se responder sem crédito / limite de gasto, avisa o T.I. no sino,
// no máximo 1 aviso por dia por fornecedor.
// =============================================================================
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin'
import { usuariosTI, notificarUsuarios } from '@/lib/faturamento/alerta-ti'

type Teste = { nome: string; ok: boolean; problema?: string }

const SEM_CREDITO = /insufficient_quota|no credits|credit balance|billing|usage limit|spend limit|quota/i

async function testarOpenAI(): Promise<Teste> {
  if (!process.env.OPENAI_API_KEY) return { nome: 'OpenAI', ok: false, problema: 'sem chave (OPENAI_API_KEY) no servidor' }
  const r = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST', headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'gpt-5-nano', input: 'ok', max_output_tokens: 16 }), signal: AbortSignal.timeout(30_000),
  }).catch((e: Error) => ({ ok: false, status: 0, text: async () => e.message }) as unknown as Response)
  if (r.ok) return { nome: 'OpenAI', ok: true }
  const t = await r.text()
  if (r.status === 401) return { nome: 'OpenAI', ok: false, problema: 'chave inválida ou vencida' }
  if (SEM_CREDITO.test(t)) return { nome: 'OpenAI', ok: false, problema: 'sem crédito: recarregar em platform.openai.com → Billing' }
  return { nome: 'OpenAI', ok: true }   // outro erro (instabilidade): não alarma
}

async function testarClaude(): Promise<Teste> {
  const k = process.env.ANTHROPIC_API_KEY
  if (!k) return { nome: 'Claude', ok: false, problema: 'sem chave (ANTHROPIC_API_KEY) no servidor' }
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', headers: { 'x-api-key': k, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: 'claude-haiku-5-5', max_tokens: 1, messages: [{ role: 'user', content: 'ok' }] }), signal: AbortSignal.timeout(30_000),
  }).catch((e: Error) => ({ ok: false, status: 0, text: async () => e.message }) as unknown as Response)
  if (r.ok) return { nome: 'Claude', ok: true }
  const t = await r.text()
  if (r.status === 401) return { nome: 'Claude', ok: false, problema: 'chave inválida ou vencida (a do portal vence 26/12)' }
  if (SEM_CREDITO.test(t)) return { nome: 'Claude', ok: false, problema: 'sem crédito ou limite de gasto do workspace "Portal" atingido: platform.claude.com → Limites' }
  return { nome: 'Claude', ok: true }
}

export async function saudeIA(): Promise<{ resumo?: string; pular?: string }> {
  const testes = await Promise.all([testarOpenAI(), testarClaude()])
  const ruins = testes.filter((t) => !t.ok)
  if (!ruins.length) return { resumo: 'OpenAI e Claude ok' }
  const ti = await usuariosTI()
  const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
  for (const t of ruins) {
    const titulo = `IA parada: ${t.nome}`
    const { data: ja } = await sb.from('portal_notificacoes').select('id').eq('titulo', titulo).gte('created_at', `${hoje}T00:00:00-03:00`).limit(1)
    if (ja?.length) continue
    await notificarUsuarios(ti, { titulo, descricao: `${t.problema}. Enquanto isso, o que usa ${t.nome} no portal fica sem IA.`, link: '/' })
  }
  return { resumo: ruins.map((t) => `${t.nome}: ${t.problema}`).join(' · ') }
}
