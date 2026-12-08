// ============================================================================
// Ponto: importa o AFD que o RH envia pela tela /ponto (Etapa 1.3, D5 = só importação manual).
// Aceita o .zip do Pontotel (um AFD por empresa dentro) ou o .txt solto.
// Para cada AFD: lê (afd.ts) → abre a importação → manda as batidas em lotes de 500 → recalcula os dias.
// Banco: sql/ponto-05-importar-afd.sql. Só servidor (service role).
// ============================================================================
import { createHash } from 'node:crypto'
import JSZip from 'jszip'
import { supabaseAdmin } from '@/lib/server/supabase-admin'
import { lerAfd, mascararCpf } from './afd'

const LOTE = 500

export interface ResultadoAfd {
  arquivo: string
  empresa: 'NOVA' | 'CASTRO' | null
  razao_social: string
  de: string | null
  ate: string | null
  lidas: number
  novas: number
  versoes: number
  repetidas: number
  orfas: number
  sem_cadastro: { cpf: string; nome: string | null }[]   // CPF mascarado + nome do relógio
  dias_recalculados: number
  avisos: string[]
  erro?: string
}

const ehZip = (b: Uint8Array) => b[0] === 0x50 && b[1] === 0x4b   // "PK"

/** Junta os AFD (.txt) do zip, entrando nos zips de dentro: o Pontotel baixa
 *  e05-….zip → { e05-status….xls, e05-sucesso….zip → AFDs/<empresa>/AFD….txt }. */
async function afdsDoZip(bytes: Uint8Array, nivel: number, saida: { nome: string; bytes: Uint8Array }[]) {
  const zip = await JSZip.loadAsync(bytes)
  for (const f of Object.values(zip.files)) {
    if (f.dir) continue
    if (/\.txt$/i.test(f.name)) {
      saida.push({ nome: f.name.split('/').pop() || f.name, bytes: await f.async('uint8array') })
    } else if (/\.zip$/i.test(f.name) && nivel < 3) {
      await afdsDoZip(await f.async('uint8array'), nivel + 1, saida)
    }
  }
}

/** Separa os AFD de dentro do arquivo enviado. O AFD vem em ISO-8859-1 (latin1). */
export async function extrairAfds(nome: string, bytes: Uint8Array): Promise<{ nome: string; bytes: Uint8Array }[]> {
  if (!ehZip(bytes)) return [{ nome, bytes }]
  const saida: { nome: string; bytes: Uint8Array }[] = []
  await afdsDoZip(bytes, 1, saida)
  if (saida.length === 0) throw new Error('O .zip não tem nenhum AFD (.txt) dentro. Envie o .zip baixado do Pontotel em E05 › Extrair 671.')
  return saida
}

async function importarUm(nome: string, bytes: Uint8Array, userId: string): Promise<ResultadoAfd> {
  const afd = lerAfd(new TextDecoder('latin1').decode(bytes))
  const base: ResultadoAfd = {
    arquivo: nome, empresa: afd.empresa, razao_social: afd.razao_social, de: afd.de, ate: afd.ate,
    lidas: afd.batidas.length, novas: 0, versoes: 0, repetidas: 0, orfas: 0, sem_cadastro: [],
    dias_recalculados: 0, avisos: afd.avisos,
  }
  if (!afd.empresa) return { ...base, erro: `CNPJ ${afd.cnpj} não é da NOVA nem da CASTRO. Nada foi gravado.` }

  const hash = createHash('sha256').update(bytes).digest('hex')
  const { data: impId, error: eA } = await supabaseAdmin.rpc('ponto_importacao_abrir', {
    p_empresa: afd.empresa, p_cnpj: afd.cnpj, p_nome_arquivo: nome, p_hash_arquivo: hash,
    p_de: afd.de, p_ate: afd.ate, p_linhas: afd.batidas.length, p_usuario: userId,
  })
  if (eA) throw new Error('ponto_importacao_abrir: ' + eA.message)

  const tocados: { f: string; d: string }[] = []
  const cpfsOrfaos = new Set<string>()
  for (let i = 0; i < afd.batidas.length; i += LOTE) {
    const { data, error } = await supabaseAdmin.rpc('ponto_importar_afd_lote', {
      p_importacao: impId, p_itens: afd.batidas.slice(i, i + LOTE),
    })
    if (error) throw new Error('ponto_importar_afd_lote: ' + error.message)
    base.novas += data.novas
    base.versoes += data.versoes
    base.repetidas += data.repetidas
    base.orfas += data.orfas
    for (const c of data.cpfs_orfaos as string[]) cpfsOrfaos.add(c)
    tocados.push(...(data.tocados as { f: string; d: string }[]))
  }

  base.sem_cadastro = [...cpfsOrfaos].map((c) => ({ cpf: mascararCpf(c), nome: afd.nomes[c] ?? null }))
  const { data: dias, error: eF } = await supabaseAdmin.rpc('ponto_importacao_fechar', {
    p_importacao: impId, p_tocados: tocados,
    p_detalhe: { versoes: base.versoes, sem_cadastro: base.sem_cadastro, avisos: base.avisos },
  })
  if (eF) throw new Error('ponto_importacao_fechar: ' + eF.message)
  base.dias_recalculados = Number(dias) || 0
  return base
}

export async function importarArquivoPonto(nome: string, bytes: Uint8Array, userId: string): Promise<ResultadoAfd[]> {
  const afds = await extrairAfds(nome, bytes)
  const saida: ResultadoAfd[] = []
  for (const a of afds) {
    try {
      saida.push(await importarUm(a.nome, a.bytes, userId))
    } catch (e) {
      saida.push({
        arquivo: a.nome, empresa: null, razao_social: '', de: null, ate: null, lidas: 0, novas: 0, versoes: 0,
        repetidas: 0, orfas: 0, sem_cadastro: [], dias_recalculados: 0, avisos: [], erro: (e as Error).message,
      })
    }
  }
  return saida
}

export interface ImportacaoFeita {
  id: number; empresa_ponto: string; nome_arquivo: string | null; de: string | null; ate: string | null
  linhas: number; novas: number; repetidas: number; orfas: number; importado_em: string; por: string | null
}

function diaAntes(iso: string): string {
  const d = new Date(iso + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() - 1)
  return d.toISOString().slice(0, 10)
}

/** Últimas importações (para a tela). */
export async function ultimasImportacoes(limite = 20): Promise<ImportacaoFeita[]> {
  const { data, error } = await supabaseAdmin
    .from('ponto_importacao')
    .select('id, empresa_ponto, nome_arquivo, periodo, linhas, novas, repetidas, orfas, importado_em, importado_por')
    .order('importado_em', { ascending: false })
    .limit(limite)
  if (error) throw new Error('ponto_importacao: ' + error.message)
  const ids = [...new Set((data || []).map((r) => r.importado_por).filter(Boolean))] as string[]
  const nomes = new Map<string, string>()
  if (ids.length) {
    const { data: us } = await supabaseAdmin.from('financeiro_usu').select('id, nome').in('id', ids)
    for (const u of us || []) nomes.set(u.id as string, u.nome as string)
  }
  return (data || []).map((r) => {
    const m = /^[[(]([^,]*),([^)\]]*)[)\]]$/.exec((r.periodo as string) || '')
    return {
      id: r.id as number, empresa_ponto: r.empresa_ponto as string, nome_arquivo: r.nome_arquivo as string | null,
      de: m?.[1] || null, ate: m?.[2] ? diaAntes(m[2]) : null,   // daterange '[a,b)': o fim vem exclusivo
      linhas: r.linhas as number, novas: r.novas as number, repetidas: r.repetidas as number, orfas: r.orfas as number,
      importado_em: r.importado_em as string, por: nomes.get(r.importado_por as string) ?? null,
    }
  })
}
