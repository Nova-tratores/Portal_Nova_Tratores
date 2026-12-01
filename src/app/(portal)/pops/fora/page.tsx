'use client'
// POPs — Fora do POP (01/12/2026, José: "temos como vigiar as coisas que saem fora do POP?").
// Três níveis, do mais leve ao mais grave para o processo (regras em lib/pops/fora-do-pop.ts):
//   1 dentro da execução · 2 devia ter sido feito e não foi · 3 feito na tela sem passar pelo POP.
// Só mostra; cada linha leva ao checklist ou à OS. Quem vê: quem cuida dos POPs (igual ao Painel).
export const dynamic = 'force-dynamic'

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useAuth } from '@/hooks/useAuth'
import { COR_POPS, br, campo, cartao, chamar, chip, pagina, primeiroNome, vazio, type AreasResp, type UsuarioMapa } from '@/components/pops/comum'

interface Desvio {
  id: string; nivel: 1 | 2 | 3; tipo: string; rotulo: string; detalhe: string; quando: string | null
  pop: { id: string; codigo: string; titulo: string } | null; pessoa_id: string | null; link: string | null
}
interface Resp {
  periodo: { de: string; ate: string; dias: number; mes: string | null }; itens: Desvio[]; usuarios: UsuarioMapa
  vigia_os: { regras: number; processos_com_tela: number }; avisos: string[]
}

// Os últimos N meses, do atual para trás: { id: '2026-11', nome: 'Novembro de 2026' }
function ultimosMeses(n: number) {
  const hoje = new Date()
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1)
    const nome = d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
    return { id: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, nome: nome.charAt(0).toUpperCase() + nome.slice(1) }
  })
}

const NIVEIS: { n: 1 | 2 | 3; titulo: string; frase: string; cor: string }[] = [
  { n: 1, titulo: 'Dentro da execução', frase: 'Fez o checklist, mas algo saiu do padrão: número fora da faixa, passo obrigatório sem resposta, feito depois do prazo.', cor: '#d97706' },
  { n: 2, titulo: 'Não foi feito', frase: 'O checklist existia e não foi feito: venceu em aberto, foi cancelado, etapa pulada ou nem chegou a ser criado.', cor: '#b91c1c' },
  { n: 3, titulo: 'Feito sem o POP', frase: 'O trabalho andou na tela sem passar pelo POP: a OS seguiu ou foi concluída sem o checklist.', cor: '#7c3aed' },
]

// useSearchParams pede um Suspense em volta (regra do Next).
export default function ForaDoPopPagina() {
  return <Suspense fallback={null}><ForaDoPop /></Suspense>
}

function ForaDoPop() {
  const { userProfile } = useAuth()
  const [d, setD] = useState<Resp | null>(null)
  const [areas, setAreas] = useState<AreasResp | null>(null)
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(false)
  const [area, setArea] = useState('')
  // período: '30' (últimos N dias) ou '2026-11' (um mês fechado). O link /pops/fora?mes=2026-11 já abre no mês.
  const sp = useSearchParams()
  const [periodo, setPeriodo] = useState(() => { const m = sp.get('mes'); return m && /^d{4}-d{2}$/.test(m) ? m : '30' })
  const meses = useMemo(() => ultimosMeses(6), [])
  const [nivel, setNivel] = useState<0 | 1 | 2 | 3>(0)

  const carregar = useCallback(async () => {
    setCarregando(true); setErro('')
    try {
      const [r, a] = await Promise.all([
        chamar<Resp>(`/api/pops/fora?${periodo.includes('-') ? `mes=${periodo}` : `dias=${periodo}`}${area ? `&area=${area}` : ''}`),
        chamar<AreasResp>('/api/pops/areas').catch(() => null),
      ])
      setD(r); if (a) setAreas(a)
    } catch (e) { setErro((e as Error).message) } finally { setCarregando(false) }
  }, [area, periodo])
  useEffect(() => { if (userProfile) carregar() }, [carregar, userProfile])

  const contas = useMemo(() => ({ 1: 0, 2: 0, 3: 0, ...(d?.itens || []).reduce((a, i) => ({ ...a, [i.nivel]: (a[i.nivel] || 0) + 1 }), {} as Record<number, number>) }), [d])
  const itens = (d?.itens || []).filter((i) => !nivel || i.nivel === nivel)

  return (
    <div style={pagina}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap', marginBottom: 16 }}>
        <div style={{ flex: '1 1 360px' }}>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 500 }}>Fora do POP</h1>
          <div style={{ fontSize: 14, marginTop: 4 }}>Tudo o que saiu do procedimento{d ? `, de ${br(d.periodo.de)} a ${br(d.periodo.ate)}` : ''}. Os itens do nível 2 e 3 mostram a situação de agora.</div>
        </div>
        <select value={area} onChange={(e) => setArea(e.target.value)} style={{ ...campo, width: 'auto' }} aria-label="Área">
          <option value="">Todas as áreas</option>
          {(areas?.areas || []).filter((a) => a.ativo).map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
        </select>
        <select value={periodo} onChange={(e) => setPeriodo(e.target.value)} style={{ ...campo, width: 'auto' }} aria-label="Período">
          <option value="7">Últimos 7 dias</option><option value="30">Últimos 30 dias</option><option value="90">Últimos 90 dias</option><option value="365">Últimos 12 meses</option>
          {meses.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
        </select>
      </div>

      {erro && <div style={{ ...cartao, color: '#dc2626', marginBottom: 12 }}>{erro}</div>}

      {/* Os 3 níveis */}
      <div style={{ display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', marginBottom: 18 }}>
        {NIVEIS.map((x) => {
          const ativo = nivel === x.n
          return (
            <button key={x.n} onClick={() => setNivel(ativo ? 0 : x.n)} aria-pressed={ativo} style={{
              ...cartao, textAlign: 'left', cursor: 'pointer', font: 'inherit', color: 'inherit', display: 'grid', gap: 6,
              borderColor: ativo ? x.cor : 'var(--portal-border,#e2e8f0)', background: ativo ? `color-mix(in srgb, ${x.cor} 6%, var(--portal-surface,#fefefe))` : 'var(--portal-surface,#fefefe)',
              transition: 'border-color .2s, background .2s',
            }}>
              <span style={{ fontSize: 13 }}>Nível {x.n}</span>
              <span style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
                <span style={{ fontSize: 30, fontWeight: 500, color: contas[x.n] ? x.cor : undefined, fontVariantNumeric: 'tabular-nums', letterSpacing: '-.02em' }}>{d ? contas[x.n] : '…'}</span>
                <span style={{ fontSize: 16, fontWeight: 500 }}>{x.titulo}</span>
              </span>
              <span style={{ fontSize: 13, lineHeight: 1.4 }}>{x.frase}</span>
            </button>
          )
        })}
      </div>

      {!d ? <div style={vazio}>{carregando ? 'Procurando desvios…' : ''}</div> : !itens.length ? (
        <div style={vazio}>{nivel ? 'Nada neste nível.' : 'Nada fora do POP neste período.'}</div>
      ) : (
        <div style={{ border: '1px solid var(--portal-border,#e2e8f0)', borderRadius: 16, overflow: 'hidden', background: 'var(--portal-surface,#fefefe)' }}>
          {itens.map((i, k) => {
            const cor = NIVEIS[i.nivel - 1].cor
            return (
              <div key={i.id} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: 12, alignItems: 'center', padding: '12px 16px', borderTop: k ? '1px solid var(--portal-border,#eef0f3)' : 'none' }}>
                <div style={{ minWidth: 0, display: 'grid', gap: 4 }}>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    <span style={chip(cor, `${cor}1a`)}>{i.rotulo}</span>
                    {i.pop && <Link href={`/pops/${i.pop.id}`} style={{ color: COR_POPS, fontSize: 13.5, textDecoration: 'none' }}>{i.pop.codigo} · {i.pop.titulo}</Link>}
                  </div>
                  <div style={{ fontSize: 14.5 }}>{i.detalhe}</div>
                  <div style={{ fontSize: 12.5 }}>
                    {i.pessoa_id ? primeiroNome(d.usuarios[i.pessoa_id]?.nome) : ''}{i.pessoa_id && i.quando ? ' · ' : ''}{i.quando ? br(i.quando.slice(0, 10)) : ''}
                  </div>
                </div>
                {i.link && <Link href={i.link} style={{ fontSize: 13.5, color: COR_POPS, whiteSpace: 'nowrap' }}>Abrir</Link>}
              </div>
            )
          })}
        </div>
      )}

      {d && (
        <div style={{ marginTop: 16, fontSize: 13.5, lineHeight: 1.5, border: '1px dashed var(--portal-border,#e2e8f0)', borderRadius: 14, padding: '12px 16px' }}>
          <strong style={{ fontWeight: 500 }}>Como o nível 3 vigia:</strong> hoje a vigia automática é a da OS. São {d.vigia_os.regras} {d.vigia_os.regras === 1 ? 'regra ativa' : 'regras ativas'} do
          tipo &quot;OS do tipo X entrou na fase Y, cria o checklist&quot; (cadastradas dentro de cada POP, em &quot;Quando executar&quot;). Toda OS que passar dessa fase sem o
          checklist feito aparece aqui. Dos {d.vigia_os.processos_com_tela} processos que têm tela no Mapa, os que não passam pela OS ainda não têm vigia de nível 3: cada um precisa de uma regra própria.
          {d.avisos.map((a) => <div key={a} style={{ marginTop: 6, color: '#b45309' }}>{a}</div>)}
        </div>
      )}
    </div>
  )
}
