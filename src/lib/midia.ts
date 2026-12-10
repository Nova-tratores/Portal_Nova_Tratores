// Links públicos dos arquivos com o domínio da Nova (midia.novatratores.com).
//
// O Supabase tem o domínio próprio `midia.novatratores.com` (CNAME na Namecheap →
// <ref>.supabase.co, add-on "Custom Domain"). Qualquer link
// `https://<ref>.supabase.co/storage/v1/object/public/...` vale igual em
// `https://midia.novatratores.com/storage/v1/object/public/...`.
//
// Mudam os LINKS DOS ARQUIVOS (públicos e ASSINADOS — o link assinado de bucket privado
// vale igual no domínio da Nova, conferido 10/12/2026): o login e as consultas continuam no endereço do
// Supabase (trocar o NEXT_PUBLIC_SUPABASE_URL mudaria a chave da sessão e
// deslogaria todo mundo). Uploads também seguem pelo endereço original.
//
// Uso: `comMidia(createClient(...))` nos clientes que geram link com
// getPublicUrl, e `urlMidia(url)` em link montado à mão.

const MIDIA = (process.env.NEXT_PUBLIC_MIDIA_URL || 'https://midia.novatratores.com').replace(/\/+$/, '');

function origemSupabase(): string | null {
  const u = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!u) return null;
  try {
    return new URL(u).origin;
  } catch {
    return null;
  }
}

const TRECHO_PUBLICO = '/storage/v1/object/public/';
// Trechos de link de arquivo que o domínio da Nova também serve
const TRECHOS = [TRECHO_PUBLICO, '/storage/v1/object/sign/', '/storage/v1/render/image/'];

/** Host do domínio dos arquivos (para listas de hosts permitidos). */
export function hostMidia(): string | null {
  if (MIDIA === 'off') return null;
  try {
    return new URL(MIDIA).host;
  } catch {
    return null;
  }
}

/** Link público de um arquivo, já no domínio da Nova (para montar à mão). */
export function urlPublica(bucket: string, caminho: string): string {
  const base = MIDIA === 'off' ? (process.env.NEXT_PUBLIC_SUPABASE_URL || '') : MIDIA;
  return `${base.replace(/\/+$/, '')}${TRECHO_PUBLICO}${bucket}/${caminho.replace(/^\/+/, '')}`;
}

/** Troca o endereço do Supabase pelo domínio da Nova num link de arquivo (público ou assinado). */
export function urlMidia<T extends string | null | undefined>(url: T, origem = origemSupabase()): T {
  if (!url || !origem || MIDIA === 'off') return url;
  const s = url as string;
  if (!TRECHOS.some((t) => s.startsWith(origem + t))) return url;
  return (MIDIA + s.slice(origem.length)) as T;
}

type Assinada = { data: { signedUrl: string } | null; error: unknown };
type Assinadas = { data: { signedUrl: string | null }[] | null; error: unknown };
type ApiArquivos = {
  getPublicUrl: (...a: never[]) => { data: { publicUrl: string } };
  createSignedUrl?: (...a: never[]) => Promise<Assinada>;
  createSignedUrls?: (...a: never[]) => Promise<Assinadas>;
};
type ComStorage = { storage: { from: (bucket: string) => ApiArquivos } };

/** Faz o getPublicUrl e o createSignedUrl(s) deste cliente devolverem o link com o domínio da Nova. */
export function comMidia<C>(cliente: C): C {
  const c = cliente as unknown as ComStorage;
  const storage = c?.storage;
  if (!storage || (storage as { __midia?: boolean }).__midia) return cliente;
  const fromOriginal = storage.from.bind(storage);
  storage.from = (bucket: string) => {
    const api = fromOriginal(bucket);
    const original = api.getPublicUrl.bind(api) as (...a: unknown[]) => { data: { publicUrl: string } };
    (api as { getPublicUrl: unknown }).getPublicUrl = (...args: unknown[]) => {
      const r = original(...args);
      return { ...r, data: { ...r.data, publicUrl: urlMidia(r.data.publicUrl) } };
    };
    if (typeof api.createSignedUrl === 'function') {
      const assinar = api.createSignedUrl.bind(api) as (...a: unknown[]) => Promise<Assinada>;
      (api as { createSignedUrl: unknown }).createSignedUrl = async (...args: unknown[]) => {
        const r = await assinar(...args);
        return r?.data?.signedUrl ? { ...r, data: { ...r.data, signedUrl: urlMidia(r.data.signedUrl) } } : r;
      };
    }
    if (typeof api.createSignedUrls === 'function') {
      const assinarVarios = api.createSignedUrls.bind(api) as (...a: unknown[]) => Promise<Assinadas>;
      (api as { createSignedUrls: unknown }).createSignedUrls = async (...args: unknown[]) => {
        const r = await assinarVarios(...args);
        if (!Array.isArray(r?.data)) return r;
        return { ...r, data: r.data.map((d) => (d?.signedUrl ? { ...d, signedUrl: urlMidia(d.signedUrl) } : d)) };
      };
    }
    return api;
  };
  (storage as { __midia?: boolean }).__midia = true;
  return cliente;
}
