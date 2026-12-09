// Tipo REAL do arquivo pelos primeiros bytes (puro: usado na área do parceiro e no portal interno).
export type TipoMidia = 'imagem' | 'video' | 'pdf'

/** Descobre o tipo REAL pelos primeiros bytes (não confia no nome nem no que o navegador diz). */
export function tipoPorConteudo(b: Uint8Array): { tipo: TipoMidia; mime: string; ext: string } | null {
  const ascii = (i: number, n: number) => String.fromCharCode(...b.slice(i, i + n))
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { tipo: 'imagem', mime: 'image/jpeg', ext: 'jpg' }
  if (b[0] === 0x89 && ascii(1, 3) === 'PNG') return { tipo: 'imagem', mime: 'image/png', ext: 'png' }
  if (ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP') return { tipo: 'imagem', mime: 'image/webp', ext: 'webp' }
  if (ascii(0, 5) === '%PDF-') return { tipo: 'pdf', mime: 'application/pdf', ext: 'pdf' }
  if (ascii(4, 4) === 'ftyp') {
    const marca = ascii(8, 4)
    return marca.startsWith('qt') ? { tipo: 'video', mime: 'video/quicktime', ext: 'mov' } : { tipo: 'video', mime: 'video/mp4', ext: 'mp4' }
  }
  return null
}
