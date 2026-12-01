// Cartão "Além das trocas de fase" do fluxograma (aba Processos de /atividades): o que os logs
// registram dentro de cada caso — ações mais comuns, quem faz, o que foi mexido depois de encerrado
// e os casos que deram mais trabalho (com link para abrir). Resumo em lib/processos/atividades.ts.
import { linkDoCaso, type ProcessoInfo } from '@/lib/processos/catalogo'
import type { ResumoAtividades } from '@/lib/processos/atividades'
import type { TipoAtor } from '@/lib/processos/mineracao'

const n = (v: number) => v.toLocaleString('pt-BR')
const pct = (v: number) => `${Math.round(v * 100)}%`
const card: React.CSSProperties = { background: '#ffffff', borderRadius: '16px', border: '1px solid #f0f0f0', boxShadow: '0 1px 3px rgba(0,0,0,0.04)', overflow: 'hidden' }
const titulo: React.CSSProperties = { fontSize: '15px', fontWeight: 800, color: 'var(--portal-text)', margin: '0 0 4px' }
const sub: React.CSSProperties = { fontSize: '12px', color: '#a3a3a3', margin: 0 }
const SELO: Record<TipoAtor, { txt: string; cor: string; bg: string }> = {
  pessoa: { txt: 'pessoa', cor: '#0369A1', bg: '#f0f9ff' },
  robo: { txt: 'automático', cor: '#737373', bg: '#f5f5f5' },
  compartilhado: { txt: 'login compartilhado', cor: '#b45309', bg: '#fffbeb' },
  desconhecido: { txt: 'sem registro', cor: '#737373', bg: '#f5f5f5' },
}

function ListaContagem({ itens, total, cor }: { itens: Array<[string, number]>; total: number; cor: string }) {
  const max = Math.max(1, ...itens.map(([, c]) => c))
  return (
    <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
      {itens.map(([k, c]) => (
        <li key={k} style={{ padding: '5px 0' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13, color: 'var(--portal-text)' }}>
            <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{k}</span>
            <span style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{n(c)} <span style={{ color: '#a3a3a3', fontWeight: 400 }}>{pct(c / Math.max(1, total))}</span></span>
          </div>
          <div style={{ height: 4, borderRadius: 2, background: '#f0f0f0', marginTop: 3 }}><div style={{ width: `${(c / max) * 100}%`, height: 4, borderRadius: 2, background: cor }} /></div>
        </li>
      ))}
    </ul>
  )
}

/** O que os logs registram além das trocas de fase: ações, quem faz, retrabalho e casos mais trabalhosos. */
export default function CardAtividades({ info, a }: { info: ProcessoInfo; a: ResumoAtividades }) {
  const rotulo: React.CSSProperties = { fontSize: '11px', fontWeight: 700, color: '#a3a3a3', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: 6 }
  return (
    <div style={{ ...card, marginBottom: '16px' }}>
      <div style={{ padding: '14px 18px 4px' }}>
        <h3 style={titulo}>Além das trocas de fase</h3>
        <p style={sub}>
          Tudo o que os registros guardam dentro de cada {info.unidade === 'OS' ? 'OS' : 'caso'}: edições, impressões, envios, erros, anexos.
          {' '}{n(a.total)} ações em {n(a.casos)} {info.unidade} (média de {(a.total / Math.max(1, a.casos)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} por caso). Clique numa fase do desenho para ver o que se faz nela.
        </p>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 20, padding: '12px 18px 18px' }}>
        <div>
          <div style={rotulo}>Ações mais comuns</div>
          <ListaContagem itens={a.porAcao} total={a.total} cor="#0369A1" />
        </div>
        <div>
          <div style={rotulo}>Quem mais faz</div>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {a.porPessoa.map(([q, c, t]) => (
              <li key={q} style={{ padding: '5px 0', display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13 }}>
                <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{q} {t !== 'pessoa' && <span style={{ fontSize: 10, color: SELO[t].cor, background: SELO[t].bg, borderRadius: 6, padding: '1px 6px' }}>{SELO[t].txt}</span>}</span>
                <span style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{n(c)}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <div style={rotulo}>Mexido depois de encerrado</div>
          {a.depoisDeEncerrado.n > 0 ? (
            <>
              <div style={{ fontSize: 13, color: '#b45309', fontWeight: 700, marginBottom: 6 }}>
                {n(a.depoisDeEncerrado.n)} ações em {n(a.depoisDeEncerrado.casos)} {info.unidade} já encerrados
              </div>
              <ListaContagem itens={a.depoisDeEncerrado.acoes} total={a.depoisDeEncerrado.n} cor="#d97706" />
            </>
          ) : <div style={{ fontSize: 13, color: '#737373' }}>Nada mexido depois de encerrar.</div>}
          <div style={{ ...rotulo, marginTop: 16 }}>Deram mais trabalho</div>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {a.maisTrabalhosos.map((x) => {
              const href = linkDoCaso(info.id, x.caso)
              const nome = x.rotulo || x.caso
              return (
                <li key={x.caso} style={{ padding: '4px 0', display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13 }}>
                  <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                    {href ? <a href={href} target="_blank" rel="noreferrer" style={{ color: '#0369A1', fontWeight: 700 }}>{nome}</a> : <strong>{nome}</strong>}
                    {x.fase && <span style={{ color: '#a3a3a3' }}> · {info.visual(x.fase).label}</span>}
                  </span>
                  <span style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{n(x.n)} ações</span>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </div>
  )
}

