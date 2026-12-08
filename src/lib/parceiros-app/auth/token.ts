import { createHash, randomBytes } from 'node:crypto'

/** Token aleatório que vai para o cookie/link. No banco só fica o hash. */
export function novoToken(): string {
  return randomBytes(32).toString('base64url')
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}
