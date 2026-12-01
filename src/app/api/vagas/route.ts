// Página pública /vagas (José, 30/11/2026): o candidato se cadastra sozinho, SEM login.
// POST { acao: 'upload', nome, tipo, tamanho } → link assinado para subir o currículo direto no
//        bucket PRIVADO rh-documentos (pasta curriculos/site/). Direto = não passa do limite de 4,5 MB da Vercel.
// POST { acao: 'enviar', ...dados, arquivo_path, arquivo_nome, hp, t0 } → grava em rh_curriculos (origem 'site').
// Proteção contra robô: campo escondido "hp" tem que vir vazio, o formulário tem que ter ficado
// aberto mais de 5 s (t0) e cada endereço de internet só manda 5 por hora.
import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/server/supabase-admin'
import { normalizarCelular } from '@/lib/reunioes/convite'
import { confirmarCandidato } from '@/lib/rh/confirmacao'
import { AREAS, CNH, COMO_SOUBE, ESCOLARIDADE, MAX_ARQUIVO_MB, TIPOS_ARQUIVO, VAGAS } from '@/lib/rh/vagas'

export const dynamic = 'force-dynamic'

const BUCKET = 'rh-documentos'
const PASTA = 'curriculos/site/'
const envios = new Map<string, number[]>() // ip → horários (vale enquanto o servidor estiver de pé)

const ipDe = (req: NextRequest) => (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'sem-ip'
const txt = (v: unknown, max = 200) => { const s = String(v ?? '').trim().slice(0, max); return s || null }
const daLista = (v: unknown, lista: string[]) => (lista.includes(String(v)) ? String(v) : null)
const erro = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status })

function passouLimite(ip: string) {
  const agora = Date.now()
  const lista = (envios.get(ip) || []).filter((t) => agora - t < 3600_000)
  envios.set(ip, lista)
  return lista.length >= 5
}

export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => null)
  if (!b) return erro('Pedido inválido.')
  const ip = ipDe(req)

  if (b.acao === 'upload') {
    if (passouLimite(ip)) return erro('Muitos envios seguidos. Tente de novo mais tarde.', 429)
    if (!TIPOS_ARQUIVO.includes(String(b.tipo))) return erro('Envie o currículo em PDF, Word ou foto.')
    if (Number(b.tamanho) > MAX_ARQUIVO_MB * 1024 * 1024) return erro(`O arquivo passa de ${MAX_ARQUIVO_MB} MB.`)
    const limpo = String(b.nome || 'curriculo').normalize('NFD').replace(/[^\w.-]/g, '_').slice(-60)
    const path = `${PASTA}${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${limpo}`
    const { data, error } = await supabaseAdmin.storage.from(BUCKET).createSignedUploadUrl(path)
    if (error || !data) return erro('Não conseguimos preparar o envio do arquivo. Tente de novo.', 500)
    return NextResponse.json({ path, token: data.token })
  }

  if (b.acao !== 'enviar') return erro('Ação inválida.')
  if (b.hp) return NextResponse.json({ ok: true }) // robô preencheu o campo escondido: finge que deu certo
  if (!b.t0 || Date.now() - Number(b.t0) < 5000) return erro('Confira os dados e envie de novo.')
  if (passouLimite(ip)) return erro('Muitos envios seguidos. Tente de novo mais tarde.', 429)
  if (!b.consentimento) return erro('É preciso aceitar que a Nova Tratores guarde seus dados.')

  const nome = txt(b.nome, 120)
  const vaga = daLista(b.vaga, VAGAS.map((v) => v.nome))
  const celular = normalizarCelular(b.celular)
  if (!nome || nome.length < 3) return erro('Coloque seu nome completo.')
  if (!celular) return erro('Celular inválido. Use DDD + número, ex.: (14) 99999-1234.')
  if (!vaga) return erro('Escolha a vaga.')
  const email = txt(b.email, 120)
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return erro('E-mail inválido.')

  const arquivo_path = txt(b.arquivo_path, 300)
  if (arquivo_path && (!arquivo_path.startsWith(PASTA) || arquivo_path.includes('..'))) return erro('Arquivo inválido.')
  const nasc = txt(b.nascimento, 10)
  const anos = Number(b.anos_experiencia)
  const pret = Number(String(b.pretensao || '').replace(/\./g, '').replace(',', '.').replace(/[^\d.]/g, ''))

  const linha = {
    origem: 'site', consentimento_em: new Date().toISOString(), criado_por: 'site /vagas',
    nome, celular, email, vaga,
    cidade: txt(b.cidade, 80), estado: txt(b.estado, 2)?.toUpperCase() || null,
    nascimento: nasc && /^\d{4}-\d{2}-\d{2}$/.test(nasc) ? nasc : null,
    escolaridade: daLista(b.escolaridade, ESCOLARIDADE), cnh: daLista(b.cnh, CNH),
    areas: (Array.isArray(b.areas) ? b.areas : []).map(String).filter((a: string) => AREAS.includes(a)),
    anos_experiencia: Number.isFinite(anos) && anos >= 0 && anos < 70 ? Math.round(anos) : null,
    pretensao: Number.isFinite(pret) && pret > 0 && pret < 1_000_000 ? pret : null,
    disponivel_imediato: b.disponivel_imediato === 'sim' ? true : b.disponivel_imediato === 'nao' ? false : null,
    ultima_empresa: txt(b.ultima_empresa, 120), ultimo_cargo: txt(b.ultimo_cargo, 120),
    como_soube: daLista(b.como_soube, COMO_SOUBE), observacao: txt(b.sobre, 1500),
    indicado_por: b.como_soube === 'Indicação' ? txt(b.indicado_por, 120) : null,
    conhece_alguem: b.conhece_alguem === 'sim' ? true : b.conhece_alguem === 'nao' ? false : null,
    conhece_quem: b.conhece_alguem === 'sim' ? txt(b.conhece_quem, 120) : null,
    arquivo_path, arquivo_nome: arquivo_path ? txt(b.arquivo_nome, 150) : null,
  }
  const { data: novo, error } = await supabaseAdmin.from('rh_curriculos').insert([linha]).select('id').single()
  if (error) {
    console.error('[vagas] não gravou:', error.message)
    return erro('Não conseguimos enviar agora. Tente de novo em alguns minutos.', 500)
  }
  envios.get(ip)?.push(Date.now())
  // confirmação para o candidato (WhatsApp pelo NovaZap + e-mail). Falhar aqui NÃO desfaz a candidatura.
  try {
    const r = await confirmarCandidato({ nome, celular, email, vaga })
    await supabaseAdmin.from('rh_curriculos').update({ aviso_whats_ok: r.whats, aviso_email_ok: r.email }).eq('id', novo.id)
  } catch (e) { console.warn('[vagas] confirmação:', e) }
  return NextResponse.json({ ok: true })
}
