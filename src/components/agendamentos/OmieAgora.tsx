'use client'
// Faixa "Omie agora" da tela /agendamentos: situação de cada chave (livre/bloqueada),
// chamadas do último minuto, fila por prioridade, o que está rodando e o que vem.
// 30/11/2026 (José): estilo New Portal, texto escuro (sem cinza), barra de uso que anda com o minuto.
import { Activity, Ban, Clock, Loader2 } from 'lucide-react'
import type { Painel } from './tipos'
import { horaSP, tempoRelativo } from './tipos'

const LIMITE_MIN = 240

export default function OmieAgora({ painel }: { painel: Painel }) {
  const { porta, motor, agendamentos } = painel

  // contas que apareceram na porta (consumo ou bloqueio) — NOVA/CASTRO no uso normal
  const contas = Array.from(new Set([
    ...porta.ultimoMinuto.map((l) => l.conta),
    ...porta.ultimaHora.map((l) => l.conta),
    ...porta.bloqueios.map((b) => b.conta),
  ])).sort()

  const nome = (chave: string) => agendamentos.find((a) => a.chave === chave)?.nome ?? chave
  const proximos = agendamentos
    .filter((a) => a.ativo && a.proxima && !a.rodandoAgora)
    .sort((a, b) => new Date(a.proxima!).getTime() - new Date(b.proxima!).getTime())
    .slice(0, 6)

  return (
    <section className="oa">
      <style>{CSS}</style>
      <div className="oa-topo">
        <span className="oa-ic"><Activity size={18} /></span>
        <h3>Omie agora</h3>
        <span className="oa-sub">
          Fila: {porta.fila.pessoa} de pessoas, {porta.fila.rapido} rápidos, {porta.fila.pesado} pesados
          {porta.coordenacao?.ativa && (
            <> · servidor {porta.coordenacao.papel}{porta.coordenacao.ipSaida ? ` (IP ${porta.coordenacao.ipSaida})` : ''}, coordenado com o {porta.coordenacao.papel === 'web' ? 'worker' : 'web'}
              {porta.coordenacao.esperandoVaga > 0 && <> · {porta.coordenacao.esperandoVaga} gravação(ões) esperando a vez</>}
            </>
          )}
        </span>
      </div>
      {porta.coordenacao?.ultimoErro && (
        <p className="oa-alerta">
          Coordenação com o outro servidor falhou ({porta.coordenacao.ultimoErro.msg}). Seguindo só com a fila deste servidor.
          {/omie_|schema cache|does not exist/i.test(porta.coordenacao.ultimoErro.msg) && <> Falta aplicar sql/omie-coordenacao.sql.</>}
        </p>
      )}

      {contas.length === 0 && <p className="oa-txt">Nenhuma chamada à Omie neste servidor na última hora.</p>}
      <div className="oa-contas">
        {contas.map((conta) => {
          const min = porta.ultimoMinuto.filter((l) => l.conta === conta)
          const chamadas = min.reduce((s, l) => s + l.ok + l.erro + l.incerto, 0)
          const erros = min.reduce((s, l) => s + l.erro + l.incerto, 0)
          const hora = porta.ultimaHora.filter((l) => l.conta === conta).reduce((s, l) => s + l.ok + l.erro + l.incerto, 0)
          const bloq = porta.bloqueios.filter((b) => b.conta === conta)
          const emVoo = porta.emVoo.find((e) => e.conta === conta)?.chamadas ?? 0
          const uso = Math.min(100, Math.round((chamadas / LIMITE_MIN) * 100))
          const corUso = uso >= 80 ? '#dc2626' : uso >= 50 ? '#d97706' : 'var(--tx)'
          return (
            <div key={conta} className="oa-conta">
              <span className="oa-nome">{conta}</span>
              {bloq.length
                ? <span className="oa-pil" style={{ '--c': '#dc2626' } as React.CSSProperties}><Ban size={13} /> Bloqueada {bloq.map((b) => `${b.metodo} até ${horaSP(b.ate)}`).join(' · ')}</span>
                : <span className="oa-pil" style={{ '--c': '#16a34a' } as React.CSSProperties}><i className="oa-ponto" /> livre</span>}
              <div className="oa-uso" title={`${chamadas} de ${LIMITE_MIN} por método no último minuto`}>
                <div className="oa-barra"><i style={{ width: `${Math.max(uso, 1)}%`, background: corUso }} /></div>
                <span><b>{chamadas}</b> chamadas no último minuto (limite {LIMITE_MIN} por método)</span>
              </div>
              <span className="oa-num">{hora} na última hora</span>
              {emVoo > 0 && <span className="oa-pil" style={{ '--c': 'var(--tx)' } as React.CSSProperties}>{emVoo} em andamento</span>}
              {erros > 0 && <span className="oa-pil" style={{ '--c': '#dc2626' } as React.CSSProperties}>{erros} com erro</span>}
            </div>
          )
        })}
      </div>

      <div className="oa-pe">
        <div className="oa-linha">
          <span className="oa-rot"><Loader2 size={14} className={motor.rodando.length ? 'oa-gira' : ''} /> Agora</span>
          {motor.rodando.length
            ? motor.rodando.map((r) => <span key={r.chave} className="oa-pil" style={{ '--c': 'var(--tx)' } as React.CSSProperties}><i className="oa-ponto oa-pulsa" />{nome(r.chave)} · {tempoRelativo(r.desde).replace('há ', '')}</span>)
            : <span className="oa-txt">nada rodando</span>}
        </div>
        <div className="oa-linha">
          <span className="oa-rot"><Clock size={14} /> Próximos</span>
          {proximos.length
            ? proximos.map((a) => <span key={a.chave} className="oa-prox"><b>{horaSP(a.proxima)}</b>{a.nome}</span>)
            : <span className="oa-txt">nada agendado</span>}
        </div>
      </div>
    </section>
  )
}

const CSS = `
.oa { --sup: var(--portal-surface, #fefefe); --bd: var(--portal-border, #eaeaec); --tx: var(--portal-text, #111113); --suave: color-mix(in srgb, var(--tx) 4%, var(--sup));
  background: var(--sup); border: 1px solid var(--bd); border-radius: 16px; padding: 16px 18px; display: grid; gap: 12px; color: var(--tx); min-width: 0 }
.oa-topo { display: flex; align-items: center; gap: 10px; flex-wrap: wrap }
.oa-topo h3 { margin: 0; font-size: 17px; font-weight: 600 }
.oa-ic { width: 32px; height: 32px; border-radius: 9px; display: grid; place-items: center; flex: none; background: var(--suave); border: 1px solid var(--bd) }
.oa-sub, .oa-txt { font-size: 13px; color: var(--tx) }
.oa-txt { margin: 0 }
.oa-alerta { margin: 0; font-size: 13px; background: var(--suave); border: 1px solid var(--bd); border-radius: 10px; padding: 8px 12px }
.oa-contas { display: grid; gap: 8px }
.oa-conta { display: flex; align-items: center; gap: 10px 14px; flex-wrap: wrap; padding: 10px 12px; border-radius: 12px; background: var(--suave); border: 1px solid var(--bd) }
.oa-nome { font-weight: 600; font-size: 14.5px; min-width: 70px }
.oa-pil { display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px; border-radius: 999px; font-size: 13px; white-space: nowrap; border: 1px solid var(--bd); background: var(--sup) }
.oa-ponto { width: 8px; height: 8px; border-radius: 50%; background: var(--c); display: inline-block }
.oa-pulsa { animation: oa-pulsa 1.4s ease-in-out infinite }
@keyframes oa-pulsa { 0%,100% { transform: scale(1); opacity: 1 } 50% { transform: scale(1.5); opacity: .5 } }
.oa-uso { display: grid; gap: 4px; flex: 1; min-width: min(240px, 100%); font-size: 13px }
.oa-uso b { font-weight: 600; font-variant-numeric: tabular-nums }
.oa-barra { height: 8px; border-radius: 999px; background: var(--bd); overflow: hidden }
.oa-barra i { display: block; height: 100%; border-radius: 999px; transition: width .6s cubic-bezier(.2,.7,.2,1), background .3s }
.oa-num { font-size: 13px; font-variant-numeric: tabular-nums }
.oa-pe { display: grid; gap: 8px; padding-top: 10px; border-top: 1px solid var(--bd) }
.oa-linha { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 13px }
.oa-rot { display: inline-flex; align-items: center; gap: 6px; font-weight: 600; min-width: 90px }
.oa-prox { display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px 3px 4px; border-radius: 999px; border: 1px solid var(--bd); background: var(--sup) }
.oa-prox b { font-weight: 600; padding: 1px 7px; border-radius: 999px; background: var(--tx); color: var(--sup); font-variant-numeric: tabular-nums }
.oa-gira { animation: oa-gira 1s linear infinite } @keyframes oa-gira { to { transform: rotate(360deg) } }
@media (prefers-reduced-motion: reduce) { .oa * { animation: none !important; transition: none !important } }
`
