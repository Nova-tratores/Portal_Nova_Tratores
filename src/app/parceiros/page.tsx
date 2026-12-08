import { connection } from 'next/server'
import { redirect } from 'next/navigation'

export default async function Raiz() {
  await connection() // gera a cada pedido (a CSP com nonce não funciona em página estática)
  redirect('/parceiros/inicio')
}
