// Cookie de sessão do PARCEIRO (não tem nada a ver com o login dos funcionários,
// que fica no navegador pelo Supabase). Ele só vale dentro de /parceiros:
// o navegador nem envia esse cookie para as telas do portal interno.
// Em produção o prefixo __Secure- obriga HTTPS.
export const COOKIE_SESSAO = process.env.NODE_ENV === 'production' ? '__Secure-par_sessao' : 'par_sessao'
export const CAMINHO_COOKIE = '/parceiros'

export const SESSAO_DIAS = 14
