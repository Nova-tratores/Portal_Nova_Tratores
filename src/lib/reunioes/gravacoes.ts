// GRAVAÇÕES das reuniões no Storage do Supabase (José, 17/11/2026: "vamos de Supabase", para centralizar).
// Bucket PRIVADO `reunioes-gravacoes` (criado sozinho na 1ª gravação). O vídeo sobe direto do navegador do PC
// da sala por URL assinada — não passa pelo banco nem pelo servidor do portal. A lista de partes fica em
// tickets.payload.gravacoes. Guardadas PARA SEMPRE (José, 02/12/2026: "tira a trava de 60 dias") — só o Dev apaga.
import { supabaseAdmin } from '@/lib/server/supabase-admin'

export const BUCKET_GRAVACOES = 'reunioes-gravacoes'

// quem vê: regras num arquivo sem servidor (a tela também usa)
export * from './gravacoes-regras'

export interface GravacaoParte { key: string; inicio: string; fim: string; bytes: number; parte: number; por: string }

let bucketOk = false
/** Cria o bucket privado se ainda não existe (uma vez por processo). */
export async function garantirBucket() {
  if (bucketOk) return
  const { data } = await supabaseAdmin.storage.getBucket(BUCKET_GRAVACOES)
  if (!data) {
    const { error } = await supabaseAdmin.storage.createBucket(BUCKET_GRAVACOES, { public: false, fileSizeLimit: '100MB', allowedMimeTypes: ['video/webm'] })
    if (error && !/exist/i.test(error.message)) throw new Error(`Não deu para criar o espaço das gravações: ${error.message}`)
  }
  bucketOk = true
}

/** Caminho no bucket: <id da reunião>/<AAAAMMDD-HHMMSS>-parte<N>.webm */
export function chaveGravacao(reuniaoId: string, inicioISO: string, parte: number) {
  const t = inicioISO.replace(/[:-]|\.\d{3}Z?/g, '').replace('T', '-').slice(0, 15)
  return `${reuniaoId}/${t}-parte${parte}.webm`
}
