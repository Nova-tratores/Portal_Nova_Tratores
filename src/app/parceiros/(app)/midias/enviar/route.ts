// Parceiro sobe uma mídia da empresa dele (foto, vídeo ou PDF, até 25 MB).
import { NextResponse } from 'next/server'
import { exigirSessao } from '@/lib/parceiros-app/auth/sessao'
import { auditar, dentroDoLimite } from '@/lib/parceiros-app/auditoria'
import { ErroMidia, MAX_BYTES, subirMidia } from '@/lib/parceiros-app/midias'

export async function POST(req: Request) {
  const s = await exigirSessao()
  try {
    if (!(await dentroDoLimite(`midia:${s.usuarioId}`, 40, 3600))) throw new ErroMidia('Muitos envios seguidos. Espere um pouco.')
    const tamanho = Number(req.headers.get('content-length') ?? 0)
    if (tamanho > MAX_BYTES + 100_000) throw new ErroMidia('Arquivo maior que 25 MB.')
    const form = await req.formData()
    const arquivo = form.get('arquivo')
    if (!(arquivo instanceof File)) throw new ErroMidia('Escolha um arquivo.')
    const titulo = String(form.get('titulo') ?? '') || arquivo.name.replace(/\.[^.]+$/, '')
    await subirMidia(s, titulo, new Uint8Array(await arquivo.arrayBuffer()))
    await auditar('midia_enviada', { usuarioId: s.usuarioId, empresaId: s.empresa.id, meta: { titulo, bytes: arquivo.size } })
    return NextResponse.json({ ok: true })
  } catch (e) {
    if (e instanceof ErroMidia) return NextResponse.json({ ok: false, erro: e.message }, { status: 400 })
    console.error('[parceiros] enviar mídia', e)
    return NextResponse.json({ ok: false, erro: 'Não deu para enviar agora.' }, { status: 500 })
  }
}
