import { randomBytes, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from 'node:crypto'

// Senha guardada como scrypt (lento de propósito, para dificultar adivinhação).
// Formato: scrypt$N$r$p$sal(base64)$hash(base64)
const N = 32768
const R = 8
const P = 1
const TAM = 64
const MAXMEM = 128 * N * R * 2

function scrypt(senha: string, sal: Buffer, n: number, r: number, p: number): Promise<Buffer> {
  const opts: ScryptOptions = { N: n, r, p, maxmem: MAXMEM }
  return new Promise((ok, erro) =>
    scryptCb(senha.normalize('NFKC'), sal, TAM, opts, (e, chave) => (e ? erro(e) : ok(chave))),
  )
}

export const SENHA_MIN = 10

export async function gerarHashSenha(senha: string): Promise<string> {
  if (senha.length < SENHA_MIN) throw new Error('senha curta')
  const sal = randomBytes(16)
  const hash = await scrypt(senha, sal, N, R, P)
  return `scrypt$${N}$${R}$${P}$${sal.toString('base64')}$${hash.toString('base64')}`
}

export async function conferirSenha(senha: string, guardado: string | null): Promise<boolean> {
  // Sem hash guardado: calcula mesmo assim para levar o mesmo tempo
  // (não deixa descobrir quais e-mails existem pelo tempo de resposta).
  const partes = (guardado ?? HASH_FALSO).split('$')
  if (partes.length !== 6 || partes[0] !== 'scrypt') return false
  const [, n, r, p, salB64, hashB64] = partes
  const esperado = Buffer.from(hashB64, 'base64')
  const calculado = await scrypt(senha, Buffer.from(salB64, 'base64'), Number(n), Number(r), Number(p))
  const igual = esperado.length === calculado.length && timingSafeEqual(esperado, calculado)
  return guardado !== null && igual
}

const HASH_FALSO = `scrypt$${N}$${R}$${P}$${Buffer.alloc(16).toString('base64')}$${Buffer.alloc(TAM).toString('base64')}`
