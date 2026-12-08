'use client';
// Editar a arte em camadas (26/11/2026, José: "entregar o resultado em camada, de forma que qualquer coisa conseguimos
// editar o post, lá no módulo de marketing mesmo, se não ficar algo extremamente pesado ou contraintuitivo").
// Texto, cor e posição: a prévia redesenha em ~1 s, sem custo. "Nova cena": a IA refaz o fundo (centavos, ~30 s).
// 30/11/2026 (José: "essa tela tá muito foda, mas dá pra deixar mais dinâmica e moderna"): cores em bolinhas grandes,
// modelo com miniatura, parte colorida escolhida tocando nas palavras, ideias prontas de cena e barra "Guardar" que
// só aparece quando algo mudou. Kit "branco limpo".
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { fetchAuth } from '@/lib/auth/client';
import { ESTILOS, ESTILOS_EM_ORDEM, PALETAS, PALETAS_EM_ORDEM, type Camadas, type Estilo } from '@/lib/marketing/robo/paletas';
import { BOM, BORDA, FUNDO, SUP3, T1, bt, campoNP, ic } from './np';
import { diminuir } from './EnviarFoto';

// 08/12/2026 (José: trocar a imagem por uma nossa ou do banco, e o sistema trata sozinho): filtros rápidos do Banco
const FILTROS_FOTO = ['motor', 'oficina', 'equipe Nova', 'trabalho em campo', 'detalhe', 'cabine', 'pneu', 'implemento'];
type FotoBanco = { id: string; url: string; miniatura?: string | null; descricao?: string | null; usada_em?: number | null };

const IDEIAS_CENA = ['Cafezal ao amanhecer, com neblina', 'Lavoura de soja verde, céu azul', 'Pôr do sol no campo', 'Oficina da Nova, ferramentas na bancada', 'Estrada de terra vermelha', 'Pasto com gado ao fundo'];

/** Desenho bem pequeno de cada modelo, para escolher olhando e não lendo. */
function Miniatura({ estilo, cor }: { estilo: Estilo; cor: string }) {
  const base: CSSProperties = { position: 'relative', width: 56, height: 70, borderRadius: 8, overflow: 'hidden', background: 'linear-gradient(160deg, #6b8f5e, #2f4a2a)', flex: 'none' };
  const linha = (top: number, w: number, c = '#fff', h = 5): CSSProperties => ({ position: 'absolute', left: 6, top, width: w, height: h, borderRadius: 2, background: c });
  if (estilo === 'faixa') return (
    <span style={base}><span style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 30, background: '#1a3d2b' }} /><span style={linha(8, 34, cor, 6)} /><span style={linha(18, 40)} /></span>
  );
  if (estilo === 'quadro') return (
    <span style={{ ...base, background: '#1a3d2b' }}><span style={{ position: 'absolute', inset: '18px 6px 6px', borderRadius: 4, background: 'linear-gradient(160deg, #6b8f5e, #2f4a2a)' }} /><span style={linha(5, 30, cor, 6)} /></span>
  );
  return <span style={base}><span style={linha(8, 34, cor, 6)} /><span style={linha(18, 40)} /></span>;
}

export default function EditarArte({ postId, arte, atual, podeEditar, onSalvo, semImagem, onPrevia }: {
  postId: string; arte: Camadas; atual?: string; podeEditar: boolean;
  onSalvo: (pecas: { feed: string; vertical: string; video?: string }, arte: Camadas) => void;
  /** 04/12/2026 (José: "no lugar de aparecer esses dois, mostra só a arte no celular"): a prévia vai para o celular */
  semImagem?: boolean; onPrevia?: (p: { url: string | null; carregando: boolean }) => void;
}) {
  const [c, setC] = useState<Camadas>(arte);
  const [previa, setPrevia] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [ocupado, setOcupado] = useState<'' | 'salvar' | 'cena'>('');
  const [pedido, setPedido] = useState('');
  const [banco, setBanco] = useState<{ filtro: string; fotos: FotoBanco[] | null } | null>(null);
  const arquivo = useRef<HTMLInputElement>(null);
  async function abrirBanco(filtro: string) {
    setBanco({ filtro, fotos: null });
    const r = await fetchAuth(`/api/marketing/fotos?etiqueta=${encodeURIComponent(filtro)}`);
    const j = await r.json().catch(() => ({}));
    setBanco({ filtro, fotos: ((j.fotos || []) as FotoBanco[]).slice(0, 24) });
  }
  async function mandarDoCelular(arq: File) {
    setOcupado('cena'); setMsg('');
    const fd = new FormData(); fd.append('arquivo', await diminuir(arq), arq.name || 'foto.jpg');
    const r = await fetchAuth('/api/marketing/fotos', { method: 'POST', body: fd });
    const j = await r.json().catch(() => ({}));
    const id = (j.fotos?.[0] as { id?: string } | undefined)?.id;
    if (!r.ok || !id) { setOcupado(''); setMsg(j.erro || 'Não consegui receber a foto.'); return; }
    await enviar({ trocarFoto: id }, 'cena');
  }
  const [msg, setMsg] = useState('');
  const [inicioToque, setInicioToque] = useState<number | null>(null);
  const ultima = useRef(0);
  const mudou = JSON.stringify(c) !== JSON.stringify(arte);
  const estilo = c.estilo || 'cena';
  useEffect(() => { onPrevia?.({ url: mudou ? previa : null, carregando: carregando || ocupado === 'cena' }); }, [mudou, previa, carregando, ocupado, onPrevia]);

  // prévia: espera parar de digitar (0,6 s) e redesenha no servidor
  useEffect(() => {
    if (!mudou) return;
    const n = ++ultima.current;
    const t = setTimeout(async () => {
      setCarregando(true);
      const r = await fetchAuth('/api/marketing/posts/arte', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: postId, camadas: c, previa: true }) });
      if (n !== ultima.current) return;
      setCarregando(false);
      if (!r.ok) { const j = await r.json().catch(() => ({})); setMsg(j.erro || 'Não consegui desenhar a prévia.'); return; }
      const url = URL.createObjectURL(await r.blob());
      setPrevia((antes) => { if (antes) URL.revokeObjectURL(antes); return url; });
    }, 600);
    return () => clearTimeout(t);
  }, [c, mudou, postId]);

  async function enviar(corpo: Record<string, unknown>, tipo: 'salvar' | 'cena') {
    setOcupado(tipo); setMsg('');
    const r = await fetchAuth('/api/marketing/posts/arte', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: postId, camadas: c, ...corpo }) });
    const j = await r.json().catch(() => ({}));
    setOcupado('');
    if (!r.ok || !j.ok) { setMsg(j.erro || 'Não deu certo.'); return; }
    setC(j.arte); setPrevia(null); setPedido('');
    onSalvo(j.pecas, j.arte);
    setBanco(null);
    setMsg(j.aviso || (corpo.trocarFoto ? 'Foto trocada e tratada. Arte refeita.' : tipo === 'cena' ? 'Cena nova pronta. Arte refeita.' : 'Arte guardada.'));
  }

  const muda = <K extends keyof Camadas>(k: K, v: Camadas[K]) => setC((x) => ({ ...x, [k]: v }));
  const rot: CSSProperties = { display: 'grid', gap: 6, fontSize: 13, color: T1 };
  const titulo = (t: string, extra?: string) => <span style={{ fontSize: 15, fontWeight: 600, color: T1 }}>{t}{extra && <span style={{ fontWeight: 400, fontSize: 13, color: T1 }}> · {extra}</span>}</span>;
  const erroMsg = /não|erro|Rode/i.test(msg);

  // parte colorida: toque na 1ª e na última palavra (ou só numa)
  const palavras = c.frase.split(/\s+/).filter(Boolean);
  const marcadas = (() => {
    if (!c.destaque) return new Set<number>();
    const alvo = c.destaque.split(/\s+/).filter(Boolean);
    for (let i = 0; i + alvo.length <= palavras.length; i++) if (alvo.every((w, k) => palavras[i + k] === w)) return new Set(alvo.map((_, k) => i + k));
    return new Set<number>();
  })();
  const tocarPalavra = (i: number) => {
    if (!podeEditar) return;
    if (inicioToque === null) { setInicioToque(i); muda('destaque', palavras[i]); return; }
    const [a, b] = inicioToque <= i ? [inicioToque, i] : [i, inicioToque];
    muda('destaque', palavras.slice(a, b + 1).join(' ')); setInicioToque(null);
  };

  return (
    <div style={{ display: 'grid', gap: 20, alignItems: 'start' }}>{/* 01/12/2026 (José): os controles ficam embaixo da imagem */}
      {/* prévia (fica parada enquanto rola as opções) */}
      {!semImagem && <div style={{ display: 'grid', gap: 8, width: '100%', maxWidth: 440, justifySelf: 'center' }}>
        <div style={{ position: 'relative', borderRadius: 16, overflow: 'hidden', border: `1px solid ${BORDA}`, aspectRatio: '4 / 5', background: '#111', maxWidth: '100%', boxShadow: '0 8px 24px rgba(17,17,19,.10)' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={(mudou && previa) || atual || undefined} alt="Prévia da arte" style={{ width: '100%', height: '100%', objectFit: 'cover', display: previa || atual ? 'block' : 'none', transition: 'opacity .2s', opacity: carregando ? 0.6 : 1 }} />
          {(carregando || ocupado === 'cena') && (
            <span style={{ position: 'absolute', left: 12, bottom: 12, display: 'inline-flex', gap: 8, alignItems: 'center', background: 'rgba(17,17,19,.75)', color: '#fff', fontSize: 13, padding: '6px 12px', borderRadius: 999 }}>
              <i className="fa-solid fa-spinner fa-spin" /> {ocupado === 'cena' ? 'A IA está montando a cena nova (uns 30 s)…' : 'Desenhando…'}
            </span>
          )}
          <span style={{ position: 'absolute', left: 12, top: 12, fontSize: 13, fontWeight: 600, padding: '3px 10px', borderRadius: 999, background: mudou ? 'var(--nt-atencao-suave, #FDF3E1)' : 'rgba(255,255,255,.9)', color: mudou ? 'var(--nt-atencao, #B7791F)' : T1 }}>
            {mudou ? 'Prévia, ainda não guardada' : 'Arte atual'}
          </span>
        </div>
      </div>}
      {semImagem && mudou && <span style={{ fontSize: 13, color: 'var(--nt-atencao, #B7791F)' }}>{carregando ? 'Desenhando a prévia no celular…' : 'A prévia no celular ainda não está guardada. Toque em Guardar para valer.'}</span>}

      {/* camadas */}
      <div style={{ display: 'grid', gap: 22 }}>
        {/* textos */}
        <section style={{ display: 'grid', gap: 12 }}>
          {titulo('Textos da arte')}
          <label style={rot}>Título (grande)
            <input style={{ ...campoNP, fontSize: 17, fontWeight: 600 }} value={c.titulo} maxLength={60} disabled={!podeEditar} onChange={(e) => muda('titulo', e.target.value)} />
          </label>
          <label style={rot}>Frase
            <textarea style={{ ...campoNP, minHeight: 64, resize: 'vertical' }} value={c.frase} maxLength={140} disabled={!podeEditar} onChange={(e) => muda('frase', e.target.value)} />
          </label>
          {palavras.length > 0 && (
            <div style={{ display: 'grid', gap: 6 }}>
              <span style={{ fontSize: 13, color: T1 }}>Parte colorida · toque na primeira e na última palavra{c.destaque && <button type="button" onClick={() => { muda('destaque', ''); setInicioToque(null); }} style={{ marginLeft: 8, font: 'inherit', fontSize: 13, color: T1, background: 'none', border: 'none', textDecoration: 'underline', cursor: 'pointer', padding: 0 }}>tirar a cor</button>}</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, padding: 10, borderRadius: 10, background: FUNDO, border: `1px solid ${BORDA}` }}>
                {palavras.map((w, i) => {
                  const on = marcadas.has(i), primeira = inicioToque === i;
                  return (
                    <button key={i} type="button" onClick={() => tocarPalavra(i)} disabled={!podeEditar}
                      style={{ font: 'inherit', fontSize: 15, padding: '2px 6px', borderRadius: 6, cursor: 'pointer', border: primeira ? `1px dashed ${T1}` : '1px solid transparent',
                        background: on ? PALETAS[c.paleta].destaque : 'transparent', color: on ? '#111' : T1, fontWeight: on ? 600 : 400, transition: 'background .15s' }}>
                      {w}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          <div style={{ display: 'flex', gap: 10, alignItems: 'end', flexWrap: 'wrap' }}>
            <label style={{ ...rot, flex: '1 1 170px' }}>Data comemorativa (linha de cima)
              <input style={campoNP} value={c.data?.nome || ''} placeholder="sem data" maxLength={40} disabled={!podeEditar}
                onChange={(e) => muda('data', e.target.value ? { dia: c.data?.dia || '', nome: e.target.value } : null)} />
            </label>
            <label style={{ ...rot, flex: '0 0 100px' }}>Dia
              <input style={campoNP} value={c.data?.dia || ''} placeholder="05/12" maxLength={5} disabled={!podeEditar || !c.data}
                onChange={(e) => muda('data', c.data ? { ...c.data, dia: e.target.value } : null)} />
            </label>
          </div>
        </section>

        {/* cores */}
        <section style={{ display: 'grid', gap: 10 }}>
          {titulo('Cor do texto', PALETAS[c.paleta].nome)}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            {PALETAS_EM_ORDEM.map((p) => {
              const on = c.paleta === p;
              return (
                <button key={p} type="button" disabled={!podeEditar} onClick={() => muda('paleta', p)} title={PALETAS[p].nome} aria-pressed={on}
                  style={{ display: 'grid', justifyItems: 'center', gap: 6, font: 'inherit', fontSize: 13, color: T1, fontWeight: on ? 600 : 400, background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
                  <span style={{ width: 44, height: 44, borderRadius: '50%', display: 'grid', placeItems: 'center', background: `conic-gradient(${PALETAS[p].t1} 0 50%, ${PALETAS[p].destaque} 50% 75%, #1f2328 75%)`,
                    boxShadow: on ? `0 0 0 3px ${FUNDO}, 0 0 0 5px ${T1}` : `inset 0 0 0 1px rgba(0,0,0,.15)`, transition: 'box-shadow .15s, transform .15s', transform: on ? 'scale(1.05)' : 'none' }}>
                    {on && <i className="fa-solid fa-check" style={{ color: '#fff', textShadow: '0 1px 2px rgba(0,0,0,.6)' }} />}
                  </span>
                  {PALETAS[p].nome}
                </button>
              );
            })}
          </div>
        </section>

        {/* modelo */}
        <section style={{ display: 'grid', gap: 10 }}>
          {titulo('Modelo da arte')}
          <div style={{ display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
            {ESTILOS_EM_ORDEM.map((e) => {
              const on = estilo === e;
              return (
                <button key={e} type="button" disabled={!podeEditar} onClick={() => muda('estilo', e)} aria-pressed={on}
                  style={{ display: 'flex', gap: 10, alignItems: 'center', padding: 10, borderRadius: 12, cursor: 'pointer', font: 'inherit', textAlign: 'left', color: T1, background: FUNDO,
                    border: `1px solid ${on ? T1 : BORDA}`, boxShadow: on ? `0 0 0 1px ${T1}` : 'none' }}>
                  <Miniatura estilo={e} cor={PALETAS[c.paleta].t1} />
                  <span style={{ display: 'grid', gap: 2 }}>
                    <span style={{ fontSize: 15, fontWeight: on ? 600 : 400 }}>{ESTILOS[e]}</span>
                    <span style={{ fontSize: 13, color: T1 }}>{e === 'cena' ? 'texto sobre a foto' : e === 'faixa' ? 'faixa de cor em cima' : 'foto emoldurada'}</span>
                  </span>
                </button>
              );
            })}
          </div>
          {estilo === 'cena' && (
            <span style={{ display: 'inline-flex', gap: 2, padding: 4, borderRadius: 999, background: FUNDO, border: `1px solid ${BORDA}`, justifySelf: 'start' }}>
              {(['alto', 'baixo'] as const).map((p) => {
                const on = c.posicao === p;
                return (
                  <button key={p} type="button" disabled={!podeEditar} onClick={() => muda('posicao', p)} aria-pressed={on}
                    style={{ font: 'inherit', fontSize: 15, minHeight: 40, padding: '0 16px', borderRadius: 999, border: 'none', cursor: 'pointer', background: on ? FUNDO : 'transparent', color: T1, fontWeight: on ? 600 : 400, boxShadow: on ? '0 1px 3px rgba(17,17,19,.12)' : 'none' }}>
                    {ic(p === 'alto' ? 'fa-arrow-up' : 'fa-arrow-down')} Texto {p === 'alto' ? 'em cima' : 'embaixo'}
                  </button>
                );
              })}
            </span>
          )}
        </section>

        {/* 08/12/2026: trocar a foto (nossa ou do Banco); o sistema trata luz, cor e nitidez e refaz a arte */}
        {podeEditar && (
          <section style={{ display: 'grid', gap: 10, padding: 16, borderRadius: 16, background: FUNDO, border: `1px solid ${BORDA}` }}>
            {titulo('Trocar a foto', 'o sistema arruma luz, cor e nitidez sozinho; não inventa nada')}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button type="button" style={bt(T1, true)} disabled={!!ocupado} onClick={() => arquivo.current?.click()}>
                {ic(ocupado === 'cena' ? 'fa-spinner fa-spin' : 'fa-camera')} {ocupado === 'cena' ? 'Tratando a foto…' : 'Mandar foto nossa'}
              </button>
              <input ref={arquivo} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { const a = e.target.files?.[0]; e.target.value = ''; if (a) mandarDoCelular(a); }} />
              <button type="button" style={bt(T1)} disabled={!!ocupado} onClick={() => (banco ? setBanco(null) : abrirBanco(FILTROS_FOTO[0]))}>
                {ic('fa-images')} {banco ? 'Fechar o Banco' : 'Escolher do Banco de fotos'}
              </button>
            </div>
            {banco && (
              <div style={{ display: 'grid', gap: 8 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {FILTROS_FOTO.map((f) => (
                    <button key={f} type="button" onClick={() => abrirBanco(f)}
                      style={{ font: 'inherit', fontSize: 13, padding: '6px 12px', borderRadius: 999, cursor: 'pointer', border: `1px solid ${banco.filtro === f ? T1 : BORDA}`, background: banco.filtro === f ? '#fff' : 'transparent', color: T1, fontWeight: banco.filtro === f ? 700 : 400 }}>
                      {f}
                    </button>
                  ))}
                </div>
                {banco.fotos === null ? <span style={{ fontSize: 13, color: T1 }}>{ic('fa-spinner fa-spin')} Carregando…</span>
                  : !banco.fotos.length ? <span style={{ fontSize: 13, color: T1 }}>Nenhuma foto com “{banco.filtro}” no Banco ainda.</span>
                  : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))', gap: 6 }}>
                      {banco.fotos.map((f) => (
                        <button key={f.id} type="button" disabled={!!ocupado} title={f.descricao || ''} onClick={() => enviar({ trocarFoto: f.id }, 'cena')}
                          style={{ position: 'relative', padding: 0, border: `2px solid ${c.foto_id === f.id ? BOM : 'transparent'}`, borderRadius: 10, overflow: 'hidden', cursor: 'pointer', aspectRatio: '1', background: '#eee' }}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={f.miniatura || f.url} alt={f.descricao || 'foto do banco'} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                          {!!f.usada_em && <span style={{ position: 'absolute', right: 4, bottom: 4, fontSize: 11, fontWeight: 700, padding: '1px 6px', borderRadius: 99, background: 'rgba(0,0,0,.65)', color: '#fff' }}>{f.usada_em}×</span>}
                        </button>
                      ))}
                    </div>
                  )}
                <span style={{ fontSize: 12.5, color: T1 }}>O número no canto é quantas vezes a foto já saiu em post. Prefira as que ainda não saíram.</span>
              </div>
            )}
          </section>
        )}

        {/* nova cena (IA da OpenAI): só quando MARKETING_CENA_IA estiver ligada; hoje fica guardada */}
        {podeEditar && false && (
          <section style={{ display: 'grid', gap: 10, padding: 16, borderRadius: 16, background: FUNDO, border: `1px solid ${BORDA}` }}>
            {titulo('Trocar a imagem de fundo', 'a IA refaz o cenário com o mesmo trator, ~30 s')}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {IDEIAS_CENA.map((t) => (
                <button key={t} type="button" onClick={() => setPedido(t)}
                  style={{ font: 'inherit', fontSize: 13, padding: '6px 12px', borderRadius: 999, cursor: 'pointer', border: `1px solid ${pedido === t ? T1 : BORDA}`, background: pedido === t ? FUNDO : 'transparent', color: T1 }}>
                  {t}
                </button>
              ))}
            </div>
            <textarea style={{ ...campoNP, minHeight: 56, background: FUNDO }} value={pedido} maxLength={600} placeholder="Ou descreva do seu jeito. Em branco, repete a ideia da cena atual." onChange={(e) => setPedido(e.target.value)} />
            <button type="button" style={{ ...bt(T1), justifySelf: 'start', background: FUNDO }} disabled={!!ocupado} onClick={() => enviar({ novaCena: true, pedido }, 'cena')}>
              {ic('fa-wand-magic-sparkles')} {ocupado === 'cena' ? 'Montando…' : 'Gerar nova cena'}
            </button>
          </section>
        )}

        {msg && (
          <span style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, padding: '8px 12px', borderRadius: 10, background: erroMsg ? 'var(--nt-marca-suave, #FDECEC)' : 'var(--nt-bom-suave, #E7F4EC)', color: erroMsg ? 'var(--nt-marca-texto, #A11A1F)' : BOM }}>
            {ic(erroMsg ? 'fa-circle-exclamation' : 'fa-circle-check')} {msg}
          </span>
        )}

        {/* guardar: só aparece quando mudou algo */}
        {podeEditar && mudou && (
          <div className="np-entra" style={{ position: 'sticky', bottom: 96, zIndex: 2, display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', padding: 12, borderRadius: 16, background: FUNDO, border: `1px solid ${SUP3}`, boxShadow: '0 8px 24px rgba(17,17,19,.12)' }}>
            <span style={{ fontSize: 13, color: T1, flex: '1 1 160px' }}>Você mudou a arte. Guardar refaz o feed e o em pé.</span>
            <button type="button" style={bt(T1)} disabled={!!ocupado} onClick={() => { setC(arte); setMsg(''); setInicioToque(null); }}>{ic('fa-rotate-left')} Desfazer</button>
            <button type="button" style={bt(BOM, true)} disabled={!!ocupado} onClick={() => enviar({}, 'salvar')}>{ic('fa-check')} {ocupado === 'salvar' ? 'Gerando feed e em pé…' : 'Guardar arte'}</button>
          </div>
        )}
      </div>
    </div>
  );
}
