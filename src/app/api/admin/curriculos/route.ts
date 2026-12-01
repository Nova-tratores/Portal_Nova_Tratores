// Admin → Currículos (José, 30/11/2026). Banco de candidatos: nome, celular (wa.me), vaga e
// o arquivo do currículo (bucket PRIVADO rh-documentos, pasta curriculos/).
//   GET                      → lista (com link temporário de 5 min para abrir o arquivo)
//   POST  multipart/form-data → cadastra (campo "arquivo" + campos do formulário)
//   PATCH { id, ...campos }  → muda status/observação etc.
//   DELETE ?id=              → apaga o candidato e o arquivo
import { NextRequest, NextResponse } from 'next/server'
import { exigirAdmin } from '@/lib/auth/server'
import { supabaseAdmin } from '@/lib/server/supabase-admin'
import { normalizarCelular } from '@/lib/reunioes/convite'

export const dynamic = 'force-dynamic'

const BUCKET = 'rh-documentos'
const STATUS = ['novo', 'analise', 'entrevista', 'contratado', 'descartado']
const FALTA_SQL = 'Falta rodar sql/rh-curriculos.sql no Supabase.'
const erroBanco = (msg: string) => (/rh_curriculos/.test(msg) && /exist|find/.test(msg) ? FALTA_SQL : msg)

const texto = (v: unknown) => { const s = String(v ?? '').trim(); return s || null }
const numero = (v: unknown) => { const s = String(v ?? '').replace(/\./g, '').replace(',', '.').replace(/[^\d.]/g, ''); return s ? Number(s) : null }
const simNao = (v: unknown) => (v === 'sim' || v === true ? true : v === 'nao' || v === false ? false : null)

/** Campos que o formulário pode mandar (POST e PATCH). */
function campos(b: Record<string, unknown>) {
  const c: Record<string, unknown> = {}
  if ('nome' in b) c.nome = texto(b.nome)
  if ('vaga' in b) c.vaga = texto(b.vaga)
  if ('cidade' in b) c.cidade = texto(b.cidade)
  if ('nascimento' in b) c.nascimento = texto(b.nascimento)
  if ('escolaridade' in b) c.escolaridade = texto(b.escolaridade)
  if ('cnh' in b) c.cnh = texto(b.cnh)
  if ('observacao' in b) c.observacao = texto(b.observacao)
  if ('anos_experiencia' in b) c.anos_experiencia = numero(b.anos_experiencia)
  if ('pretensao' in b) c.pretensao = numero(b.pretensao)
  if ('disponivel_imediato' in b) c.disponivel_imediato = simNao(b.disponivel_imediato)
  if ('areas' in b) {
    const a = Array.isArray(b.areas) ? b.areas : String(b.areas || '').split(',')
    c.areas = a.map((x) => String(x).trim()).filter(Boolean)
  }
  if ('status' in b && STATUS.includes(String(b.status))) c.status = String(b.status)
  return c
}

export async function GET(req: NextRequest) {
  if (!(await exigirAdmin(req))) return NextResponse.json({ error: 'Sem permissão' }, { status: 403 })
  const { data, error } = await supabaseAdmin.from('rh_curriculos').select('*').order('criado_em', { ascending: false })
  if (error) return NextResponse.json({ error: erroBanco(error.message) }, { status: 500 })
  // link temporário para abrir o arquivo (bucket é privado)
  const comLink = await Promise.all((data || []).map(async (c) => {
    if (!c.arquivo_path) return { ...c, arquivo_url: null }
    const { data: s } = await supabaseAdmin.storage.from(BUCKET).createSignedUrl(c.arquivo_path, 300)
    return { ...c, arquivo_url: s?.signedUrl || null }
  }))
  return NextResponse.json({ curriculos: comLink })
}

export async function POST(req: NextRequest) {
  const auth = await exigirAdmin(req)
  if (!auth) return NextResponse.json({ error: 'Sem permissão' }, { status: 403 })
  const fd = await req.formData().catch(() => null)
  if (!fd) return NextResponse.json({ error: 'Formulário inválido' }, { status: 400 })

  const b: Record<string, unknown> = {}
  fd.forEach((v, k) => { if (typeof v === 'string') b[k] = k === 'areas' ? fd.getAll('areas') : v })
  const c = campos(b)
  if (!c.nome) return NextResponse.json({ error: 'Falta o nome.' }, { status: 400 })
  if (!c.vaga) return NextResponse.json({ error: 'Falta a vaga.' }, { status: 400 })
  const celBruto = texto(b.celular)
  const celular = celBruto ? normalizarCelular(celBruto) : null
  if (celBruto && !celular) return NextResponse.json({ error: 'Celular inválido. Use DDD + número, ex.: (14) 99999-1234.' }, { status: 400 })

  // arquivo (opcional, até 10 MB)
  let arquivo_path: string | null = null
  let arquivo_nome: string | null = null
  const arq = fd.get('arquivo')
  if (arq && typeof arq !== 'string' && arq.size > 0) {
    if (arq.size > 10 * 1024 * 1024) return NextResponse.json({ error: 'Arquivo maior que 10 MB.' }, { status: 400 })
    arquivo_nome = arq.name
    const limpo = arq.name.normalize('NFD').replace(/[^\w.-]/g, '_').slice(-80)
    arquivo_path = `curriculos/${Date.now()}-${limpo}`
    const up = await supabaseAdmin.storage.from(BUCKET).upload(arquivo_path, Buffer.from(await arq.arrayBuffer()), {
      contentType: arq.type || 'application/octet-stream', upsert: false,
    })
    if (up.error) return NextResponse.json({ error: `Não subiu o arquivo: ${up.error.message}` }, { status: 500 })
  }

  const { data, error } = await supabaseAdmin.from('rh_curriculos')
    .insert([{ ...c, celular, arquivo_path, arquivo_nome, criado_por: auth.email }]).select().single()
  if (error) {
    if (arquivo_path) await supabaseAdmin.storage.from(BUCKET).remove([arquivo_path]) // não deixa arquivo solto
    return NextResponse.json({ error: erroBanco(error.message) }, { status: 500 })
  }
  return NextResponse.json({ ok: true, curriculo: data })
}

export async function PATCH(req: NextRequest) {
  if (!(await exigirAdmin(req))) return NextResponse.json({ error: 'Sem permissão' }, { status: 403 })
  const b = await req.json().catch(() => ({}))
  const id = Number(b.id)
  if (!id) return NextResponse.json({ error: 'id obrigatório' }, { status: 400 })
  const c = campos(b)
  if ('celular' in b) {
    const bruto = texto(b.celular)
    c.celular = bruto ? normalizarCelular(bruto) : null
    if (bruto && !c.celular) return NextResponse.json({ error: 'Celular inválido.' }, { status: 400 })
  }
  if ('nome' in c && !c.nome) return NextResponse.json({ error: 'Nome não pode ficar vazio.' }, { status: 400 })
  const { error } = await supabaseAdmin.from('rh_curriculos').update(c).eq('id', id)
  if (error) return NextResponse.json({ error: erroBanco(error.message) }, { status: 500 })
  return NextResponse.json({ ok: true })
}

export async function DELETE(req: NextRequest) {
  if (!(await exigirAdmin(req))) return NextResponse.json({ error: 'Sem permissão' }, { status: 403 })
  const id = Number(new URL(req.url).searchParams.get('id'))
  if (!id) return NextResponse.json({ error: 'id obrigatório' }, { status: 400 })
  const { data } = await supabaseAdmin.from('rh_curriculos').select('arquivo_path').eq('id', id).single()
  const { error } = await supabaseAdmin.from('rh_curriculos').delete().eq('id', id)
  if (error) return NextResponse.json({ error: erroBanco(error.message) }, { status: 500 })
  if (data?.arquivo_path) await supabaseAdmin.storage.from(BUCKET).remove([data.arquivo_path])
  return NextResponse.json({ ok: true })
}
