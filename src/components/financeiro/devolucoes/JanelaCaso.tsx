'use client'
// Janela de um título de devolução: escolher a venda/compra original, ver a prévia e compensar na Omie (tudo ou nada).
// Também: marcar crédito / devolver em dinheiro sem compensar agora, ignorar (com motivo) e reabrir.
import { useCallback, useEffect, useState } from 'react'
import { fetchAuth } from '@/lib/auth/client'
import { ROTULO_SOBRA, type DecisaoSobra, type PlanoCompensacao, type Titulo } from '@/lib/financeiro/devolucoes'
import { brl, dia, nf, tipoDev, Selo, type CasoTela } from './comum'

type Candidatos = { devolucao: Titulo; saldo: number; sugeridos: Titulo[]; achados: Titulo[] }
type Previa = { plano: PlanoCompensacao; observacao: string; contaCorrente: { codigo: number; nome: string | null } }

export default function JanelaCaso({ caso, conta, config, podeCompensar, migracaoFaltando, onFechar }: {
  caso: CasoTela; conta: 'NOVA' | 'CASTRO'; config: { codigo: number; nome: string | null } | null
  podeCompensar: boolean; migracaoFaltando: boolean; onFechar: (mudou: boolean) => void
}) {
  const t = caso.titulo
  const [cand, setCand] = useState<Candidatos | null>(null)
  const [busca, setBusca] = useState('')
  const [escolhidos, setEscolhidos] = useState<Titulo[]>([])
  const [previa, setPrevia] = useState<Previa | null>(null)
  const [sobra, setSobra] = useState<DecisaoSobra | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [msg, setMsg] = useState<{ tipo: 'ok' | 'erro' | 'aviso'; texto: string } | null>(null)
  const [motivo, setMotivo] = useState('')
  const [mudou, setMudou] = useState(false)
  const lado = t.lado
  const temSaldo = caso.saldo > 0 && caso.situacao !== 'ignorado'

  const fechar = useCallback(() => onFechar(mudou), [onFechar, mudou])
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !ocupado) fechar() }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [fechar, ocupado])

  const lerCandidatos = useCallback(async (q: string) => {
    const r = await fetchAuth(`/api/financeiro/devolucoes?conta=${conta}&candidatos=${t.codigo}&lado=${lado}&q=${encodeURIComponent(q)}`)
    const j = await r.json()
    if (j.ok) setCand(j); else setMsg({ tipo: 'erro', texto: j.erro || 'Erro ao buscar os títulos' })
  }, [conta, t.codigo, lado])

  useEffect(() => {
    if (!temSaldo) return
    const id = setTimeout(() => { lerCandidatos(busca) }, busca ? 400 : 0)
    return () => clearTimeout(id)
  }, [busca, lerCandidatos, temSaldo])

  const alternar = (o: Titulo) => {
    setPrevia(null); setMsg(null)
    setEscolhidos((xs) => (xs.some((x) => x.codigo === o.codigo) ? xs.filter((x) => x.codigo !== o.codigo) : [...xs, o]))
  }

  const post = async (corpo: Record<string, unknown>) => {
    const r = await fetchAuth('/api/financeiro/devolucoes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ conta, lado, codigo: t.codigo, ...corpo }) })
    return r.json()
  }

  const simular = async () => {
    setOcupado(true); setMsg(null)
    try {
      const j = await post({ acao: 'simular', originais: escolhidos.map((e) => e.codigo), decisaoSobra: sobra || 'credito' })
      if (j.ok) setPrevia(j); else setMsg({ tipo: 'erro', texto: j.erro })
    } catch (e) { setMsg({ tipo: 'erro', texto: (e as Error).message }) }
    setOcupado(false)
  }

  const confirmar = async () => {
    if (!previa) return
    if (previa.plano.sobraDevolucao > 0 && !sobra) { setMsg({ tipo: 'aviso', texto: 'Escolha o que fazer com o valor que sobra da devolução.' }); return }
    setOcupado(true); setMsg(null)
    try {
      const j = await post({ acao: 'compensar', originais: escolhidos.map((e) => e.codigo), decisaoSobra: sobra })
      setMudou(true)
      if (j.ok) {
        setMsg({ tipo: 'ok', texto: `Compensado ${brl(j.valor)} na Omie.${j.sobraDevolucao > 0 ? ` Ficam ${brl(j.sobraDevolucao)} como ${sobra === 'credito' ? 'crédito para a próxima compra' : 'devolução em dinheiro'}.` : ''}${j.avisos?.length ? ' ' + j.avisos.join(' ') : ''}` })
        setPrevia(null); setEscolhidos([])
      } else if (j.incerto) {
        setMsg({ tipo: 'erro', texto: `${j.erro}. A Omie não respondeu com clareza: confira os títulos na Omie antes de tentar de novo (nada foi estornado).` })
      } else {
        setMsg({ tipo: 'erro', texto: `${j.erro}. ${j.desfeito ? 'As baixas feitas antes foram estornadas; nada mudou na Omie.' : 'ATENÇÃO: nem todas as baixas anteriores puderam ser estornadas — confira na Omie.'}` })
      }
    } catch (e) { setMsg({ tipo: 'erro', texto: (e as Error).message }) }
    setOcupado(false)
  }

  const decidir = async (acao: 'credito' | 'dinheiro' | 'ignorar' | 'reabrir') => {
    setOcupado(true); setMsg(null)
    try {
      const j = await post({ acao, motivo })
      if (j.ok) { setMudou(true); onFechar(true); return }
      setMsg({ tipo: 'erro', texto: j.erro })
    } catch (e) { setMsg({ tipo: 'erro', texto: (e as Error).message }) }
    setOcupado(false)
  }

  const ladoOrig = t.origem === 'DEVP' ? 'a receber (venda)' : 'a pagar (compra)'
  const opcoes = [...(cand?.sugeridos || []), ...(cand?.achados || []).filter((a) => !cand?.sugeridos.some((s) => s.codigo === a.codigo))]
  const linhaTitulo = (o: Titulo) => `${o.pessoaNome || '—'} · NF ${nf(o.nf)}${o.parcela ? ` ${o.parcela}` : ''} · emissão ${dia(o.emissao)} · vence ${dia(o.vencimento)}`
  const saldoT = (o: Titulo) => Math.max(0, Math.round((o.valor - o.pago) * 100) / 100)

  return (
    <div className="dv-fundo" onMouseDown={(e) => { if (e.target === e.currentTarget && !ocupado) fechar() }}>
      <div className="dv-janela" role="dialog" aria-modal="true" aria-label="Devolução">
        <div className="dv-jtopo">
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2>{t.pessoaNome || 'Devolução'}</h2>
            <div className="dv-mut">{tipoDev(t)} · {conta}{caso.casoId ? ` · caso #${caso.casoId}` : ''}</div>
          </div>
          <Selo s={caso.situacao} />
          <button className="dv-fechar" onClick={fechar} disabled={ocupado} title="Fechar (Esc)">✕</button>
        </div>

        <div className="dv-jcorpo">
          <div className="dv-cartao dv-grade">
            <div><span>NF da devolução</span>{nf(t.nf)} {t.parcela}</div>
            <div><span>Nº na Omie</span><span className="dv-mono">{t.codigo}</span></div>
            <div><span>Emissão</span>{dia(t.emissao)}</div>
            <div><span>Valor</span>{brl(t.valor)}</div>
            <div><span>Em aberto</span><b>{brl(caso.saldo)}</b></div>
            <div><span>Categoria</span>{t.categoria || '—'}</div>
          </div>

          {caso.motivo && <div className="dv-faixa dv-faixa-info">Anotação: {caso.motivo}{caso.decididoPor ? ` — ${caso.decididoPor}, ${dia(caso.decididoEm)}` : ''}</div>}
          {msg && <div className={`dv-faixa ${msg.tipo === 'ok' ? 'dv-faixa-ok' : msg.tipo === 'erro' ? 'dv-faixa-erro' : 'dv-faixa-aviso'}`}>{msg.texto}</div>}

          {temSaldo && (
            <section className="dv-sec">
              <h3>1. Com qual título compensar?</h3>
              <div className="dv-mut" style={{ marginBottom: 'var(--sp-2)' }}>Títulos {ladoOrig} em aberto do mesmo cliente/fornecedor aparecem primeiro (valor igual no topo). Marque na ordem em que devem ser quitados.</div>
              <input className="dv-busca" style={{ width: '100%', marginBottom: 'var(--sp-2)' }} value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Procurar outro título: nome, NF ou nº na Omie" />
              <div className="dv-cartao">
                {!cand ? <div className="dv-vazio">Procurando…</div> : opcoes.length === 0 ? (
                  <div className="dv-vazio">Nenhum título {ladoOrig} em aberto encontrado. Se a venda/compra já foi quitada, use “Crédito” ou “Devolver em dinheiro” abaixo.</div>
                ) : opcoes.map((o) => {
                  const ordem = escolhidos.findIndex((e) => e.codigo === o.codigo)
                  const sugerido = cand.sugeridos.some((s) => s.codigo === o.codigo)
                  return (
                    <label key={o.codigo} className="dv-opcao">
                      <input type="checkbox" checked={ordem >= 0} onChange={() => alternar(o)} disabled={ocupado} />
                      <span className="dv-o-txt">
                        <b>{brl(saldoT(o))}</b>{o.valor !== saldoT(o) && <span className="dv-mut"> de {brl(o.valor)}</span>}
                        {ordem >= 0 && <span className="dv-selo dv-selo-credito" style={{ marginLeft: 'var(--sp-2)' }}>{ordem + 1}º</span>}
                        {sugerido && <span className="dv-selo dv-selo-ok" style={{ marginLeft: 'var(--sp-2)' }}>mesmo {t.origem === 'DEVP' ? 'cliente' : 'fornecedor'}</span>}
                        <div className="dv-mut">{linhaTitulo(o)} · {o.categoria || ''} · nº <span className="dv-mono">{o.codigo}</span></div>
                      </span>
                    </label>
                  )
                })}
              </div>
              <div className="dv-barra" style={{ marginTop: 'var(--sp-3)' }}>
                <button className="dv-btn" onClick={simular} disabled={ocupado || !escolhidos.length || migracaoFaltando}>Ver como fica</button>
                {!config && <span className="dv-mut">Falta configurar a conta “Compensação”.</span>}
              </div>
            </section>
          )}

          {previa && (
            <section className="dv-sec">
              <h3>2. Confira antes de mandar para a Omie</h3>
              <div className="dv-cartao" style={{ padding: 'var(--sp-3) var(--sp-4)', display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' }}>
                <div>Valor compensado: <b>{brl(previa.plano.valor)}</b>, baixado pela conta <b>{previa.contaCorrente.nome || previa.contaCorrente.codigo}</b>, data de hoje, <b>sem desconto</b>.</div>
                {previa.plano.originais.map((l) => (
                  <div key={l.codigo}>• Baixa de <b>{brl(l.valor)}</b> no título {lado === 'pagar' ? 'a receber' : 'a pagar'} <span className="dv-mono">{l.codigo}</span>{l.quita ? ' (quita)' : ' (fica parte em aberto)'}</div>
                ))}
                {previa.plano.devolucao && <div>• Baixa de <b>{brl(previa.plano.devolucao.valor)}</b> na devolução <span className="dv-mono">{previa.plano.devolucao.codigo}</span>{previa.plano.devolucao.quita ? ' (quita)' : ''}</div>}
                {previa.plano.sobraOriginal > 0 && <div className="dv-mut">O cliente/fornecedor continua devendo {brl(previa.plano.sobraOriginal)} no último título (cobrança normal).</div>}
                <div className="dv-mut">Observação na Omie: “{previa.observacao}”</div>
              </div>
              {previa.plano.sobraDevolucao > 0 && (
                <div className="dv-cartao" style={{ padding: 'var(--sp-3) var(--sp-4)', marginTop: 'var(--sp-2)' }}>
                  <div>Sobram <b>{brl(previa.plano.sobraDevolucao)}</b> na devolução. O que fazer?</div>
                  {(['credito', 'dinheiro'] as DecisaoSobra[]).map((d) => (
                    <label key={d} className="dv-radio"><input type="radio" name="sobra" checked={sobra === d} onChange={() => setSobra(d)} /> {ROTULO_SOBRA[d]}</label>
                  ))}
                </div>
              )}
              <div className="dv-barra" style={{ marginTop: 'var(--sp-3)' }}>
                <button className="dv-btn dv-btn-prim" onClick={confirmar} disabled={ocupado || !podeCompensar || !config}>
                  {ocupado ? 'Compensando na Omie…' : `Compensar ${brl(previa.plano.valor)} na Omie`}
                </button>
                <button className="dv-btn" onClick={() => setPrevia(null)} disabled={ocupado}>Voltar</button>
                {!podeCompensar && <span className="dv-mut">Compensar dá baixa na Omie: precisa também da permissão Baixar contas.</span>}
              </div>
            </section>
          )}

          {!migracaoFaltando && (
            <section className="dv-sec">
              <h3>{temSaldo ? 'Ou decida sem compensar agora' : 'Situação'}</h3>
              <textarea className="dv-area" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Anotação (obrigatória para ignorar): por quê, combinado com quem…" />
              <div className="dv-barra" style={{ marginTop: 'var(--sp-2)' }}>
                {temSaldo && caso.situacao !== 'credito' && <button className="dv-btn" disabled={ocupado} onClick={() => decidir('credito')}>Guardar como crédito para a próxima compra</button>}
                {temSaldo && caso.situacao !== 'dinheiro' && <button className="dv-btn" disabled={ocupado} onClick={() => decidir('dinheiro')}>Devolver em dinheiro</button>}
                {caso.situacao === 'dinheiro' && <a className="dv-btn" style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }} href="/financeiro/caixa/baixar-contas" title={`Procure o título ${t.codigo}`}>Abrir o Baixar contas (título {t.codigo})</a>}
                {caso.situacao !== 'ignorado' && temSaldo && <button className="dv-btn" disabled={ocupado} onClick={() => decidir('ignorar')}>Ignorar</button>}
                {(caso.situacao === 'ignorado' || caso.situacao === 'credito' || caso.situacao === 'dinheiro') && <button className="dv-btn" disabled={ocupado} onClick={() => decidir('reabrir')}>Voltar para “Para compensar”</button>}
              </div>
            </section>
          )}

          {caso.compensacoes.length > 0 && (
            <section className="dv-sec">
              <h3>Histórico</h3>
              <div className="dv-cartao">
                {caso.compensacoes.map((c) => (
                  <div key={c.id} className="dv-opcao" style={{ cursor: 'default' }}>
                    <span className="dv-o-txt">
                      <b>{dia(c.data)}</b> · {brl(c.valor)} · <span className={`dv-selo ${c.status === 'aplicada' ? 'dv-selo-ok' : 'dv-selo-erro'}`}>{c.status}</span> {c.feitoPor ? `· ${c.feitoPor}` : ''}
                      {c.erro && <div className="dv-mut">{c.erro}</div>}
                      <div className="dv-mut">{c.baixas.map((b) => `${b.papel === 'devolucao' ? 'devolução' : 'original'} ${b.codigo}: ${brl(b.valor)}${b.estornada ? ' (estornada)' : ''}`).join(' · ')}</div>
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
