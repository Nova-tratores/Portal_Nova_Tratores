'use client'
// Financeiro › Caixa › Compensar devoluções (08/12/2026).
// A nota de devolução gera um título na Omie (DEVP: a pagar ao cliente · DEVR: a receber do fornecedor). Aqui ele é
// compensado com a venda/compra original pela conta corrente "Compensação": os dois são baixados pelo mesmo valor,
// sem desconto. Antes o financeiro zerava os dois com desconto de 100% (aba "Zeradas com desconto").
// Empresa = NOVA/CASTRO do topo do Financeiro.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { usePermissoes } from '@/hooks/usePermissoes'
import SemPermissao from '@/components/SemPermissao'
import { useEmpresaFinanceiro } from '@/components/financeiro/empresaFinanceiro'
import { fetchAuth } from '@/lib/auth/client'
import type { Titulo } from '@/lib/financeiro/devolucoes'
import { CSS_DEVOLUCOES } from './estilo'
import JanelaCaso from './JanelaCaso'
import { brl, dia, nf, tipoDev, Selo, type CasoTela } from './comum'
import ConfigCompensacao from './ConfigCompensacao'

type Zerado = Titulo & { desconto: number; dataBaixa: string; devolucao: boolean }
type Resposta = {
  ok: boolean; erro?: string; casos: CasoTela[]; config: { codigo: number; nome: string | null } | null
  migracaoFaltando: boolean; podeCompensar: boolean; podeConfigurar: boolean
}
type Aba = 'abertos' | 'creditos' | 'resolvidos' | 'zeradas'

export default function CompensarDevolucoes() {
  const { userProfile } = useAuth()
  const { pode, loading: permLoading } = usePermissoes(userProfile?.id)
  const [empresaFin] = useEmpresaFinanceiro()
  const conta = empresaFin === 'castro' ? 'CASTRO' : 'NOVA'

  const [aba, setAba] = useState<Aba>(() => {
    if (typeof window === 'undefined') return 'abertos'
    const a = new URLSearchParams(window.location.search).get('aba')
    return a === 'creditos' || a === 'resolvidos' || a === 'zeradas' ? a : 'abertos'
  })
  const [dados, setDados] = useState<Resposta | null>(null)
  const [zeradas, setZeradas] = useState<Zerado[] | null>(null)
  const [soDevolucao, setSoDevolucao] = useState(true)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [busca, setBusca] = useState('')
  const [aberto, setAberto] = useState<CasoTela | null>(null)
  const [config, setConfig] = useState(false)
  const [ajuda, setAjuda] = useState(false)

  const carregar = useCallback(async () => {
    setCarregando(true); setErro('')
    try {
      const r = await fetchAuth(`/api/financeiro/devolucoes?conta=${conta}`)
      const j = await r.json()
      if (!j.ok) throw new Error(j.erro || `erro ${r.status}`)
      setDados(j)
    } catch (e) { setErro((e as Error).message) }
    setCarregando(false)
  }, [conta])

  // eslint-disable-next-line react-hooks/set-state-in-effect -- busca ao abrir e ao trocar a empresa do topo
  useEffect(() => { carregar(); setZeradas(null) }, [carregar])

  useEffect(() => {
    if (aba !== 'zeradas' || zeradas) return
    let vivo = true
    fetchAuth(`/api/financeiro/devolucoes?conta=${conta}&zeradas=1`).then((r) => r.json()).then((j) => {
      if (!vivo) return
      if (j.ok) setZeradas(j.zeradas); else setErro(j.erro || 'Erro ao ler as baixas')
    }).catch((e) => vivo && setErro(e.message))
    return () => { vivo = false }
  }, [aba, zeradas, conta])

  const trocarAba = (a: Aba) => {
    setAba(a)
    const u = new URL(window.location.href); u.searchParams.set('aba', a); window.history.replaceState(null, '', u)
  }

  const casos = useMemo(() => dados?.casos || [], [dados])
  const grupos = useMemo(() => ({
    abertos: casos.filter((c) => c.situacao === 'aberto'),
    creditos: casos.filter((c) => c.situacao === 'credito' || c.situacao === 'dinheiro'),
    resolvidos: casos.filter((c) => c.situacao === 'compensado' || c.situacao === 'ignorado' || c.situacao === 'fora'),
  }), [casos])

  const filtrar = <T,>(xs: T[], pegar: (x: T) => Titulo) => {
    const q = busca.trim().toLowerCase()
    if (!q) return xs
    // "caso #12" / "#12" (o que vai na observação da baixa na Omie) acha o caso pelo número
    const nCaso = q.match(/^(?:caso\s*)?#\s*(\d+)$/)?.[1] ?? q.match(/^caso\s*(\d+)$/)?.[1]
    return xs.filter((x) => {
      if (nCaso) return Number((x as { casoId?: number | null }).casoId) === Number(nCaso)
      const t = pegar(x); return [t.pessoaNome, t.nf, nf(t.nf), t.codigo, t.categoria].some((v) => String(v ?? '').toLowerCase().includes(q))
    })
  }

  if (!permLoading && userProfile && !pode('financeiro', 'devolucoes')) return <SemPermissao />

  const lista = aba === 'zeradas' ? [] : filtrar(grupos[aba], (c) => c.titulo)
  const somaAberto = grupos.abertos.reduce((s, c) => s + c.saldo, 0)
  const somaCredito = grupos.creditos.reduce((s, c) => s + c.saldo, 0)
  const zer = filtrar((zeradas || []).filter((z) => !soDevolucao || z.devolucao), (z) => z)

  return (
    <div className="dv">
      <style>{CSS_DEVOLUCOES}</style>

      <div className="dv-barra">
        <button className="dv-chip" aria-pressed={aba === 'abertos'} onClick={() => trocarAba('abertos')}>Para compensar ({grupos.abertos.length})</button>
        <button className="dv-chip" aria-pressed={aba === 'creditos'} onClick={() => trocarAba('creditos')}>Créditos em aberto ({grupos.creditos.length})</button>
        <button className="dv-chip" aria-pressed={aba === 'resolvidos'} onClick={() => trocarAba('resolvidos')}>Resolvidas</button>
        <button className="dv-chip" aria-pressed={aba === 'zeradas'} onClick={() => trocarAba('zeradas')}>Zeradas com desconto</button>
        <input className="dv-busca" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar cliente, fornecedor, NF, nº do título, caso #…" />
        {dados?.podeConfigurar && <button className="dv-btn" onClick={() => setConfig(true)}>Configurar</button>}
        <button className="dv-chip" aria-pressed={ajuda} onClick={() => setAjuda((v) => !v)} title="Como ler esta tela" style={{ width: 'var(--alvo-toque)', padding: 0 }}>?</button>
      </div>

      {ajuda && (
        <div className="dv-cartao dv-faixa" style={{ fontSize: 'var(--fs-sm)' }}>
          <b>Como ler esta tela</b>
          <div>Quando sai uma <b>nota de devolução</b>, a Omie cria um título: <b>a pagar ao cliente</b> (devolução de venda) ou <b>a receber do fornecedor</b> (devolução de compra).</div>
          <div>O certo é <b>compensar</b> esse título com a venda ou compra original: os dois são baixados pelo mesmo valor na conta corrente <b>“Compensação”</b>, que fica com saldo zero. Nada de desconto.</div>
          <div>Se a devolução vale mais do que o cliente/fornecedor ainda deve, você escolhe: <b>crédito para a próxima compra</b> (o título fica em “Créditos em aberto”) ou <b>devolver em dinheiro</b> (paga pelo Baixar contas).</div>
          <div><b>Zeradas com desconto</b> mostra o jeito antigo: títulos quitados com desconto de 100%. Quando aparece um novo, quem cuida das devoluções recebe aviso no sino.</div>
          <div>Empresa: a escolhida no topo (<b>{conta}</b>).</div>
        </div>
      )}

      {dados?.migracaoFaltando && <div className="dv-faixa dv-faixa-aviso">Falta aplicar <b>sql/financeiro-devolucoes.sql</b> no Supabase. Dá para ver os títulos, mas compensar e decidir ficam travados.</div>}
      {dados && !dados.migracaoFaltando && !dados.config && (
        <div className="dv-faixa dv-faixa-aviso">
          A conta corrente <b>“Compensação”</b> da {conta} ainda não foi configurada. Crie na Omie uma conta corrente “Compensação” (saldo inicial zero) e
          {dados.podeConfigurar ? ' informe ela em Configurar.' : ' peça a um administrador para informar em Configurar.'}
        </div>
      )}
      {dados?.config && <div className="dv-mut">Conta de compensação: <b>{dados.config.nome || dados.config.codigo}</b></div>}
      {erro && <div className="dv-faixa dv-faixa-erro">Erro: {erro}</div>}

      {aba !== 'zeradas' && (
        <div className="dv-kpis">
          <div className="dv-cartao dv-kpi"><b>{brl(somaAberto)}</b><span>{grupos.abertos.length} devolução(ões) para compensar</span></div>
          <div className="dv-cartao dv-kpi"><b>{brl(somaCredito)}</b><span>em créditos e devoluções em dinheiro em aberto</span></div>
        </div>
      )}

      {aba === 'zeradas' ? (
        <>
          <label className="dv-radio"><input type="checkbox" checked={soDevolucao} onChange={(e) => setSoDevolucao(e.target.checked)} /> Só títulos de nota de devolução</label>
          {!zeradas ? <div className="dv-cartao dv-vazio">Lendo as baixas…</div> : (
            <>
              <div className="dv-mut">{zer.length} título(s) · {brl(zer.reduce((s, z) => s + z.valor, 0))} quitados com desconto de 100% (baixas desde 01/2025)</div>
              <div className="dv-cartao dv-tab">
                <table>
                  <thead><tr><th>Lado</th><th>Origem</th><th>Nº Omie</th><th>NF</th><th>Cliente / fornecedor</th><th>Emissão</th><th>Baixa</th><th className="dv-num">Valor</th><th className="dv-num">Desconto</th><th>Categoria</th></tr></thead>
                  <tbody>
                    {zer.map((z) => (
                      <tr key={`${z.lado}${z.codigo}`}>
                        <td>{z.lado === 'pagar' ? 'A pagar' : 'A receber'}</td>
                        <td>{z.devolucao ? <span className="dv-selo dv-selo-erro">{z.origem}</span> : z.origem}</td>
                        <td className="dv-mono">{z.codigo}</td><td>{nf(z.nf)} <span className="dv-mut">{z.parcela}</span></td>
                        <td>{z.pessoaNome || '—'}</td><td>{dia(z.emissao)}</td><td>{dia(z.dataBaixa)}</td>
                        <td className="dv-num">{brl(z.valor)}</td><td className="dv-num">{brl(z.desconto)}</td><td className="dv-mut">{z.categoria}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="dv-cards">
                {zer.map((z) => (
                  <div key={`c${z.lado}${z.codigo}`} className="dv-cartao dv-card">
                    <b>{z.pessoaNome || '—'}</b>
                    <span>{z.lado === 'pagar' ? 'A pagar' : 'A receber'} · {z.origem} · NF {nf(z.nf)} · baixa {dia(z.dataBaixa)}</span>
                    <span><b>{brl(z.valor)}</b> <span className="dv-mut">desconto {brl(z.desconto)}</span></span>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      ) : carregando && !dados ? <div className="dv-cartao dv-vazio">Carregando…</div> : lista.length === 0 ? (
        <div className="dv-cartao dv-vazio">
          {aba === 'abertos' ? `Nenhuma devolução esperando compensação na ${conta}.` : aba === 'creditos' ? 'Nenhum crédito em aberto.' : 'Nada resolvido por aqui ainda.'}
        </div>
      ) : (
        <>
          <div className="dv-cartao dv-tab">
            <table>
              <thead><tr><th>Situação</th><th>Tipo</th><th>Cliente / fornecedor</th><th>NF</th><th>Emissão</th><th>Vencimento</th><th className="dv-num">Valor</th><th className="dv-num">Em aberto</th><th>Nº Omie</th></tr></thead>
              <tbody>
                {lista.map((c) => (
                  <tr key={`${c.titulo.lado}${c.titulo.codigo}`} className="dv-linha" onClick={() => setAberto(c)}>
                    <td><Selo s={c.situacao} /></td>
                    <td>{c.titulo.origem === 'DEVP' ? 'Devolução de venda' : 'Devolução de compra'}<div className="dv-mut">{c.titulo.origem === 'DEVP' ? 'a pagar ao cliente' : 'a receber do fornecedor'}</div></td>
                    <td>{c.titulo.pessoaNome || '—'}</td>
                    <td>{nf(c.titulo.nf)} <span className="dv-mut">{c.titulo.parcela}</span></td>
                    <td>{dia(c.titulo.emissao)}</td><td>{dia(c.titulo.vencimento)}</td>
                    <td className="dv-num">{brl(c.titulo.valor)}</td><td className="dv-num"><b>{brl(c.saldo)}</b></td>
                    <td className="dv-mono">{c.titulo.codigo}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="dv-cards">
            {lista.map((c) => (
              <button key={`c${c.titulo.lado}${c.titulo.codigo}`} className="dv-cartao dv-card" onClick={() => setAberto(c)}>
                <Selo s={c.situacao} />
                <b>{c.titulo.pessoaNome || '—'}</b>
                <span className="dv-mut">{tipoDev(c.titulo)} · NF {nf(c.titulo.nf)} · {dia(c.titulo.emissao)}</span>
                <span>Em aberto <b>{brl(c.saldo)}</b> <span className="dv-mut">de {brl(c.titulo.valor)}</span></span>
              </button>
            ))}
          </div>
        </>
      )}

      {aberto && dados && (
        <JanelaCaso caso={aberto} conta={conta} config={dados.config} podeCompensar={dados.podeCompensar && !dados.migracaoFaltando}
          migracaoFaltando={dados.migracaoFaltando}
          onFechar={(mudou) => { setAberto(null); if (mudou) carregar() }} />
      )}
      {config && <ConfigCompensacao conta={conta} atual={dados?.config || null} onFechar={(mudou) => { setConfig(false); if (mudou) carregar() }} />}
    </div>
  )
}
