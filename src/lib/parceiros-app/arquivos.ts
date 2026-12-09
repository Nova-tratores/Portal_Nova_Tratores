import 'server-only'

// ÚNICO arquivo da área do parceiro que fala com o Storage do Supabase (exceção registrada em
// __tests__/area-parceiro.test.ts). Fica PRESO ao balde privado "parceiros-midias": não há como
// pedir outro balde. Quem decide SE o parceiro pode ver/subir é lib/parceiros-app/midias.ts.
const BALDE = 'parceiros-midias'

function base() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !chave) throw new Error('Storage não configurado')
  return { url: url.replace(/\/$/, ''), chave }
}

function caminhoSeguro(caminho: string) {
  if (!/^(nova|empresas\/[0-9a-f-]{36})\/[0-9a-f-]{36}\.[a-z0-9]{2,4}$/.test(caminho)) throw new Error('caminho inválido')
  return caminho
}

export async function guardarArquivo(caminho: string, dados: Uint8Array, mime: string): Promise<void> {
  const { url, chave } = base()
  const r = await fetch(`${url}/storage/v1/object/${BALDE}/${caminhoSeguro(caminho)}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${chave}`, apikey: chave, 'Content-Type': mime, 'x-upsert': 'false', 'cache-control': '3600' },
    body: new Uint8Array(dados), // cópia com ArrayBuffer próprio (o tipo do fetch não aceita SharedArrayBuffer)
  })
  if (!r.ok) throw new Error(`Storage recusou (${r.status}): ${(await r.text()).slice(0, 200)}`)
}

/** Lê o arquivo do balde privado. Devolve o corpo para o servidor repassar ao navegador. */
export async function lerArquivo(caminho: string): Promise<Response> {
  const { url, chave } = base()
  return fetch(`${url}/storage/v1/object/${BALDE}/${caminhoSeguro(caminho)}`, {
    headers: { Authorization: `Bearer ${chave}`, apikey: chave },
  })
}
