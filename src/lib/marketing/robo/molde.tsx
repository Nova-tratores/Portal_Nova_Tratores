// =============================================================================
// Moldes novos (07/12/2026). José: "os posts estão horríveis / repetitivos"; referência autorizada: @mahindrabr e
// @consorciomahindra. Regras tiradas de lá: FOTO NA ARTE INTEIRA (sem bloco de cor), texto em cima da foto no espaço
// vazio, 3 a 8 palavras misturando FINO + NEGRITO, logo pequeno, sem telefone (só no story), ficha em ícones na oferta.
// Um molde por tipo de post (quadro "Ritmo da semana"):
//   dica (sexta) · oferta (quarta) · story (estoque) · capa + lamina (carrossel de segunda) · evento (datas/equipe)
// Mesmo motor da arte antiga (ImageResponse do Next, sem navegador) e as mesmas fontes de ./fontes.
// =============================================================================
import fs from 'node:fs'
import path from 'node:path'
import { ImageResponse } from 'next/og'

export type Molde = 'dica' | 'oferta' | 'story' | 'capa' | 'lamina' | 'evento'

export type DadosMolde = {
  molde: Molde
  foto?: string                 // data: URI ou URL (todas menos 'lamina')
  fundo?: string                // foto 'inteira' (recorte/catálogo): o que vai atrás (cópia desfocada, data: URI)
  focoX?: number                // 0..100: onde fica o assunto na foto (corte do story); padrão 50
  fundoStory?: 'grafite' | 'vermelho' | 'claro'   // story com foto deitada: fundo de marca (o robô alterna)
  proporcao?: number            // largura/altura da foto; com `fundo`, a foto entra inteira na largura toda
  fino?: string                 // parte fina do título ("Quem procura")
  forte?: string                // parte em negrito ("RENTABILIDADE")
  chapeu?: string               // linha pequena acima do título ("DICA DA OFICINA", "MANUAL EM 1 MINUTO")
  selo?: string                 // oferta/story: "PRONTA ENTREGA", "TAXA ZERO"...
  ficha?: { valor: string; rotulo: string }[]   // oferta: até 3 números da ficha técnica
  numero?: number               // lamina: número grande
  texto?: string                // lamina: a dica em uma ou duas frases
  fonte?: string                // lamina: "Manual do Operador Linha 6000"
  pagina?: { atual: number; total: number }     // lamina/capa: bolinhas
  tag?: string                  // evento: "DIA DE CAMPO · 12/12"
  whatsapp?: string
  altura?: 1350 | 1920          // padrão: story = 1920, o resto = 1350 (o post tem as duas peças)
}

const pasta = path.join(process.cwd(), 'src/lib/marketing/robo')
const ler = (f: string) => fs.readFileSync(path.join(pasta, 'fontes', f))
const png = (arq: string) => `data:image/png;base64,${fs.readFileSync(path.join(process.cwd(), 'public', arq)).toString('base64')}`

const VERMELHO = '#E11937'
const ESCURO = '#16181B'
const CLARO = '#F5F3EF'

/** Logo pequeno: Nova | mahindra (a Mahindra exige o logo oficial, public/marcas). */
function Marca({ branco = true, escala = 1 }: { branco?: boolean; escala?: number }) {
  const cor = branco ? '#ffffff' : ESCURO
  return (
    <div style={{ display: 'flex', alignItems: 'center' }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={png(branco ? 'Logo_Nova_Branca.png' : 'Logo_Nova.png')} height={40 * escala} style={{ height: 40 * escala }} alt="" />
      <div style={{ display: 'flex', width: 2, height: 32 * escala, background: cor, opacity: 0.5, margin: `0 ${18 * escala}px` }} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={png(branco ? 'marcas/mahindra-branco.png' : 'marcas/mahindra-vermelho.png')} width={136 * escala} height={17 * escala} style={{ width: 136 * escala, height: 17 * escala }} alt="" />
    </div>
  )
}

/** Título fino + negrito (a assinatura da Mahindra). Tamanho cai com o comprimento. */
function Titulo({ fino, forte, cor = '#ffffff', base = 1, alinhar = 'flex-start' }: { fino?: string; forte?: string; cor?: string; base?: number; alinhar?: 'flex-start' | 'center' }) {
  const n = Math.max((fino || '').length, (forte || '').length * 1.25)
  const tam = Math.round(Math.min(92, Math.max(52, 1500 / Math.max(n, 10))) * base)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: alinhar, textAlign: alinhar === 'center' ? 'center' : 'left', color: cor }}>
      {fino && <span style={{ fontFamily: 'Georama', fontWeight: 400, fontSize: Math.round(tam * 0.78), lineHeight: 1.08 }}>{fino}</span>}
      {forte && <span style={{ fontFamily: 'Georama', fontWeight: 700, fontSize: tam, lineHeight: 1.02, marginTop: fino ? 4 : 0 }}>{forte}</span>}
    </div>
  )
}

const Chapeu = ({ t, cor = '#ffffff' }: { t?: string; cor?: string }) => t ? (
  <div style={{ display: 'flex', alignItems: 'center', marginBottom: 18 }}>
    <div style={{ display: 'flex', width: 34, height: 4, background: VERMELHO, marginRight: 14 }} />
    <span style={{ fontFamily: 'Georama', fontWeight: 600, fontSize: 24, letterSpacing: 3, color: cor }}>{t.toUpperCase()}</span>
  </div>
) : null

const Selo = ({ t, grande = false }: { t?: string; grande?: boolean }) => t ? (
  <div style={{ display: 'flex', alignSelf: 'flex-start', background: VERMELHO, color: '#fff', borderRadius: 999, padding: grande ? '14px 30px' : '10px 24px', fontFamily: 'Georama', fontWeight: 700, fontSize: grande ? 32 : 24, letterSpacing: 2 }}>{t.toUpperCase()}</div>
) : null

function Bolinhas({ p, escuro }: { p?: { atual: number; total: number }; escuro?: boolean }) {
  if (!p) return null
  return (
    <div style={{ display: 'flex' }}>
      {Array.from({ length: p.total }, (_, i) => <div key={i} style={{ display: 'flex', width: i + 1 === p.atual ? 34 : 12, height: 12, borderRadius: 99, marginLeft: 8, background: i + 1 === p.atual ? VERMELHO : escuro ? 'rgba(22,24,27,.25)' : 'rgba(255,255,255,.55)' }} />)}
    </div>
  )
}

/** A foto ocupando tudo. Com `fundo`: foto inteira (contain) sobre a cópia desfocada dela. */
function Foto({ d, w, h }: { d: DadosMolde; w: number; h: number }) {
  if (!d.foto) return null
  if (d.fundo) return (
    <div style={{ display: 'flex', position: 'absolute', left: 0, top: 0, width: w, height: h, alignItems: 'center', justifyContent: 'center' }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={d.fundo} alt="" style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, objectFit: 'cover' }} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={d.foto} alt="" style={d.proporcao
        ? { position: 'absolute', left: 0, top: Math.round(h * 0.36 - w / d.proporcao / 2), width: w, height: Math.round(w / d.proporcao), objectFit: 'cover', boxShadow: '0 30px 80px rgba(0,0,0,.5)' }
        : { width: w * 0.92, height: h * 0.6, objectFit: 'contain' }} />
    </div>
  )
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={d.foto} alt="" width={w} height={h} style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, objectFit: 'cover', objectPosition: `${d.focoX ?? 50}% 50%` }} />
}

const sombra = (de: 'top' | 'bottom', alt: number, forca = 0.75) => (
  <div style={{ display: 'flex', position: 'absolute', left: 0, [de]: 0, width: 1080, height: alt, background: `linear-gradient(${de === 'top' ? '180deg' : '0deg'}, rgba(10,10,12,${forca}) 0%, rgba(10,10,12,${forca * 0.55}) 50%, rgba(10,10,12,0) 100%)` } as React.CSSProperties} />
)

export async function arteMolde(d: DadosMolde): Promise<Buffer> {
  const H = d.altura || (d.molde === 'story' ? 1920 : 1350)
  const P = 64
  let corpo: React.ReactElement

  if (d.molde === 'dica' || d.molde === 'capa') {
    // foto cheia, sombra suave embaixo, chapéu + título fino/negrito no pé, logo pequeno
    corpo = (
      <div style={{ width: 1080, height: H, display: 'flex', position: 'relative', background: ESCURO }}>
        <Foto d={d} w={1080} h={H} />
        {sombra('bottom', Math.round(H * 0.55), 0.82)}
        <div style={{ display: 'flex', flexDirection: 'column', position: 'relative', width: 1080, height: H, padding: `${P}px ${P}px 56px`, justifyContent: 'flex-end' }}>
          <Chapeu t={d.chapeu} />
          <Titulo fino={d.fino} forte={d.forte} />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 44 }}>
            <Marca />
            {d.molde === 'capa'
              ? <div style={{ display: 'flex', alignItems: 'center', fontFamily: 'Georama', fontWeight: 600, fontSize: 26, color: '#fff' }}>Arraste<span style={{ marginLeft: 12, fontSize: 34 }}>→</span></div>
              : <Bolinhas p={d.pagina} />}
          </div>
        </div>
      </div>
    )
  } else if (d.molde === 'oferta') {
    // foto cheia; título no céu (sombra leve em cima); selo; faixa com 3 números da ficha embaixo
    corpo = (
      <div style={{ width: 1080, height: H, display: 'flex', position: 'relative', background: ESCURO }}>
        <Foto d={d} w={1080} h={H} />
        {sombra('top', 520, 0.6)}
        {sombra('bottom', 420, 0.8)}
        <div style={{ display: 'flex', flexDirection: 'column', position: 'relative', width: 1080, height: H, padding: `${P}px ${P}px 52px` }}>
          <Chapeu t={d.chapeu} />
          <Titulo fino={d.fino} forte={d.forte} />
          <div style={{ display: 'flex', marginTop: 26 }}><Selo t={d.selo} /></div>
          <div style={{ display: 'flex', flex: 1 }} />
          {d.ficha?.length ? (
            <div style={{ display: 'flex', borderRadius: 22, background: 'rgba(14,15,18,.62)', border: '1px solid rgba(255,255,255,.18)', padding: '24px 8px', marginBottom: 34 }}>
              {d.ficha.slice(0, 3).map((x, i) => (
                <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1, borderLeft: i ? '1px solid rgba(255,255,255,.22)' : 'none' }}>
                  <span style={{ fontFamily: 'Quantum Rise', fontSize: 40, color: '#fff' }}>{x.valor}</span>
                  <span style={{ fontFamily: 'Georama', fontWeight: 600, fontSize: 19, letterSpacing: 2, color: 'rgba(255,255,255,.78)', marginTop: 6 }}>{x.rotulo.toUpperCase()}</span>
                </div>
              ))}
            </div>
          ) : null}
          <Marca />
        </div>
      </div>
    )
  } else if (d.molde === 'story') {
    // em pé: foto na tela toda, logo em cima, selo + título grande no meio-baixo, WhatsApp no pé (só aqui)
    const zap = d.whatsapp || '(14) 3351-6049'
    // 07/12/2026 (José: "esses fundos poderiam ser diferentes"; implemento pequeno não pode): foto deitada vira um
    // quadro grande em cima (recortado em volta da máquina) sobre um fundo de marca; o texto fica no fundo, não na foto
    const deitada = !!d.proporcao && d.proporcao > 0.8
    const FUNDOS = { grafite: 'linear-gradient(180deg, #25282D 0%, #0E0F11 100%)', vermelho: 'linear-gradient(165deg, #E11937 0%, #8E0E22 100%)', claro: '#F2EFEA' }
    const fs2 = d.fundoStory || 'grafite'
    const claro = fs2 === 'claro'
    const corTxt = claro ? ESCURO : '#ffffff'
    if (deitada) corpo = (
      <div style={{ width: 1080, height: H, display: 'flex', flexDirection: 'column', background: FUNDOS[fs2] }}>
        <div style={{ display: 'flex', padding: `${H > 1500 ? 86 : 48}px ${P}px 0` }}><Marca branco={!claro} escala={1.1} /></div>
        <div style={{ display: 'flex', position: 'relative', width: 1080, height: Math.round(H * 0.57), marginTop: H > 1500 ? 54 : 30 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={d.foto} alt="" width={1080} height={Math.round(H * 0.57)} style={{ width: 1080, height: Math.round(H * 0.57), objectFit: 'cover', objectPosition: `${d.focoX ?? 50}% 50%` }} />
          <div style={{ display: 'flex', position: 'absolute', left: 0, bottom: 0, width: 1080, height: 10, background: fs2 === 'vermelho' ? '#ffffff' : VERMELHO }} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, padding: `${H > 1500 ? 56 : 30}px ${P}px ${H > 1500 ? 110 : 48}px`, justifyContent: 'flex-end' }}>
          <div style={{ display: 'flex', marginBottom: 26 }}>{fs2 === 'vermelho' ? <div style={{ display: 'flex', background: '#fff', color: VERMELHO, borderRadius: 999, padding: '14px 30px', fontFamily: 'Georama', fontWeight: 700, fontSize: 32, letterSpacing: 2 }}>{(d.selo || '').toUpperCase()}</div> : <Selo t={d.selo} grande />}</div>
          <Titulo fino={d.fino} forte={d.forte} base={1.12} cor={corTxt} />
          <div style={{ display: 'flex', alignItems: 'center', alignSelf: 'flex-start', marginTop: 44, background: claro ? ESCURO : '#ffffff', borderRadius: 999, padding: '18px 34px' }}>
            <svg width="40" height="40" viewBox="0 0 24 24" style={{ marginRight: 14 }}><path fill="#1FAF38" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2z" /></svg>
            <span style={{ fontFamily: 'Georama', fontWeight: 700, fontSize: 34, color: claro ? '#ffffff' : ESCURO }}>Chama no WhatsApp {zap}</span>
          </div>
        </div>
      </div>
    )
    else corpo = (
      <div style={{ width: 1080, height: H, display: 'flex', position: 'relative', background: ESCURO }}>
        <Foto d={d} w={1080} h={H} />
        {sombra('top', 300, 0.55)}
        {sombra('bottom', 1050, 0.88)}
        <div style={{ display: 'flex', flexDirection: 'column', position: 'relative', width: 1080, height: H, padding: `90px ${P}px 120px` }}>
          <Marca escala={1.1} />
          <div style={{ display: 'flex', flex: 1 }} />
          <div style={{ display: 'flex', marginBottom: 30 }}><Selo t={d.selo} grande /></div>
          <Titulo fino={d.fino} forte={d.forte} base={1.18} />
          <div style={{ display: 'flex', alignItems: 'center', alignSelf: 'flex-start', marginTop: 54, background: '#ffffff', borderRadius: 999, padding: '18px 34px' }}>
            <svg width="40" height="40" viewBox="0 0 24 24" style={{ marginRight: 14 }}><path fill="#1FAF38" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2z" /></svg>
            <span style={{ fontFamily: 'Georama', fontWeight: 700, fontSize: 34, color: ESCURO }}>Chama no WhatsApp {zap}</span>
          </div>
        </div>
      </div>
    )
  } else if (d.molde === 'lamina') {
    // carrossel: fundo claro, número grande, uma dica por lâmina, fonte citada
    corpo = (
      <div style={{ width: 1080, height: H, display: 'flex', flexDirection: 'column', background: CLARO, padding: `${P}px ${P}px 56px` }}>
        <Chapeu t={d.chapeu} cor={ESCURO} />
        <div style={{ display: 'flex', flex: 1 }} />
        <span style={{ fontFamily: 'Quantum Rise', fontSize: 260, lineHeight: 1, color: VERMELHO }}>{d.numero ?? 1}</span>
        <div style={{ display: 'flex', marginTop: 40 }}><Titulo fino={d.fino} forte={d.forte} cor={ESCURO} base={1.15} /></div>
        <span style={{ fontFamily: 'Georama', fontWeight: 400, fontSize: 46, lineHeight: 1.42, color: '#2F3237', marginTop: 38, maxWidth: 950 }}>{d.texto}</span>
        <div style={{ display: 'flex', flex: 1.3 }} />
        {/* 07/12/2026 (José): nada de "tirado do manual" na arte; a dica é da Nova Tratores (a fonte fica só nos dados) */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '2px solid rgba(22,24,27,.12)', paddingTop: 30 }}>
          <Marca branco={false} />
          <Bolinhas p={d.pagina} escuro />
        </div>
      </div>
    )
  } else {
    // evento / equipe: foto real quase sem texto, só a etiqueta e o logo
    corpo = (
      <div style={{ width: 1080, height: H, display: 'flex', position: 'relative', background: ESCURO }}>
        <Foto d={d} w={1080} h={H} />
        {sombra('bottom', 260, 0.6)}
        <div style={{ display: 'flex', flexDirection: 'column', position: 'relative', width: 1080, height: H, padding: `${P}px ${P}px 52px` }}>
          {d.tag && <div style={{ display: 'flex', alignSelf: 'flex-start', background: 'rgba(255,255,255,.94)', borderRadius: 999, padding: '12px 26px', fontFamily: 'Georama', fontWeight: 700, fontSize: 26, letterSpacing: 2, color: ESCURO }}>{d.tag.toUpperCase()}</div>}
          <div style={{ display: 'flex', flex: 1 }} />
          <Marca />
        </div>
      </div>
    )
  }

  const r = new ImageResponse(corpo, {
    width: 1080, height: H,
    fonts: [
      { name: 'Georama', data: ler('georama-semiexpanded-regular.ttf'), weight: 400, style: 'normal' },
      { name: 'Georama', data: ler('georama-semiexpanded-semibold.ttf'), weight: 600, style: 'normal' },
      { name: 'Georama', data: ler('georama-semiexpanded-bold.ttf'), weight: 700, style: 'normal' },
      { name: 'Quantum Rise', data: ler('quantum-rise-bold.ttf'), weight: 700, style: 'normal' },
    ],
  })
  return Buffer.from(await r.arrayBuffer())
}
