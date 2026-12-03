// =============================================================================
// Animação 2D do post (02/12/2026, José: "quer fazer umas animações 2D do Mahindra" · "já faz a animação no feed pra
// eu ver. E deixa isso automático também").
// A mesma arte do post, montada peça por peça: a cena aproxima, o logo desce, o título entra deslizando linha a linha,
// a frase e o WhatsApp sobem (arte.tsx, campo `anim`). Os 2,4 s de entrada são desenhados quadro a quadro; depois a
// arte pronta fica na tela com uma aproximação lenta. Sai um MP4 em pé 1080×1920 de ~9 s, sem som → vai como Reels
// (aparece no feed e na aba Reels; o Instagram entrega mais vídeo do que foto).
// =============================================================================
import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin'
import { arteDoPost } from './arte'
import type { Camadas } from './paletas'
import { ffmpeg } from './video'

const FPS = 30
const ENTRADA = 2.4      // segundos de animação (desenhados quadro a quadro)
const PARADA = 6.6       // segundos com a arte pronta (aproximação lenta)

function rodar(args: string[], limiteMs = 180_000) {
  return new Promise<void>((ok, falha) => {
    const p = spawn(ffmpeg(), args, { stdio: ['ignore', 'ignore', 'pipe'] })
    let erro = ''
    p.stderr.on('data', (d) => { erro += String(d) })
    const limite = setTimeout(() => { p.kill('SIGKILL'); falha(new Error('a animação passou do tempo')) }, limiteMs)
    p.on('error', (e) => { clearTimeout(limite); falha(e) })
    p.on('close', (cod) => { clearTimeout(limite); if (cod === 0) ok(); else falha(new Error(`ffmpeg: ${erro.slice(-300) || `saiu com ${cod}`}`)) })
  })
}

/** Camadas do post → MP4 animado (1080×1920). */
export async function animacaoDaArte(c: Camadas): Promise<Buffer> {
  const r = await fetch(c.cena, { signal: AbortSignal.timeout(30_000) })
  if (!r.ok) throw new Error(`não consegui baixar a cena (HTTP ${r.status})`)
  // cena menor e em JPG: cada quadro redesenha a arte inteira, então a foto leve deixa tudo bem mais rápido
  const cena = await sharp(Buffer.from(await r.arrayBuffer())).resize(1300, 2300, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 88 }).toBuffer()
  const base = {
    layout: 'cena' as const, foto: `data:image/jpeg;base64,${cena.toString('base64')}`, altura: 1920 as const,
    data: c.data || undefined, titulo: c.titulo, frase: c.frase, destaque: c.destaque || undefined,
    paleta: c.paleta, posicao: c.posicao, estilo: c.estilo || 'cena',
  }
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'nova-anim-'))
  try {
    const n = Math.round(ENTRADA * FPS)
    // quadros da entrada, 4 de cada vez
    for (let i = 0; i <= n; i += 4) {
      await Promise.all(Array.from({ length: Math.min(4, n + 1 - i) }, async (_, k) => {
        const q = i + k
        const png = await arteDoPost({ ...base, anim: q / FPS })
        await fs.writeFile(path.join(dir, `q${String(q).padStart(4, '0')}.png`), png)
      }))
    }
    const final = path.join(dir, 'final.png')
    await fs.writeFile(final, await arteDoPost({ ...base }))   // arte parada, igual à imagem do post
    const saida = path.join(dir, 'anim.mp4')
    const quadrosParada = Math.round(PARADA * FPS)
    await rodar([
      '-y', '-loglevel', 'error',
      '-framerate', String(FPS), '-i', path.join(dir, 'q%04d.png'),
      '-i', final,   // 1 imagem só: o zoompan abaixo gera os quadros da parada (com -loop ficava infinito)
      '-filter_complex', [
        `[0:v]scale=1080:1920,setsar=1,format=yuv420p[a]`,
        // parada: aproxima de 100% a 104% bem devagar (aumenta antes para não tremer)
        `[1:v]scale=1620:2880,zoompan=z='1+0.04*on/${quadrosParada}':d=${quadrosParada}:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=1080x1920:fps=${FPS},setsar=1,format=yuv420p[b]`,
        `[a][b]concat=n=2:v=1:a=0[v]`,
      ].join(';'),
      '-map', '[v]', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', saida,
    ])
    return await fs.readFile(saida)
  } finally {
    await fs.rm(dir, { recursive: true, force: true }).catch(() => {})
  }
}

/** Faz a animação de um post do calendário e troca ele para Reels (vídeo no feed). Devolve a URL do vídeo. */
export async function animarPost(postId: string): Promise<string> {
  const { data: p, error } = await sb.from('site_posts').select('id, arte, midia, notas').eq('id', postId).maybeSingle()
  if (error) throw new Error(error.message)
  const arte = (p as { arte?: Camadas | null } | null)?.arte
  if (!p || !arte?.cena) throw new Error('Este post não tem a arte em camadas (só os posts feitos pelo robô ou pelo editor de arte).')
  const mp4 = await animacaoDaArte(arte)
  const caminho = `posts/robo/animacoes/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.mp4`
  const up = await sb.storage.from('site-produtos').upload(caminho, mp4, { contentType: 'video/mp4', cacheControl: '31536000', upsert: false })
  if (up.error) throw new Error(`guardar a animação: ${up.error.message}`)
  const url = sb.storage.from('site-produtos').getPublicUrl(caminho).data.publicUrl
  const midia = { ...((p as { midia?: Record<string, string> }).midia || {}), video: url }
  const { error: e2 } = await sb.from('site_posts').update({ midia, formato: 'reels', atualizado_em: new Date().toISOString() }).eq('id', postId)
  if (e2) throw new Error(e2.message)
  return url
}
