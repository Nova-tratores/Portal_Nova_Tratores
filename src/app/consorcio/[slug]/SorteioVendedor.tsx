'use client';
/* eslint-disable @typescript-eslint/no-explicit-any */
// ABA SORTEIO da página do vendedor (30/11/2026, José: "o vendedor finaliza a coleta de leads e numa aba nova
// faz uma animação com todos os clientes e sorteia quem ganhou" — o prêmio é uma cafeteira).
//
// 1) "Finalizar coleta de leads": a ficha para de aceitar cliente (dá para reabrir).
// 2) "Abrir o sorteio": tela cheia com TODOS os participantes no fundo; a fita de nomes gira e para no ganhador.
//    Quem escolhe é o BANCO (consorcio_sortear), antes da animação começar: a animação só mostra o resultado.
// 3) Ganhador não está no estande? "Ausente" e sorteia de novo (quem já saiu não sai outra vez).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { authHeaders } from '@/lib/auth/client';
import { numeroSorte } from '@/lib/consorcio/conta';

type Part = { id?: string; numero: number; nome: string; cidade?: string | null };
type Giro = { id: number; inscricao_id: string; numero: number; nome: string; situacao: 'valido' | 'ausente'; sorteado_por?: string; sorteado_em: string; cidade?: string | null };

/** "Maria Aparecida Souza" → "Maria S." (no telão, todo mundo vê) */
const curto = (n: string) => { const p = String(n || '').trim().split(/\s+/); return p.length > 1 ? `${p[0]} ${p[p.length - 1][0]}.` : p[0] || ''; };

/** Quem conversa com o servidor. A tela de teste (/consorcio/teste-sorteio) troca por um falso, com leads inventados. */
export type ApiSorteio = (slug: string, metodo: 'GET' | 'POST' | 'PATCH', corpo?: any) => Promise<any>;

async function chamarDeVerdade(slug: string, metodo: 'GET' | 'POST' | 'PATCH', corpo?: any) {
  // 03/12: sorteio aberto sem login — quem apertou = o vendedor escolhido neste aparelho
  if (metodo === 'POST' && corpo) {
    try { corpo = { ...corpo, por: localStorage.getItem('cs-vendedor-escolhido') || undefined }; } catch { /* ok */ }
  }
  const r = await fetch(`/api/consorcio/${encodeURIComponent(slug)}/sorteio`, {
    method: metodo, cache: 'no-store',
    headers: { ...(corpo ? { 'Content-Type': 'application/json' } : {}), ...(await authHeaders()) },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Sem conexão. Tente de novo.');
  return j;
}

export default function SorteioVendedor({ slug, ev, ativo, setAtivo, api: chamar = chamarDeVerdade }: { slug: string; ev: any; ativo: boolean; setAtivo: (v: boolean) => void; api?: ApiSorteio }) {
  const [participantes, setParticipantes] = useState<Part[]>([]);
  const [giros, setGiros] = useState<Giro[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [telao, setTelao] = useState(false);

  const carregar = useCallback(async () => {
    try {
      const j = await chamar(slug, 'GET');
      setParticipantes(j.participantes || []); setGiros(j.giros || []); setAtivo(!!j.ativo); setErro(null);
    } catch (e: any) { setErro(e.message); }
    finally { setCarregando(false); }
  }, [slug, setAtivo, chamar]);
  useEffect(() => { carregar(); }, [carregar]);

  const jaSairam = useMemo(() => new Set(giros.map((g) => g.inscricao_id)), [giros]);
  const restantes = participantes.filter((p) => !jaSairam.has(p.id || '')).length;
  const premio = ev.premio || 'o prêmio';

  async function mudarColeta(acao: 'finalizar' | 'reabrir') {
    if (acao === 'finalizar') {
      let naFila = 0;
      try { naFila = JSON.parse(localStorage.getItem(`cs-fila-${slug}`) || '[]').length; } catch { /* ok */ }
      const aviso = naFila
        ? `ATENÇÃO: ${naFila} ficha(s) deste aparelho ainda não subiram (sem internet). Se finalizar agora, elas ficam fora do sorteio.\n\nFinalizar mesmo assim?`
        : 'Finalizar a coleta de leads? A ficha para de aceitar clientes novos (dá para reabrir depois).';
      if (!confirm(aviso)) return;
    }
    setOcupado(true);
    try { const j = await chamar(slug, 'POST', { acao }); setAtivo(!!j.ativo); await carregar(); }
    catch (e: any) { alert(e.message); }
    finally { setOcupado(false); }
  }

  async function marcar(g: Giro) {
    try { await chamar(slug, 'PATCH', { sorteio_id: g.id, situacao: g.situacao === 'ausente' ? 'valido' : 'ausente' }); await carregar(); }
    catch (e: any) { alert(e.message); }
  }

  if (carregando) return <div className="cs-sv-card">Carregando…</div>;

  return (
    <div className="cs-sv">
      <style>{CSS}</style>
      {erro && <div className="cs-erro">{erro}</div>}

      <div className="cs-sv-card">
        <span className="cs-sv-rot">Sorteio</span>
        <h2 className="cs-sv-premio">{ev.premio || 'Prêmio do estande'}</h2>
        <div className="cs-sv-nums">
          <div><b>{participantes.length}</b><span>participantes</span></div>
          <div><b>{restantes}</b><span>ainda podem sair</span></div>
        </div>
        <p className={`cs-sv-status ${ativo ? 'aberta' : 'fechada'}`}>
          {ativo ? 'Coleta de leads ABERTA: a ficha ainda aceita clientes.' : 'Coleta de leads FINALIZADA: pronto para sortear.'}
        </p>
        {ativo ? (
          <>
            <button className="cs-btn cs-sv-grande" disabled={ocupado} onClick={() => mudarColeta('finalizar')}>Finalizar coleta de leads</button>
            <small className="cs-sv-ajuda">O sorteio só abre depois de finalizar, para ninguém entrar no meio.</small>
          </>
        ) : (
          <>
            <button className="cs-btn cs-sv-grande" disabled={ocupado || !restantes} onClick={() => setTelao(true)}>Abrir o sorteio</button>
            {!restantes && <small className="cs-sv-ajuda">Não sobrou ninguém para sortear.</small>}
            <button className="cs-sv-link" disabled={ocupado} onClick={() => mudarColeta('reabrir')}>Reabrir a coleta de leads</button>
          </>
        )}
      </div>

      {giros.length > 0 && (
        <div className="cs-sv-card">
          <span className="cs-sv-rot">Resultado</span>
          {giros.map((g, i) => (
            <div key={g.id} className={`cs-sv-giro ${g.situacao}`}>
              <b>{numeroSorte(g.numero)}</b>
              <div><strong>{g.nome}</strong><small>{i + 1}º giro · {new Date(g.sorteado_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}{g.sorteado_por ? ` · ${g.sorteado_por}` : ''}</small></div>
              <button onClick={() => marcar(g)}>{g.situacao === 'ausente' ? 'Voltar a ganhador' : 'Ausente'}</button>
            </div>
          ))}
          <small className="cs-sv-ajuda">Ganhador não está no estande? Toque em “Ausente” e sorteie de novo.</small>
        </div>
      )}

      {telao && (
        <Telao slug={slug} evNome={ev.nome} premio={premio} chamar={chamar}
          participantes={participantes.filter((p) => !jaSairam.has(p.id || ''))}
          fechar={() => { setTelao(false); carregar(); }} />
      )}
    </div>
  );
}

// ── O telão ─────────────────────────────────────────────────────────────────
const DURACAO = 7000;   // ms da fita girando até parar

function Telao({ slug, evNome, premio, participantes, fechar, chamar }: { slug: string; evNome: string; premio: string; participantes: Part[]; fechar: () => void; chamar: ApiSorteio }) {
  const caixa = useRef<HTMLDivElement>(null);
  const [fase, setFase] = useState<'pronto' | 'buscando' | 'girando' | 'revelado'>('pronto');
  const [fita, setFita] = useState<Part[]>([]);
  const [desloca, setDesloca] = useState(false);
  const [ganhador, setGanhador] = useState<Giro | null>(null);
  const [aceso, setAceso] = useState(-1);
  const [erro, setErro] = useState<string | null>(null);
  const [fora, setFora] = useState<Set<string>>(new Set());   // quem já saiu NESTE telão (giros seguidos)
  const pool = participantes.filter((p) => !fora.has(p.id || ''));

  useEffect(() => {
    caixa.current?.requestFullscreen?.().catch(() => { /* sem tela cheia: segue na janela */ });
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') sair(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // enquanto gira, os nomes do fundo vão acendendo um a um
  useEffect(() => {
    if (fase !== 'girando' && fase !== 'buscando') return;
    const t = setInterval(() => setAceso(Math.floor(Math.random() * participantes.length)), 110);
    return () => clearInterval(t);
  }, [fase, participantes.length]);

  function sair() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    fechar();
  }

  async function girar() {
    if (!pool.length) return;
    setErro(null); setGanhador(null); setDesloca(false); setFase('buscando');
    let g: Giro;
    try { g = (await chamar(slug, 'POST', { acao: 'sortear' })).sorteio; }
    catch (e: any) { setErro(e.message); setFase('pronto'); return; }
    // a fita: muitos nomes ao acaso e, no fim, o ganhador que o banco escolheu
    const n = Math.min(70, Math.max(30, pool.length * 3));
    const lista: Part[] = Array.from({ length: n - 1 }, () => pool[Math.floor(Math.random() * pool.length)]);
    lista.push({ id: g.inscricao_id, numero: g.numero, nome: g.nome, cidade: g.cidade });
    setFita(lista); setFase('girando');
    requestAnimationFrame(() => requestAnimationFrame(() => setDesloca(true)));
    setTimeout(() => {
      setGanhador(g);
      setAceso(participantes.findIndex((p) => p.id === g.inscricao_id));
      setFora((s) => new Set(s).add(g.inscricao_id));
      setFase('revelado');
    }, DURACAO + 250);
  }

  return (
    <div ref={caixa} className="cs-sv-telao">
      <style>{CSS}</style>
      {/* o fundo: todos os clientes que estão concorrendo */}
      <div className="cs-sv-mural" aria-hidden="true">
        {participantes.map((p, i) => (
          <span key={p.id || i} className={i === aceso ? (fase === 'revelado' ? 'ganhou' : 'aceso') : ''}>
            <b>{numeroSorte(p.numero)}</b> {curto(p.nome)}
          </span>
        ))}
      </div>

      <button className="cs-sv-fechar" onClick={sair}>Fechar (Esc)</button>

      <div className="cs-sv-centro">
        <div className="cs-sv-topo">Consórcio Mahindra · {evNome}</div>
        <div className="cs-sv-titulo">Sorteio de {premio}</div>

        {fase === 'revelado' && ganhador ? (
          <div className="cs-sv-revela" key={ganhador.id}>
            <div className="cs-sv-ganhou">Ganhou!</div>
            <div className="cs-sv-num">{numeroSorte(ganhador.numero)}</div>
            <div className="cs-sv-nome">{ganhador.nome}</div>
            {ganhador.cidade && <div className="cs-sv-cidade">{ganhador.cidade}</div>}
          </div>
        ) : (
          <div className="cs-sv-janela">
            {fase === 'girando' ? (
              <div className="cs-sv-fita" style={{
                transform: desloca ? `translateY(-${(fita.length - 1) * 1.3}em)` : 'translateY(0)',
                transition: desloca ? `transform ${DURACAO}ms cubic-bezier(.08,.6,.12,1)` : 'none',
              }}>
                {fita.map((p, i) => <div key={i} className="cs-sv-linha"><b>{numeroSorte(p.numero)}</b>{curto(p.nome)}</div>)}
              </div>
            ) : (
              <div className="cs-sv-linha cs-sv-espera">{fase === 'buscando' ? 'Sorteando…' : `${pool.length} concorrendo`}</div>
            )}
          </div>
        )}

        {erro && <div className="cs-sv-erro">{erro}</div>}

        <button className="cs-sv-girar" onClick={girar} disabled={fase === 'girando' || fase === 'buscando' || !pool.length}>
          {fase === 'girando' || fase === 'buscando' ? 'Sorteando…' : fase === 'revelado' ? (pool.length ? 'Sortear outro' : 'Acabaram os participantes') : 'SORTEAR'}
        </button>
        <div className="cs-sv-rodape">{participantes.length} participantes · sorteio feito no servidor e registrado</div>
      </div>

      {fase === 'revelado' && (
        <div className="cs-sv-confete" aria-hidden="true">
          {Array.from({ length: 80 }, (_, i) => (
            <i key={i} style={{
              left: `${(i * 37) % 100}%`,
              background: ['#E31837', '#E5B94E', '#fff', '#F4D58D'][i % 4],
              animationDelay: `${(i % 20) * 0.08}s`,
              animationDuration: `${2.6 + (i % 7) * 0.25}s`,
              transform: `rotate(${i * 23}deg)`,
            }} />
          ))}
        </div>
      )}
    </div>
  );
}

const CSS = `
.cs-sv{max-width:560px;margin:0 auto;display:flex;flex-direction:column;gap:12px}
.cs-sv-card{background:#fff;border-radius:16px;padding:20px 18px;display:flex;flex-direction:column;gap:10px}
.cs-sv-rot{font-size:.8rem;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:var(--aco)}
.cs-sv-premio{margin:0;font-family:var(--titulo);text-transform:uppercase;font-size:clamp(1.3rem,1rem + 1.5vw,1.8rem);color:var(--preto);line-height:1.1}
.cs-sv-nums{display:flex;gap:10px}
.cs-sv-nums div{flex:1;background:#F2F2F3;border-radius:12px;padding:10px 12px;display:flex;flex-direction:column}
.cs-sv-nums b{font-family:var(--titulo);font-size:2rem;line-height:1.1;color:var(--vermelho)}
.cs-sv-nums span{font-size:.85rem;color:var(--aco)}
.cs-sv-status{margin:0;font-weight:700;font-size:.95rem;border-radius:10px;padding:10px 12px}
.cs-sv-status.aberta{background:#FFF7E0;color:#7a5a0c}
.cs-sv-status.fechada{background:#E7F5EC;color:#1d6b35}
.cs-sv-grande{width:100%;min-height:58px;font-size:1.1rem}
.cs-sv-grande:disabled{opacity:.5;cursor:not-allowed}
.cs-sv-ajuda{color:var(--aco);font-size:.85rem}
.cs-sv-link{appearance:none;border:0;background:none;color:var(--vermelho-esc);font-weight:700;text-decoration:underline;cursor:pointer;padding:8px;font-family:var(--fonte)}
.cs-sv-giro{display:flex;align-items:center;gap:12px;border:1.5px solid var(--borda);border-radius:12px;padding:10px 12px}
.cs-sv-giro > b{font-family:var(--titulo);font-size:1.5rem;color:var(--vermelho)}
.cs-sv-giro div{flex:1;display:flex;flex-direction:column;min-width:0}
.cs-sv-giro small{color:var(--aco);font-size:.8rem}
.cs-sv-giro button{appearance:none;border:1.5px solid var(--borda);background:#fff;border-radius:8px;padding:6px 10px;font-weight:700;cursor:pointer;font-family:var(--fonte)}
.cs-sv-giro.ausente{opacity:.55}
.cs-sv-giro.ausente strong{text-decoration:line-through}

.cs-sv-telao{position:fixed;inset:0;z-index:9999;overflow:hidden;color:#fff;font-family:var(--fonte),system-ui,sans-serif;
  background:radial-gradient(circle at 50% 40%,#8f0b20 0%,#3a0510 55%,#0d0204 100%)}
.cs-sv-mural{position:absolute;inset:0;display:flex;flex-wrap:wrap;align-content:center;justify-content:center;gap:10px 18px;padding:30px;opacity:.9}
.cs-sv-mural span{font-size:clamp(12px,1.3vw,18px);color:rgba(255,255,255,.22);white-space:nowrap;transition:color .15s,transform .15s}
.cs-sv-mural span b{font-weight:800}
.cs-sv-mural span.aceso{color:#E5B94E;transform:scale(1.15)}
.cs-sv-mural span.ganhou{color:#E5B94E;transform:scale(1.4);text-shadow:0 0 18px rgba(229,185,78,.9)}
.cs-sv-fechar{position:absolute;top:14px;right:14px;z-index:3;background:rgba(255,255,255,.12);color:#fff;border:1px solid rgba(255,255,255,.3);border-radius:10px;padding:8px 14px;cursor:pointer}
.cs-sv-centro{position:relative;z-index:2;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:clamp(14px,2.5vh,26px);text-align:center;padding:20px;
  background:radial-gradient(ellipse at center,rgba(13,2,4,.82) 0%,rgba(13,2,4,.55) 45%,transparent 75%)}
.cs-sv-topo{font-size:clamp(13px,1.8vw,22px);letter-spacing:.14em;text-transform:uppercase;opacity:.8}
.cs-sv-titulo{font-family:var(--titulo);text-transform:uppercase;font-size:clamp(24px,4.2vw,58px);line-height:1.05;color:#fff}
.cs-sv-janela{font-size:clamp(34px,7.5vw,104px);height:1.3em;overflow:hidden;min-width:min(90vw,14em);border-top:3px solid #E5B94E;border-bottom:3px solid #E5B94E;
  background:rgba(0,0,0,.35);-webkit-mask-image:linear-gradient(transparent,#000 22%,#000 78%,transparent);mask-image:linear-gradient(transparent,#000 22%,#000 78%,transparent)}
.cs-sv-fita{will-change:transform}
.cs-sv-linha{height:1.3em;line-height:1.3em;display:flex;align-items:center;justify-content:center;gap:.4em;font-weight:800;white-space:nowrap;padding:0 .4em}
.cs-sv-linha b{font-family:var(--titulo);color:#E5B94E}
.cs-sv-espera{font-size:.55em;font-weight:700;opacity:.85}
.cs-sv-revela{display:flex;flex-direction:column;align-items:center;animation:cs-sv-pop .7s ease-out}
.cs-sv-ganhou{font-family:var(--titulo);text-transform:uppercase;font-size:clamp(22px,3.4vw,46px);color:#E5B94E;letter-spacing:.1em}
.cs-sv-num{font-family:var(--titulo);font-size:clamp(110px,22vw,320px);line-height:1;color:#E5B94E;animation:cs-sv-brilho 1.6s ease-in-out infinite .7s}
.cs-sv-nome{font-size:clamp(28px,5vw,72px);font-weight:800;line-height:1.1}
.cs-sv-cidade{font-size:clamp(18px,2.4vw,32px);opacity:.8}
.cs-sv-erro{background:rgba(0,0,0,.45);padding:10px 16px;border-radius:10px}
.cs-sv-girar{font-family:var(--fonte);font-size:clamp(18px,2.2vw,28px);font-weight:800;padding:18px 48px;border-radius:18px;border:0;cursor:pointer;background:#E5B94E;color:#3a0510;box-shadow:0 10px 30px rgba(0,0,0,.45)}
.cs-sv-girar:disabled{opacity:.6;cursor:wait}
.cs-sv-rodape{font-size:13px;opacity:.55}
.cs-sv-confete{position:absolute;inset:0;pointer-events:none;z-index:4;overflow:hidden}
.cs-sv-confete i{position:absolute;top:-20px;width:10px;height:16px;border-radius:2px;animation-name:cs-sv-cai;animation-timing-function:linear;animation-fill-mode:forwards}
@keyframes cs-sv-cai{to{top:110%;transform:rotate(720deg) translateX(40px)}}
@keyframes cs-sv-pop{0%{transform:scale(.5);opacity:0}60%{transform:scale(1.08);opacity:1}100%{transform:scale(1)}}
@keyframes cs-sv-brilho{0%,100%{text-shadow:0 0 30px rgba(229,185,78,.45)}50%{text-shadow:0 0 80px rgba(229,185,78,.95)}}
@media (prefers-reduced-motion:reduce){.cs-sv-fita{transition:none!important}.cs-sv-confete{display:none}}
`;
