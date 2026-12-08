'use client'
// "Setores e responsáveis" (José, 08/12/2026): lista ÚNICA de setores e UM responsável por setor
// (quem aprova o ponto, recebe o Opa e os avisos "gestor de…"). Também o nível de cada pessoa
// (Diretoria · Gerente · Líder), com a mesma cor no RH. Só admin grava (o servidor confere).
import { useEffect, useState } from 'react'
import { authHeaders } from '@/lib/auth/client'
import { NIVEIS, type Nivel, type Setor } from '@/lib/setores/setores'
import NivelSelo from './NivelSelo'

interface Pessoa { id: string; nome: string }

export default function SetoresResponsaveis({ pessoas, onFechar, onSalvo }: { pessoas: Pessoa[]; onFechar: () => void; onSalvo?: () => void }) {
  const [setores, setSetores] = useState<Setor[] | null>(null)
  const [niveis, setNiveis] = useState<Record<string, Nivel>>({})
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState<string | null>(null)

  useEffect(() => {
    let vivo = true
    ;(async () => {
      try {
        const r = await fetch('/api/setores', { headers: await authHeaders(), cache: 'no-store' })
        const j = await r.json().catch(() => ({})) as { setores?: Setor[]; niveis?: Record<string, Nivel>; error?: string }
        if (!vivo) return
        if (!r.ok) setErro(j.error || 'Não deu para ler os setores')
        else { setSetores(j.setores || []); setNiveis(j.niveis || {}) }
      } catch { if (vivo) setErro('Sem conexão') }
    })()
    return () => { vivo = false }
  }, [])

  const patch = async (chave: string, corpo: Record<string, unknown>) => {
    setSalvando(chave); setErro('')
    try {
      const r = await fetch('/api/setores', { method: 'PATCH', headers: { 'Content-Type': 'application/json', ...(await authHeaders()) }, body: JSON.stringify(corpo) })
      const j = await r.json().catch(() => ({})) as { error?: string }
      if (!r.ok) { setErro(j.error || 'Não deu para salvar'); return false }
      onSalvo?.()
      return true
    } catch { setErro('Sem conexão'); return false } finally { setSalvando(null) }
  }

  const trocarResponsavel = async (setor: string, uid: string) => {
    if (await patch(setor, { setor, responsavelId: uid || null })) {
      setSetores((l) => (l || []).map((s) => (s.chave === setor ? { ...s, responsavel_id: uid || null } : s)))
    }
  }
  const trocarNivel = async (uid: string, nivel: string) => {
    const chave = `u:${uid}`
    if (await patch(chave, { pessoaChave: chave, nivel: nivel || null })) {
      setNiveis((m) => { const n = { ...m }; if (nivel) n[chave] = nivel as Nivel; else delete n[chave]; return n })
    }
  }

  const ordenadas = [...pessoas].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  const comNivel = ordenadas.filter((p) => niveis[`u:${p.id}`])

  return (
    <div className="sr-fundo" onMouseDown={(e) => { if (e.target === e.currentTarget) onFechar() }}>
      <style>{CSS}</style>
      <div className="sr-caixa" role="dialog" aria-label="Setores e responsáveis">
        <div className="sr-cab">
          <div>
            <h3>Setores e responsáveis</h3>
            <p>Um responsável por setor. É quem aprova o ponto, recebe o Opa e os avisos do setor. A mesma lista vale no RH.</p>
          </div>
          <button className="sr-bt" onClick={onFechar}>Fechar</button>
        </div>

        {erro && <div className="sr-erro">{erro}</div>}
        {!setores && !erro && <div className="sr-vazio">Carregando…</div>}

        {setores && (
          <>
            <div className="sr-lista">
              {setores.map((s) => (
                <label key={s.chave} className="sr-lin">
                  <span className="sr-setor">{s.chave}</span>
                  <select value={s.responsavel_id || ''} disabled={salvando === s.chave} onChange={(e) => void trocarResponsavel(s.chave, e.target.value)}>
                    <option value="">Sem responsável</option>
                    {ordenadas.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
                  </select>
                </label>
              ))}
            </div>

            <h4>Nível das pessoas</h4>
            <p className="sr-legenda">
              {NIVEIS.map((n) => <span key={n.id}><NivelSelo nivel={n.id} /> {n.explicacao}</span>)}
            </p>
            <div className="sr-lista">
              {comNivel.map((p) => (
                <label key={p.id} className="sr-lin">
                  <span className="sr-setor">{p.nome}<NivelSelo nivel={niveis[`u:${p.id}`]} /></span>
                  <select value={niveis[`u:${p.id}`] || ''} disabled={salvando === `u:${p.id}`} onChange={(e) => void trocarNivel(p.id, e.target.value)}>
                    <option value="">Sem nível</option>
                    {NIVEIS.map((n) => <option key={n.id} value={n.id}>{n.rotulo}</option>)}
                  </select>
                </label>
              ))}
              <label className="sr-lin sr-nova">
                <span className="sr-setor">Dar nível a outra pessoa</span>
                <select value="" onChange={(e) => { if (e.target.value) void trocarNivel(e.target.value, 'lider') }}>
                  <option value="">Escolher pessoa…</option>
                  {ordenadas.filter((p) => !niveis[`u:${p.id}`]).map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
                </select>
              </label>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

const CSS = `
.sr-fundo{position:fixed;inset:0;z-index:1000;background:rgb(0 0 0 / .45);display:flex;align-items:flex-start;justify-content:center;padding:var(--sp-6) var(--sp-4);overflow-y:auto}
.sr-caixa{width:100%;max-width:44rem;background:var(--c-surface);color:var(--c-text);border-radius:var(--sp-4);padding:var(--sp-5);box-shadow:var(--shadow-2)}
.sr-cab{display:flex;justify-content:space-between;gap:var(--sp-4);align-items:flex-start}
.sr-cab h3{margin:0;font-size:var(--fs-lg);font-weight:700}
.sr-cab p,.sr-legenda{margin:var(--sp-1) 0 0;font-size:var(--fs-sm);color:var(--c-text-muted)}
.sr-caixa h4{margin:var(--sp-5) 0 0;font-size:var(--fs-md);font-weight:700}
.sr-legenda{display:flex;flex-wrap:wrap;gap:var(--sp-2) var(--sp-4)}
.sr-legenda span{display:inline-flex;align-items:center;gap:var(--sp-1)}
.sr-legenda span>span{margin-left:0}
.sr-bt{min-height:2.5rem;padding:0 var(--sp-4);border-radius:var(--sp-2);border:1px solid var(--c-border-strong);background:var(--c-surface);color:var(--c-text);font:inherit;font-size:var(--fs-sm);font-weight:600;cursor:pointer}
.sr-lista{margin-top:var(--sp-3);border:1px solid var(--c-border);border-radius:var(--sp-3);overflow:hidden}
.sr-lin{display:grid;grid-template-columns:1fr 1.3fr;gap:var(--sp-3);align-items:center;padding:var(--sp-2) var(--sp-4);border-top:1px solid var(--c-border);font-size:var(--fs-sm)}
.sr-lin:first-child{border-top:none}
.sr-nova{background:var(--c-surface-2)}
.sr-setor{font-weight:600}
.sr-lin select{min-height:2.5rem;width:100%;padding:0 var(--sp-2);border-radius:var(--sp-2);border:1px solid var(--c-border-strong);background:var(--c-surface);color:var(--c-text);font:inherit;font-size:var(--fs-sm)}
.sr-erro{margin-top:var(--sp-3);padding:var(--sp-2) var(--sp-3);border-radius:var(--sp-2);background:var(--c-danger-bg);color:var(--c-danger-fg);font-size:var(--fs-sm)}
.sr-vazio{margin-top:var(--sp-4);color:var(--c-text-muted);font-size:var(--fs-sm)}
@media (max-width:640px){
  .sr-fundo{padding:0}
  .sr-caixa{min-height:100%;max-width:none;border-radius:0;padding:var(--sp-4)}
  .sr-lin{grid-template-columns:1fr;gap:var(--sp-1)}
}
`
