// Pedaços comuns da tela Compensar devoluções.
import type { Situacao, StatusCaso, Titulo } from '@/lib/financeiro/devolucoes'

export type CasoTela = {
  casoId: number | null
  titulo: Titulo
  saldo: number
  situacao: Situacao
  status: StatusCaso | null
  motivo: string | null
  decididoPor: string | null
  decididoEm: string | null
  compensacoes: { id: number; data: string; valor: number; status: string; erro: string | null; feitoPor: string | null; baixas: { codigo: number; lado: string; valor: number; papel: string; estornada?: boolean }[] }[]
}

export const brl = (v: unknown) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const dia = (s?: string | null) => (s ? new Date(`${s.slice(0, 10)}T12:00:00`).toLocaleDateString('pt-BR') : '—')
export const nf = (s?: string | null) => (s ? String(s).replace(/^0+/, '') || s : '—')
export const tipoDev = (t: Titulo) => (t.origem === 'DEVP' ? 'Devolução de venda · a pagar ao cliente' : 'Devolução de compra · a receber do fornecedor')

const ROTULO: Record<Situacao, { txt: string; cls: string }> = {
  aberto: { txt: 'Falta compensar', cls: 'dv-selo-aberto' },
  credito: { txt: 'Crédito em aberto', cls: 'dv-selo-credito' },
  dinheiro: { txt: 'Devolver em dinheiro', cls: 'dv-selo-credito' },
  compensado: { txt: 'Compensada', cls: 'dv-selo-ok' },
  ignorado: { txt: 'Ignorada', cls: 'dv-selo-neutro' },
  fora: { txt: 'Quitada fora do portal', cls: 'dv-selo-neutro' },
}
export const Selo = ({ s }: { s: Situacao }) => <span className={`dv-selo ${ROTULO[s].cls}`}>{ROTULO[s].txt}</span>

