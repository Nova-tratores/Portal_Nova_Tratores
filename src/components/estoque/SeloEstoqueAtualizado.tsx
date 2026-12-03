'use client'
// Selo "Estoque do Omie · atualizado há X min" (02/12/2026). Mostra quando a cópia do Omie foi atualizada,
// para quem olha o Pátio/Showroom/Painel saber se o número está fresco.
// Verde até 1 h (o robô roda a cada 30 min), âmbar até 3 h, vermelho acima: o robô parou.
import { useEffect, useState } from 'react'
import { fetchAuth } from '@/lib/auth/client'
import { tempoRelativo } from '@/lib/ajustes/tempo-relativo'

type Resp = { saldoEm: string | null; cadastroEm: string | null }

const CORES = {
  ok: { fundo: '#ECFDF5', texto: '#047857', ponto: '#10B981' },
  atencao: { fundo: '#FFFBEB', texto: '#B45309', ponto: '#F59E0B' },
  critico: { fundo: '#FEF2F2', texto: '#B91C1C', ponto: '#EF4444' },
  desconhecido: { fundo: '#F3F4F6', texto: '#6B7280', ponto: '#9CA3AF' },
} as const

const hora = (iso: string | null) => (iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'sem registro')

export default function SeloEstoqueAtualizado() {
  const [d, setD] = useState<Resp | null>(null)
  const [, setTique] = useState(0)

  useEffect(() => {
    let vivo = true
    const ler = () => fetchAuth('/api/estoque/atualizado-em')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => { if (vivo && j && !j.erro) setD(j) })
      .catch(() => { /* sem selo, a tela segue */ })
    ler()
    const releitura = setInterval(ler, 5 * 60_000) // relê do servidor a cada 5 min
    const relogio = setInterval(() => setTique((t) => t + 1), 60_000) // "há X min" anda sozinho
    return () => { vivo = false; clearInterval(releitura); clearInterval(relogio) }
  }, [])

  if (!d) return null
  const t = tempoRelativo(d.saldoEm)
  const nivel = t.horas == null ? 'desconhecido' : t.horas >= 3 ? 'critico' : t.horas >= 1 ? 'atencao' : 'ok'
  const c = CORES[nivel]
  return (
    <span
      title={`Saldo copiado do Omie em ${hora(d.saldoEm)} (robô a cada 30 min).\nProdutos novos trazidos em ${hora(d.cadastroEm)} (a cada 10 min).`}
      style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 999, background: c.fundo, color: c.texto, fontSize: 11, fontWeight: 600, whiteSpace: 'nowrap' }}
    >
      <span style={{ width: 7, height: 7, borderRadius: 999, background: c.ponto }} />
      Estoque do Omie · atualizado {t.texto}
    </span>
  )
}
