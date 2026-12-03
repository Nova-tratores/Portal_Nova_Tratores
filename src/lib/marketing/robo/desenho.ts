// =============================================================================
// Desenho animado do Mahindra (02/12/2026, José: "eu me refiro a animação estilo desenho do mahindra" · "vamos usar
// você"). Sem IA de vídeo: o trator e o cenário são desenhados em SVG (código), quadro a quadro, e viram MP4.
//   Cena: céu, sol, nuvens andando, morros, lavoura. O trator Mahindra vermelho entra andando (rodas girando, balanço,
//   fumaça no escapamento, poeira), para no meio e as chamadas aparecem; no fim, logo + WhatsApp.
//   Textos: desenhados com as fontes da marca (ImageResponse) em camadas transparentes; o ffmpeg faz elas entrarem.
// Vídeo em pé 1080×1920, ~10 s, sem som → Reels.
// =============================================================================
import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import fsSync from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import { textosDoDesenho } from './desenhoTextos'
import { ffmpeg } from './video'

const W = 1080, H = 1920, FPS = 30
const DURACAO = 10.5
const CHAO = 1430          // linha do chão (onde a roda encosta)
const VERMELHO = '#d7262c', VERMELHO_ESC = '#a3161b'

export type RoteiroDesenho = {
  titulo: string            // ex.: "Força que puxa"
  chamadas: string[]        // 2 a 3 qualidades curtas (ex.: "Torque de sobra no pesado")
  whatsapp?: string
}

const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3)
const logoMahindra = () => `data:image/png;base64,${fsSync.readFileSync(path.join(process.cwd(), 'public/marcas/mahindra-branco.png')).toString('base64')}`

/** Roda: pneu com garras + aro com parafusos, girando `ang` graus. */
function roda(cx: number, cy: number, r: number, ang: number): string {
  const garras = Array.from({ length: Math.round(r / 7) }, (_, i) => {
    const a = (360 / Math.round(r / 7)) * i
    return `<rect x="${-r * 0.09}" y="${-r - r * 0.06}" width="${r * 0.18}" height="${r * 0.16}" rx="${r * 0.03}" fill="#1c1c1c" transform="rotate(${a})"/>`
  }).join('')
  const parafusos = Array.from({ length: 6 }, (_, i) => `<circle cx="0" cy="${-r * 0.3}" r="${r * 0.045}" fill="#8a8a8a" transform="rotate(${i * 60})"/>`).join('')
  const raios = Array.from({ length: 6 }, (_, i) => `<rect x="${-r * 0.035}" y="${-r * 0.5}" width="${r * 0.07}" height="${r * 0.22}" fill="#bdbdbd" transform="rotate(${i * 60 + 30})"/>`).join('')
  return `<g transform="translate(${cx} ${cy}) rotate(${ang})">
    <circle r="${r}" fill="#2a2a2a"/>${garras}
    <circle r="${r * 0.78}" fill="#333"/>
    <circle r="${r * 0.56}" fill="#e6e6e6" stroke="#9e9e9e" stroke-width="${r * 0.04}"/>${raios}
    <circle r="${r * 0.22}" fill="#cfcfcf" stroke="#8a8a8a" stroke-width="${r * 0.03}"/>${parafusos}
    <circle r="${r * 0.08}" fill="#6d6d6d"/>
  </g>`
}

/** Trator Mahindra virado para a direita. (x, y) = ponto do chão embaixo da roda traseira. */
function trator(x: number, y: number, angRoda: number, balanco: number, logo: string): string {
  const rT = 165, rD = 92
  const by = y + balanco
  return `<g>
    <ellipse cx="${x + 170}" cy="${y + 8}" rx="330" ry="22" fill="rgba(60,35,15,.28)"/>
    <g transform="translate(${x} ${by})">
      <!-- chassi -->
      <rect x="20" y="-215" width="400" height="70" rx="14" fill="#3a3a3a"/>
      <!-- capô -->
      <path d="M 40 -350 L 400 -350 Q 452 -350 458 -300 L 462 -205 Q 462 -190 446 -190 L 40 -190 Z" fill="${VERMELHO}"/>
      <path d="M 40 -350 L 400 -350 Q 452 -350 458 -300 L 459 -290 L 40 -290 Z" fill="#e9474c"/>
      <rect x="440" y="-300" width="22" height="100" rx="6" fill="#262626"/>
      ${Array.from({ length: 5 }, (_, i) => `<rect x="444" y="${-292 + i * 18}" width="14" height="8" rx="2" fill="#555"/>`).join('')}
      <ellipse cx="452" cy="-318" rx="12" ry="14" fill="#ffe27a" stroke="#c9a227" stroke-width="3"/>
      <!-- faixa e logo no capô -->
      <rect x="215" y="-262" width="225" height="10" rx="5" fill="${VERMELHO_ESC}"/>
      <image href="${logo}" x="228" y="-244" width="200" height="25"/>
      <!-- escapamento -->
      <rect x="330" y="-470" width="20" height="125" rx="6" fill="#2b2b2b"/>
      <rect x="324" y="-480" width="32" height="16" rx="5" fill="#1f1f1f"/>
      <!-- tanque e banco -->
      <rect x="-60" y="-330" width="110" height="120" rx="16" fill="${VERMELHO}"/>
      <path d="M -95 -360 L -20 -360 Q 0 -360 0 -340 L 0 -320 L -95 -320 Z" fill="#222"/>
      <!-- volante -->
      <line x1="40" y1="-345" x2="5" y2="-430" stroke="#222" stroke-width="12" stroke-linecap="round"/>
      <ellipse cx="0" cy="-436" rx="42" ry="10" fill="none" stroke="#222" stroke-width="10" transform="rotate(-18 0 -436)"/>
      <!-- tratorista -->
      <rect x="-80" y="-470" width="62" height="115" rx="26" fill="#2f6db5"/>
      <circle cx="-48" cy="-505" r="30" fill="#f1c27d"/>
      <ellipse cx="-48" cy="-528" rx="58" ry="12" fill="#e8c35a"/>
      <path d="M -78 -530 Q -48 -585 -18 -530 Z" fill="#e8c35a"/>
      <rect x="-76" y="-540" width="56" height="9" fill="#8b5a2b"/>
      <line x1="-30" y1="-440" x2="0" y2="-430" stroke="#2f6db5" stroke-width="18" stroke-linecap="round"/>
      <!-- arco de proteção (ROPS) e capota -->
      <rect x="-150" y="-650" width="18" height="330" rx="8" fill="#2b2b2b"/>
      <rect x="20" y="-650" width="18" height="300" rx="8" fill="#2b2b2b"/>
      <rect x="-185" y="-680" width="250" height="34" rx="12" fill="#1f1f1f"/>
      <!-- paralama traseiro -->
      <path d="M ${-rT - 30} -150 A ${rT + 32} ${rT + 32} 0 0 1 ${rT + 30} -150 L ${rT + 30} -128 L ${rT - 2} -128 A ${rT} ${rT} 0 0 0 ${-rT + 2} -128 L ${-rT - 30} -128 Z" fill="${VERMELHO}" transform="translate(0 -${rT - 130})"/>
      ${roda(0, -rT, rT, angRoda)}
      ${roda(370, -rD, rD, angRoda * (rT / rD))}
      <!-- paralama dianteiro -->
      <path d="M ${370 - rD - 14} ${-rD - 10} A ${rD + 18} ${rD + 18} 0 0 1 ${370 + rD + 14} ${-rD - 10}" fill="none" stroke="${VERMELHO}" stroke-width="16" stroke-linecap="round"/>
    </g>
  </g>`
}

function nuvem(x: number, y: number, s: number): string {
  return `<g transform="translate(${x} ${y}) scale(${s})" fill="#ffffff">
    <ellipse cx="0" cy="0" rx="90" ry="48"/><ellipse cx="70" cy="-30" rx="70" ry="55"/><ellipse cx="140" cy="0" rx="85" ry="45"/><ellipse cx="60" cy="18" rx="120" ry="38"/>
  </g>`
}

/** Um quadro inteiro (SVG) no segundo `t`. */
function quadro(t: number, logo: string): string {
  // trator: entra da esquerda (0 → 3,2 s) e para; depois só respira (motor ligado)
  const chegada = ease(t / 3.2)
  const xT = -700 + chegada * (W / 2 - 170 + 700)
  const andando = t < 3.2
  const dist = chegada * (W / 2 - 170 + 700)
  const angRoda = (dist / 165) * (180 / Math.PI)
  const balanco = andando ? Math.sin(t * 22) * 4 : Math.sin(t * 30) * 1.6   // pula na terra; parado, vibra
  // lavoura anda um pouco junto (câmera acompanhando)
  const scroll = chegada * 260
  const fileiras = Array.from({ length: 9 }, (_, i) => {
    const yy = CHAO + 40 + i * 52 + i * i * 3
    const passo = 90 + i * 12
    const off = -((scroll * (1 + i * 0.25)) % passo)
    return Array.from({ length: Math.ceil(W / passo) + 2 }, (_, k) => {
      const xx = off + k * passo
      return `<path d="M ${xx} ${yy} q ${12 + i} ${-22 - i * 2} ${24 + i * 2} 0" fill="#5fa83a"/><path d="M ${xx + 10} ${yy} q ${8 + i} ${-30 - i * 2} ${18 + i * 2} -4" fill="#7cc24f"/>`
    }).join('')
  }).join('')
  const nuvens = [
    nuvem(((120 + t * 22) % (W + 400)) - 200, 360, 1.1),
    nuvem(((640 + t * 14) % (W + 400)) - 200, 560, 0.8),
    nuvem(((980 + t * 30) % (W + 400)) - 200, 230, 0.65),
  ].join('')
  // fumaça: uma bolinha a cada 0,22 s saindo do escapamento, sobe, cresce e some
  const fumaca: string[] = []
  const escX = xT + 340, escY = CHAO - 485 + balanco
  for (let k = 0; k < 14; k++) {
    const nasc = Math.floor(t / 0.22) * 0.22 - k * 0.22
    const idade = t - nasc
    if (nasc < 0 || idade > 2.4) continue
    const p = idade / 2.4
    const deriva = andando ? -idade * 160 : -idade * 40
    fumaca.push(`<circle cx="${escX + deriva + Math.sin(nasc * 9) * 14}" cy="${escY - idade * 190}" r="${14 + p * 46}" fill="rgba(90,90,95,${(0.55 * (1 - p)).toFixed(3)})"/>`)
  }
  // poeira atrás da roda enquanto anda
  const poeira: string[] = []
  if (t < 3.6) for (let k = 0; k < 10; k++) {
    const nasc = Math.floor(t / 0.12) * 0.12 - k * 0.12
    const idade = t - nasc
    if (nasc < 0 || nasc > 3.2 || idade > 1.1) continue
    const p = idade / 1.1
    const xN = -700 + ease(nasc / 3.2) * (W / 2 - 170 + 700) - 150
    poeira.push(`<circle cx="${xN - idade * 90}" cy="${CHAO - 20 - idade * 70}" r="${18 + p * 50}" fill="rgba(196,150,100,${(0.5 * (1 - p)).toFixed(3)})"/>`)
  }
  const sol = 1 + Math.sin(t * 1.5) * 0.03
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <defs>
      <linearGradient id="ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5bb8f0"/><stop offset=".65" stop-color="#bfe6fb"/><stop offset="1" stop-color="#fff1cf"/></linearGradient>
      <linearGradient id="terra" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9773f"/><stop offset="1" stop-color="#8a5226"/></linearGradient>
      <radialGradient id="brilho"><stop offset="0" stop-color="#fff6c4" stop-opacity=".9"/><stop offset="1" stop-color="#fff6c4" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="${W}" height="${CHAO + 20}" fill="url(#ceu)"/>
    <circle cx="840" cy="${470}" r="${210 * sol}" fill="url(#brilho)"/>
    <circle cx="840" cy="470" r="92" fill="#ffd34d"/>
    ${nuvens}
    <path d="M 0 1120 Q 220 960 470 1080 T 1080 1040 L 1080 ${CHAO} L 0 ${CHAO} Z" fill="#9fd27a"/>
    <path d="M ${-scroll * 0.3} 1230 Q ${260 - scroll * 0.3} 1110 ${560 - scroll * 0.3} 1210 T ${1300 - scroll * 0.3} 1190 L 1400 ${CHAO} L ${-scroll * 0.3 - 200} ${CHAO} Z" fill="#6db446"/>
    ${[160, 330, 980].map((x0, i) => { const xx = x0 - scroll * 0.45; return `<g transform="translate(${xx} ${1250 + i * 18})"><rect x="-10" y="-20" width="20" height="90" fill="#7a4b26"/><circle cx="0" cy="-60" r="${62 - i * 8}" fill="#3f8f35"/><circle cx="-34" cy="-30" r="${42 - i * 6}" fill="#4ea33f"/><circle cx="36" cy="-34" r="${44 - i * 6}" fill="#4ea33f"/></g>` }).join('')}
    <rect y="${CHAO}" width="${W}" height="${H - CHAO}" fill="url(#terra)"/>
    ${fileiras}
    ${poeira.join('')}
    ${trator(xT, CHAO, angRoda, balanco, logo)}
    ${fumaca.join('')}
  </svg>`
}

function rodar(args: string[], limiteMs = 240_000) {
  return new Promise<void>((ok, falha) => {
    const p = spawn(ffmpeg(), args, { stdio: ['ignore', 'ignore', 'pipe'] })
    let erro = ''
    p.stderr.on('data', (d) => { erro += String(d) })
    const limite = setTimeout(() => { p.kill('SIGKILL'); falha(new Error('o desenho passou do tempo')) }, limiteMs)
    p.on('error', (e) => { clearTimeout(limite); falha(e) })
    p.on('close', (cod) => { clearTimeout(limite); if (cod === 0) ok(); else falha(new Error(`ffmpeg: ${erro.slice(-400) || `saiu com ${cod}`}`)) })
  })
}

/** Desenha um quadro solto (PNG) — para conferir o traço. */
export async function quadroDoDesenho(t: number): Promise<Buffer> {
  return sharp(Buffer.from(quadro(t, logoMahindra()))).png().toBuffer()
}

/** Roteiro → MP4 do desenho animado (1080×1920). */
export async function desenhoAnimado(r: RoteiroDesenho): Promise<Buffer> {
  const logo = logoMahindra()
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'nova-desenho-'))
  try {
    const n = Math.round(DURACAO * FPS)
    for (let i = 0; i < n; i += 6) {
      await Promise.all(Array.from({ length: Math.min(6, n - i) }, async (_, k) => {
        const q = i + k
        await sharp(Buffer.from(quadro(q / FPS, logo))).png({ compressionLevel: 1 }).toFile(path.join(dir, `q${String(q).padStart(4, '0')}.png`))
      }))
    }
    // textos em camadas transparentes; cada um entra num segundo (fade + sobe 50 px)
    const camadas = await textosDoDesenho(r)
    const entradas: { arq: string; em: number }[] = []
    for (const [i, c] of camadas.entries()) {
      const arq = path.join(dir, `t${i}.png`)
      await fs.writeFile(arq, c.png)
      entradas.push({ arq, em: c.em })
    }
    const args = ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, 'q%04d.png')]
    for (const e of entradas) args.push('-loop', '1', '-framerate', String(FPS), '-t', String(DURACAO), '-i', e.arq)
    const filtros: string[] = []
    let atual = '[0:v]'
    entradas.forEach((e, i) => {
      filtros.push(`[${i + 1}:v]format=rgba,fade=t=in:st=${e.em}:d=0.45:alpha=1[f${i}]`)
      const saida = i === entradas.length - 1 ? '[v]' : `[o${i}]`
      filtros.push(`${atual}[f${i}]overlay=x=0:y='if(lt(t,${e.em}),50,50*max(0,1-(t-${e.em})/0.45))':eval=frame:shortest=1${saida}`)
      atual = saida
    })
    if (!entradas.length) filtros.push('[0:v]null[v]')
    const saida = path.join(dir, 'desenho.mp4')
    await rodar([...args, '-filter_complex', filtros.join(';'), '-map', '[v]', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', saida])
    return await fs.readFile(saida)
  } finally {
    await fs.rm(dir, { recursive: true, force: true }).catch(() => {})
  }
}
