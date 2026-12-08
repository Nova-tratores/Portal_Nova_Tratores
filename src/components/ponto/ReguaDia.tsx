'use client'
// Ponto: régua do dia em SVG (PROMPT 1.5). Usada no Hoje, na gaveta do Dia, nas Pendências e no Funcionário.
//   faixa 06:00–19:00 (estica se tiver batida fora) · escala tracejada · pares em verde com a hora escrita nas pontas
//   · roxo nos minutos de troca de almoço · vermelho no par aberto/ímpar · contorno vermelho no horário que falta
//   · linha "agora" (quando é hoje).
import { useEffect, useRef, useState } from 'react'
import type { Escala, Par, Slots } from '@/lib/ponto/tipos'
import { hmParaMin, minParaHm, minutoDoDia } from '@/lib/ponto/formato'

export interface ReguaProps {
  data: string
  escala: Escala | null
  pares: Par[]
  marcacoes?: string[]
  slots?: Slots | null
  trocaMin?: number | null
  agoraMin?: number | null       // minuto do dia de agora (só no dia de hoje)
  altura?: number                // px
  grande?: boolean               // rótulos maiores (gaveta)
  mostrarEixo?: boolean
}

const VERDE = '#16a34a', ROXO = '#7c3aed', VERMELHO = '#dc2626', CINZA = '#a1a1aa'

/** Largura real do elemento (o SVG desenha em px de verdade: texto não deforma). */
function useLargura<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [w, setW] = useState(600)
  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(120, Math.round(e.contentRect.width))))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

export default function ReguaDia({ data, escala, pares, marcacoes = [], slots, trocaMin, agoraMin, altura = 34, grande = false, mostrarEixo = false }: ReguaProps) {
  const [caixa, W] = useLargura<HTMLDivElement>()
  const pMin = pares.flatMap((p) => [minutoDoDia(p.ini, data), minutoDoDia(p.fim, data)])
  const mMin = marcacoes.map((m) => minutoDoDia(m, data))
  const ini = Math.min(360, ...pMin, ...mMin) - (Math.min(...pMin, ...mMin, 360) < 360 ? 15 : 0)
  const fim = Math.max(1140, ...pMin, ...mMin) + (Math.max(...pMin, ...mMin, 1140) > 1140 ? 15 : 0)
  const x = (m: number) => ((m - ini) / (fim - ini)) * W
  const fs = grande ? 13 : 10.5
  const yBar = grande ? 18 : 13
  const hBar = Math.max(8, altura - (grande ? 34 : 24))
  const H = altura + (mostrarEixo ? 14 : 0)

  // Escala esperada (tracejada).
  const e = escala && !escala.folga
    ? [hmParaMin(escala.entrada), hmParaMin(escala.saida_intervalo), hmParaMin(escala.volta_intervalo), hmParaMin(escala.saida)]
    : null

  // Ímpar: uma batida sem par → ponto vermelho.
  const usadas = new Set(pares.flatMap((p) => [p.ini, p.fim]))
  const soltas = marcacoes.filter((m) => !usadas.has(m))
  const sugerida = slots?.hora_sugerida ? hmParaMin(slots.hora_sugerida) : null
  const troca = trocaMin && trocaMin > 0 && e ? trocaMin : 0

  const horas: number[] = []
  for (let h = Math.ceil(ini / 60) * 60; h <= fim; h += 60) horas.push(h)

  return (
    <div ref={caixa} className="w-full">
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="block" role="img"
      aria-label={`Batidas: ${pares.map((p) => `${minParaHm(minutoDoDia(p.ini, data))} a ${p.aberto ? 'agora' : minParaHm(minutoDoDia(p.fim, data))}`).join(', ') || 'nenhuma'}`}>
      {/* trilho */}
      <rect x={0} y={yBar} width={W} height={hBar} rx={3} fill="#f4f4f5" />
      {horas.map((h) => <line key={h} x1={x(h)} x2={x(h)} y1={yBar} y2={yBar + hBar} stroke="#e4e4e7" strokeWidth={1} />)}
      {/* escala (tracejada) */}
      {e && e.every((v) => v !== null) && (
        <g fill="none" stroke={CINZA} strokeDasharray="4 3" strokeWidth={1.2}>
          <rect x={x(e[0]!)} y={yBar - 2} width={x(e[1]!) - x(e[0]!)} height={hBar + 4} rx={3} />
          <rect x={x(e[2]!)} y={yBar - 2} width={x(e[3]!) - x(e[2]!)} height={hBar + 4} rx={3} />
        </g>
      )}
      {/* pares */}
      {pares.map((p, i) => {
        const a = minutoDoDia(p.ini, data), b = minutoDoDia(p.fim, data)
        const cor = p.aberto ? VERMELHO : VERDE
        return (
          <g key={i}>
            <rect x={x(a)} y={yBar} width={Math.max(2, x(b) - x(a))} height={hBar} rx={3} fill={cor} opacity={p.aberto ? 0.35 : 0.9} />
            <text x={x(a)} y={yBar - 3} fontSize={fs} fill="#3f3f46" textAnchor="start" style={{ fontVariantNumeric: 'tabular-nums' }}>{minParaHm(a)}</text>
            {!p.aberto && <text x={x(b)} y={yBar - 3} fontSize={fs} fill="#3f3f46" textAnchor="end" style={{ fontVariantNumeric: 'tabular-nums' }}>{minParaHm(b)}</text>}
          </g>
        )
      })}
      {/* troca de almoço: os minutos saem do almoço e do fim do dia (roxo) */}
      {troca > 0 && e && e[2] !== null && e[3] !== null && (
        <g fill={ROXO} opacity={0.75}>
          <rect x={x(e[2]! - troca)} y={yBar + hBar - 4} width={x(e[2]!) - x(e[2]! - troca)} height={4} />
          <rect x={x(e[3]! - troca)} y={yBar + hBar - 4} width={x(e[3]!) - x(e[3]! - troca)} height={4} />
        </g>
      )}
      {/* batida sem par */}
      {soltas.map((m, i) => {
        const v = minutoDoDia(m, data)
        return <g key={i}><circle cx={x(v)} cy={yBar + hBar / 2} r={grande ? 6 : 4.5} fill={VERMELHO} />
          <text x={x(v)} y={yBar - 3} fontSize={fs} fill={VERMELHO} textAnchor="middle">{minParaHm(v)}</text></g>
      })}
      {/* horário que falta (sugerido pelo motor) */}
      {sugerida !== null && (
        <g>
          <circle cx={x(sugerida)} cy={yBar + hBar / 2} r={grande ? 7 : 5} fill="white" stroke={VERMELHO} strokeWidth={1.6} strokeDasharray="2 2" />
          <text x={x(sugerida)} y={yBar + hBar + fs + 1} fontSize={fs - 1} fill={VERMELHO} textAnchor="middle">falta {minParaHm(sugerida)}?</text>
        </g>
      )}
      {/* agora */}
      {agoraMin !== null && agoraMin !== undefined && agoraMin >= ini && agoraMin <= fim && (
        <line x1={x(agoraMin)} x2={x(agoraMin)} y1={2} y2={yBar + hBar + 2} stroke="#0f172a" strokeWidth={1.5} />
      )}
      {mostrarEixo && horas.map((h) => (
        <text key={'t' + h} x={x(h)} y={H - 1} fontSize={fs - 1} fill="#a1a1aa" textAnchor="middle">{String(Math.floor(h / 60) % 24).padStart(2, '0')}h</text>
      ))}
    </svg>
    </div>
  )
}
