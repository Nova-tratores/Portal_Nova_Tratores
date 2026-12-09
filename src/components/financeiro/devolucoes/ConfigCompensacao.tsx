'use client'
// Configurar a conta corrente "Compensação" da empresa (só administrador). A conta é criada na Omie à mão;
// aqui só se escolhe qual é.
import { useEffect, useState } from 'react'
import { fetchAuth } from '@/lib/auth/client'

export default function ConfigCompensacao({ conta, atual, onFechar }: {
  conta: 'NOVA' | 'CASTRO'; atual: { codigo: number; nome: string | null } | null; onFechar: (mudou: boolean) => void
}) {
  const [contas, setContas] = useState<{ codigo: number; descricao: string }[] | null>(null)
  const [escolha, setEscolha] = useState<number>(atual?.codigo || 0)
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    fetchAuth(`/api/financeiro/devolucoes?conta=${conta}&contasCorrentes=1`).then((r) => r.json()).then((j) => {
      if (!j.ok) { setErro(j.erro || 'Erro ao ler as contas correntes'); return }
      setContas(j.contas)
      if (!atual) {
        const sugerida = (j.contas as { codigo: number; descricao: string }[]).find((c) => /compensa/i.test(c.descricao))
        if (sugerida) setEscolha(sugerida.codigo)
      }
    }).catch((e) => setErro(e.message))
  }, [conta, atual])

  const salvar = async () => {
    setSalvando(true); setErro('')
    try {
      const r = await fetchAuth('/api/financeiro/devolucoes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: 'config', conta, contaCorrente: escolha }) })
      const j = await r.json()
      if (j.ok) { onFechar(true); return }
      setErro(j.erro || 'Erro ao salvar')
    } catch (e) { setErro((e as Error).message) }
    setSalvando(false)
  }

  return (
    <div className="dv-fundo" onMouseDown={(e) => { if (e.target === e.currentTarget) onFechar(false) }}>
      <div className="dv-janela" style={{ maxWidth: '36rem' }} role="dialog" aria-modal="true" aria-label="Conta de compensação">
        <div className="dv-jtopo">
          <h2 style={{ flex: 1 }}>Conta de compensação · {conta}</h2>
          <button className="dv-fechar" onClick={() => onFechar(false)} title="Fechar">✕</button>
        </div>
        <div className="dv-jcorpo">
          <div className="dv-faixa dv-faixa-info">
            Crie na Omie da {conta} uma conta corrente chamada <b>“Compensação”</b> (tipo caixa, saldo inicial zero) e escolha ela aqui.
            Cada compensação entra e sai dessa conta pelo mesmo valor, então o saldo dela fica sempre zero.
          </div>
          {erro && <div className="dv-faixa dv-faixa-erro">{erro}</div>}
          {!contas ? <div className="dv-mut">Lendo as contas correntes da Omie…</div> : (
            <select className="dv-busca" value={escolha || ''} onChange={(e) => setEscolha(Number(e.target.value))}>
              <option value="">Escolha a conta corrente…</option>
              {contas.map((c) => <option key={c.codigo} value={c.codigo}>{c.descricao}</option>)}
            </select>
          )}
          <div className="dv-barra">
            <button className="dv-btn dv-btn-prim" disabled={!escolha || salvando} onClick={salvar}>{salvando ? 'Salvando…' : 'Salvar'}</button>
            <button className="dv-btn" onClick={() => onFechar(false)}>Cancelar</button>
          </div>
        </div>
      </div>
    </div>
  )
}
