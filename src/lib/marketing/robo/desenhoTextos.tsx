// Textos do desenho animado (02/12/2026). Cada bloco vira um PNG transparente 1080×1920 que o ffmpeg faz entrar
// no segundo `em`. Visual de desenho: cartões arredondados com borda grossa escura. Ver desenho.ts.
import fs from 'node:fs'
import path from 'node:path'
import { ImageResponse } from 'next/og'
import type { RoteiroDesenho } from './desenho'

const pasta = path.join(process.cwd(), 'src/lib/marketing/robo')
const ler = (f: string) => fs.readFileSync(path.join(pasta, 'fontes', f))
const png = (arq: string) => `data:image/png;base64,${fs.readFileSync(path.join(process.cwd(), 'public', arq)).toString('base64')}`
const TINTA = '#1d1d1f', VERMELHO = '#d7262c'

async function camada(el: React.ReactElement): Promise<Buffer> {
  const r = new ImageResponse(
    <div style={{ width: 1080, height: 1920, display: 'flex', position: 'relative' }}>{el}</div>,
    {
      width: 1080, height: 1920,
      fonts: [
        { name: 'Quantum Rise', data: ler('quantum-rise-bold.ttf'), weight: 700, style: 'normal' },
        { name: 'Georama', data: ler('georama-semiexpanded-semibold.ttf'), weight: 600, style: 'normal' },
        { name: 'Georama', data: ler('georama-semiexpanded-bold.ttf'), weight: 700, style: 'normal' },
      ],
    },
  )
  return Buffer.from(await r.arrayBuffer())
}

const cartao: React.CSSProperties = { display: 'flex', alignItems: 'center', background: '#ffffff', border: `6px solid ${TINTA}`, borderRadius: 30, boxShadow: `0 10px 0 ${TINTA}` }

export async function textosDoDesenho(r: RoteiroDesenho): Promise<{ png: Buffer; em: number }[]> {
  const zap = r.whatsapp || '(14) 3351-6049'
  const titulo = r.titulo.toUpperCase()
  const tamTit = Math.min(112, Math.floor(900 / (Math.max(...titulo.split(' ').reduce<string[]>((ls, w) => {
    const u = ls[ls.length - 1]; if (u && (u + ' ' + w).length <= 12) ls[ls.length - 1] = u + ' ' + w; else ls.push(w); return ls
  }, []).map((l) => l.length)) * 1.2)))
  const chamadas = r.chamadas.slice(0, 3)
  const out: { png: Buffer; em: number }[] = []

  // logo Nova | Concessionária autorizada Mahindra
  out.push({ em: 0.2, png: await camada(
    <div style={{ ...cartao, position: 'absolute', left: 60, top: 70, padding: '18px 30px', borderRadius: 999 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={png('Logo_Nova.png')} height={50} style={{ height: 50 }} alt="" />
      <div style={{ display: 'flex', width: 3, height: 44, background: TINTA, margin: '0 22px', opacity: .35 }} />
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <span style={{ fontFamily: 'Georama', fontWeight: 600, fontSize: 17, color: TINTA }}>Concessionária autorizada</span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={png('marcas/mahindra-vermelho.png')} width={176} height={22} style={{ width: 176, height: 22, marginTop: 6 }} alt="" />
      </div>
    </div>,
  ) })

  // título (quando o trator para)
  out.push({ em: 3.3, png: await camada(
    <div style={{ ...cartao, position: 'absolute', left: 60, right: 60, top: 230, padding: '34px 40px', background: VERMELHO, flexDirection: 'column', alignItems: 'flex-start' }}>
      <span style={{ fontFamily: 'Quantum Rise', fontSize: tamTit, lineHeight: 1.05, color: '#ffffff' }}>{titulo}</span>
    </div>,
  ) })

  // qualidades, uma por vez
  for (const [i, c] of chamadas.entries()) {
    out.push({ em: 4.4 + i * 0.9, png: await camada(
      <div style={{ ...cartao, position: 'absolute', left: 60, right: 60, top: 1455 + i * 104, padding: '14px 26px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 52, height: 52, borderRadius: 999, background: VERMELHO, marginRight: 20, flex: 'none' }}>
          <svg width="30" height="30" viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="#ffffff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </div>
        <span style={{ fontFamily: 'Georama', fontWeight: 700, fontSize: c.length > 30 ? 34 : 40, color: TINTA }}>{c}</span>
      </div>,
    ) })
  }

  // WhatsApp no fim
  out.push({ em: 4.4 + chamadas.length * 0.9 + 0.5, png: await camada(
    <div style={{ ...cartao, position: 'absolute', left: 60, right: 60, bottom: 36, padding: '16px 28px', background: '#25a244', justifyContent: 'space-between' }}>
      <span style={{ fontFamily: 'Georama', fontWeight: 700, fontSize: 30, color: '#ffffff' }}>Fale com a gente</span>
      <span style={{ fontFamily: 'Quantum Rise', fontSize: 44, color: '#ffffff' }}>{zap}</span>
    </div>,
  ) })
  return out
}
