'use client';
// 02/12/2026 (José: "conectar o estoque aqui, pra gente sempre conseguir gerar post de cada máquina em estoque").
// Um cartão por modelo do estoque (Omie, via Pátio): foto, dias parada e o post dela. Sem post: "Gerar post" (a IA faz
// texto + arte com a foto real, 1 a 2 min). O robô 'marketing-maquinas-estoque' faz sozinho as que faltam.
// Fotos (José: "que isso?" — sala de estar no lugar do misturador): a IA confere cada foto; "Trocar foto" escolhe outra
// da internet ou manda do celular (vale no portal todo). Sem foto certa, não gera post.
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { fetchAuth } from '@/lib/auth/client';
import { ATENCAO, BOM, BORDA, FUNDO, T1, T2, bt, ic } from './np';
import { erroAmigavel } from '@/lib/marketing/robo/erroAmigavel';

export type Maq = {
  chave: string; nome: string; familia: string; foto: string | null; qtd: number; dias: number; usada: boolean
  fotoOk: boolean | null; fotoMotivo?: string | null
  post: { id: string; titulo: string; status: string; quando: string | null; arte: string | null } | null
  situacao: 'sem_post' | 'sem_foto' | 'com_post' | 'erro' | 'descartado'; erro?: string | null
  tipo?: string | null
  compat?: { culturas_ok: string[]; culturas_proibidas: string[]; cenario: string[]; observacao: string | null; meses: number[]; porte_trator: string | null; confirmado: boolean } | null
};
type Opcao = { miniatura: string; original: string };
type Ger = { id: string; origem: string; referencia_id: string | null; etapa: string; status: string; erro_amigavel: string | null; post_id: string | null };
/** 03/12/2026 (Fase 2): etapas na ordem em que o motor passa por elas. */
const ETAPAS: [string, string][] = [['texto', 'Escrevendo o texto'], ['foto', 'Pegando a foto'], ['cena', 'Montando e conferindo a cena'], ['conferindo', 'Fazendo a arte']];
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export default function MaquinasEstoque({ podeEditar, onAbrir, onGerado, onCriar }: { podeEditar: boolean; onAbrir: (id: string) => void; onGerado: () => void; onCriar?: (chave: string) => void }) {
  const [lista, setLista] = useState<Maq[] | null>(null);
  const [erro, setErro] = useState('');
  const [gerando, setGerando] = useState<Record<string, { id: string; etapa: string; nome: string }>>({});
  const [lavoura, setLavoura] = useState<Maq | null>(null);
  const [culturasAberto, setCulturasAberto] = useState(false);
  const [todas, setTodas] = useState(false);
  const [conferindo, setConferindo] = useState(false);
  const [trocando, setTrocando] = useState<Maq | null>(null);

  const carregar = useCallback(async () => {
    const r = await fetchAuth('/api/marketing/maquinas');
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) { setErro(j.erro || 'Não consegui ler o estoque.'); setLista([]); return; }
    setErro(''); setLista(j.maquinas);
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { carregar(); }, [carregar]);

  // 03/12/2026 (guia do Conteúdo, Fase 1): o resultado sempre aparece num aviso; o erro fica no próprio card
  const [aviso, setAviso] = useState<{ texto: string; ok: boolean; id?: string } | null>(null);
  useEffect(() => { if (!aviso) return; const t = setTimeout(() => setAviso(null), 12000); return () => clearTimeout(t); }, [aviso]);
  // 03/12/2026 (Fase 2): a geração roda em segundo plano no servidor; aqui só acompanha (a cada 4 s) e mostra a etapa.
  // Pode sair da tela: ao voltar, retoma as que ainda estão rodando; o resultado também chega no sino.
  async function gerar(m: Maq, semCena = false) {
    setErro('');
    const r = await fetchAuth('/api/marketing/gerar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ origem: 'estoque', referencia_id: m.chave, pedido: { semCena } }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    if (!r?.ok || !j.ok) { setAviso({ ok: false, texto: `${m.nome}: ${erroAmigavel(j.erro).texto}` }); return; }
    setGerando((g) => ({ ...g, [m.chave]: { id: j.id, etapa: 'fila', nome: m.nome } }));
  }
  useEffect(() => {
    (async () => {
      const r = await fetchAuth('/api/marketing/gerar').catch(() => null);
      const j = r ? await r.json().catch(() => ({})) : {};
      const vivas = ((j.geracoes || []) as Ger[]).filter((x) => x.origem === 'estoque' && ['fila', 'gerando'].includes(x.status) && x.referencia_id);
      if (vivas.length) setGerando((g) => ({ ...Object.fromEntries(vivas.map((x) => [x.referencia_id!, { id: x.id, etapa: x.etapa, nome: x.referencia_id! }])), ...g }));
    })();
  }, []);
  const idsVivos = Object.values(gerando).map((x) => x.id).join(',');
  useEffect(() => {
    if (!idsVivos) return;
    const t = setInterval(async () => {
      const r = await fetchAuth(`/api/marketing/gerar?ids=${idsVivos}`).catch(() => null);
      const j = r ? await r.json().catch(() => ({})) : {};
      if (!j.ok) return;
      let mudou = false;
      setGerando((g) => {
        const novo = { ...g };
        for (const x of (j.geracoes || []) as Ger[]) {
          const chave = Object.keys(novo).find((k) => novo[k].id === x.id);
          if (!chave) continue;
          if (x.status === 'pronto' || x.status === 'erro') {
            const nome = lista?.find((m) => m.chave === chave)?.nome || novo[chave].nome;
            setAviso(x.status === 'pronto' ? { ok: true, texto: `Story da ${nome} pronto`, id: x.post_id || undefined } : { ok: false, texto: `${nome}: ${x.erro_amigavel || 'não saiu'}` });
            delete novo[chave]; mudou = true;
          } else if (novo[chave].etapa !== x.etapa) novo[chave] = { ...novo[chave], etapa: x.etapa };
        }
        return novo;
      });
      if (mudou) { await carregar(); onGerado(); }
    }, 4000);
    return () => clearInterval(t);
  }, [idsVivos, carregar, onGerado, lista]);
  async function conferir() {
    setConferindo(true); setErro('');
    try {
      const r = await fetchAuth('/api/marketing/maquinas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ conferir: true }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) setErro(j.erro || 'Não consegui conferir as fotos.');
      await carregar();
    } finally { setConferindo(false); }
  }

  if (!lista) return <span style={{ fontSize: 13, color: T1 }}>{ic('fa-spinner fa-spin')} Lendo o estoque…</span>;
  const semPost = lista.filter((m) => m.situacao !== 'com_post').length;
  const naoConferidas = lista.filter((m) => m.fotoOk === null).length;
  const semFoto = lista.filter((m) => m.fotoOk === false).length;
  const mostrar = todas ? lista : lista.slice(0, 8);
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      {erro && <span style={{ fontSize: 13, padding: '8px 12px', borderRadius: 10, background: 'var(--nt-marca-suave, #FDECEC)', color: 'var(--nt-marca-texto, #A11A1F)' }}>{erro}</span>}
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <span style={{ fontSize: 13.5, color: T1, flex: '1 1 260px' }}>
          <b style={{ fontWeight: 600 }}>{lista.length}</b> modelos no estoque
          {' · '}{semPost ? <><b style={{ fontWeight: 600, color: ATENCAO }}>{semPost}</b> sem post</> : <span style={{ color: BOM }}>{ic('fa-circle-check')} todos com post</span>}
          {semFoto > 0 && <> · <b style={{ fontWeight: 600, color: ATENCAO }}>{semFoto}</b> sem foto certa</>}
          {naoConferidas > 0 && <> · {naoConferidas} foto(s) a conferir</>}
        </span>
        {podeEditar && <button type="button" style={bt(T1)} onClick={() => setCulturasAberto(true)}>{ic('fa-wheat-awn')}Culturas da região</button>}
        {podeEditar && naoConferidas > 0 && (
          <button type="button" style={bt(T1)} disabled={conferindo} onClick={conferir}>
            {ic(conferindo ? 'fa-spinner fa-spin' : 'fa-eye')}{conferindo ? 'A IA está olhando as fotos…' : 'Conferir as fotos'}
          </button>
        )}
      </div>
      <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fill, minmax(min(210px, 100%), 1fr))' }}>
        {mostrar.map((m) => {
          const ger = gerando[m.chave], vai = !!ger;
          const semLavoura = !m.compat?.confirmado;
          const img = m.post?.arte || m.foto;
          return (
            <div key={m.chave} className="np-sobe" style={{ display: 'flex', flexDirection: 'column', borderRadius: 16, border: `1px solid ${m.fotoOk === false ? 'color-mix(in srgb, var(--nt-atencao, #B7791F) 45%, var(--border))' : BORDA}`, background: FUNDO, overflow: 'hidden' }}>
              <div style={{ position: 'relative', aspectRatio: '4 / 3', background: FUNDO, borderBottom: `1px solid ${BORDA}` }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {img ? <img src={img} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: m.post?.arte ? 'cover' : 'contain', objectPosition: 'top', opacity: m.fotoOk === false && !m.post ? .35 : 1 }} />
                  : <span style={{ display: 'grid', placeItems: 'center', height: '100%', color: T2 }}>{ic('fa-image')}</span>}
                <span style={{ position: 'absolute', left: 8, top: 8, fontSize: 12, fontWeight: 600, padding: '2px 9px', borderRadius: 999, background: '#FFFFFF', color: m.dias > 365 ? 'var(--nt-marca, #D7262C)' : T1, boxShadow: '0 1px 3px rgba(17,17,19,.15)' }}>
                  {m.dias} dias parada
                </span>
                {!m.post && m.fotoOk === false && (
                  <span style={{ position: 'absolute', inset: 'auto 8px 8px 8px', fontSize: 12.5, fontWeight: 600, padding: '6px 10px', borderRadius: 10, background: '#FFFFFF', color: ATENCAO, boxShadow: '0 1px 3px rgba(17,17,19,.15)' }}>
                    {ic('fa-triangle-exclamation')} Foto errada{m.fotoMotivo ? `: ${m.fotoMotivo}` : ''}
                  </span>
                )}
                {!m.post && m.fotoOk === true && <span title="A IA conferiu: é esta máquina" style={{ position: 'absolute', right: 8, top: 8, fontSize: 12, padding: '2px 8px', borderRadius: 999, background: '#FFFFFF', color: BOM }}>{ic('fa-circle-check')} foto certa</span>}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 12, flex: 1 }}>
                <span style={{ fontSize: 14.5, fontWeight: 600, lineHeight: 1.3 }}>{m.nome}</span>
                <span style={{ fontSize: 12.5, color: T1 }}>{m.familia}{m.usada ? ' · seminova' : ''}{m.qtd > 1 ? ` · ${m.qtd} unidades` : ''}</span>
                {/* 03/12/2026 (trava de cultura): onde ela trabalha; sem confirmação não gera */}
                {m.compat?.confirmado && (
                  <span style={{ display: 'flex', gap: 4, flexWrap: 'wrap', fontSize: 11.5 }}>
                    {m.compat.culturas_ok.length > 0 && <span style={{ padding: '2px 8px', borderRadius: 999, background: 'color-mix(in srgb, #16a34a 12%, transparent)', color: '#166534' }}>{ic('fa-seedling')} Combina com: {m.compat.culturas_ok.join(' · ')}</span>}
                    {m.compat.cenario.length > 0 && <span style={{ padding: '2px 8px', borderRadius: 999, background: 'color-mix(in srgb, #A16207 12%, transparent)', color: '#854D0E' }}>{ic('fa-mountain-sun')} Cenário: {m.compat.cenario.join(' · ')}</span>}
                    {podeEditar && <button type="button" onClick={() => setLavoura(m)} style={{ border: 0, background: 'none', color: T1, fontSize: 11.5, cursor: 'pointer', textDecoration: 'underline', padding: 0 }}>mudar</button>}
                  </span>
                )}
                {vai && (
                  <div style={{ display: 'grid', gap: 3, padding: 8, borderRadius: 10, background: 'color-mix(in srgb, #0284c7 8%, transparent)' }}>
                    {ETAPAS.map(([k, nome], i) => {
                      const atual = ETAPAS.findIndex(([x]) => x === ger.etapa);
                      const feito = i < atual, agora = i === atual || (atual < 0 && i === 0);
                      return <span key={k} style={{ fontSize: 12, color: feito ? '#16a34a' : agora ? '#0284c7' : T2, fontWeight: agora ? 600 : 400 }}>{ic(feito ? 'fa-circle-check' : agora ? 'fa-spinner fa-spin' : 'fa-circle')} {nome}</span>;
                    })}
                    <span style={{ fontSize: 11, color: T1 }}>Pode sair da tela: o aviso chega no sino.</span>
                  </div>
                )}
                <div style={{ marginTop: 'auto', display: 'grid', gap: 6 }}>
                  {m.post && (
                    <button type="button" style={{ ...bt(BOM, true), justifyContent: 'center' }} onClick={() => onAbrir(m.post!.id)}>
                      {ic('fa-circle-check')}{m.post.quando ? `Já tem post em ${m.post.quando.slice(8, 10)}/${m.post.quando.slice(5, 7)}` : 'Já tem post (ideia)'} · Ver post
                    </button>
                  )}
                  {m.erro && !vai && (() => {
                    const e = erroAmigavel(m.erro);
                    return (
                      <div style={{ display: 'grid', gap: 6, padding: 8, borderRadius: 10, background: 'var(--nt-marca-suave, #FDECEC)' }}>
                        <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--nt-marca-texto, #A11A1F)' }}>{ic('fa-circle-exclamation')} {e.texto}</span>
                        {podeEditar && (
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            {e.trocarFoto && <button type="button" style={{ ...bt(ATENCAO), minHeight: 32, fontSize: 12.5 }} onClick={() => setTrocando(m)}>{ic('fa-image')}Trocar foto</button>}
                            {!semLavoura && <button type="button" style={{ ...bt(T1), minHeight: 32, fontSize: 12.5 }} onClick={() => gerar(m)}>{ic('fa-rotate')}Tentar de novo</button>}
                            {semLavoura && <button type="button" style={{ ...bt(ATENCAO, true), minHeight: 32, fontSize: 12.5 }} onClick={() => setLavoura(m)}>{ic('fa-seedling')}Confirmar lavoura</button>}
                            {e.soTexto && !semLavoura && <button type="button" style={{ ...bt(T1), minHeight: 32, fontSize: 12.5 }} onClick={() => gerar(m, true)} title="Usa a foto real num quadro, sem montar cena">{ic('fa-font')}Fazer só com texto</button>}
                          </div>
                        )}
                        <details style={{ fontSize: 11.5, color: T1 }}><summary style={{ cursor: 'pointer' }}>ver detalhes</summary><span style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{m.erro}</span></details>
                      </div>
                    );
                  })()}
                  {m.situacao === 'descartado' && !m.erro && <span style={{ fontSize: 12, color: T1 }}>O story foi apagado.</span>}
                  {podeEditar && semLavoura && !vai && (
                    <button type="button" onClick={() => setLavoura(m)} style={{ ...bt(ATENCAO, true), justifyContent: 'center' }} title="Sem isso a IA não gera: evita mostrar a máquina na lavoura errada">
                      {ic('fa-seedling')}Confirmar lavoura
                    </button>
                  )}
                  {podeEditar && !semLavoura && (!m.erro || vai) && (
                    <button type="button" disabled={vai || m.fotoOk === false || !m.foto} onClick={() => (onCriar ? onCriar(m.chave) : gerar(m))} title={m.fotoOk === false ? 'Troque a foto primeiro' : ''}
                      style={{ ...bt(T1, !m.post), justifyContent: 'center', ...(m.post ? { minHeight: 34, fontSize: 13 } : {}) }}>
                      {ic(vai ? 'fa-spinner fa-spin' : 'fa-wand-magic-sparkles')}{vai ? 'Gerando…' : m.post ? 'Fazer outro' : 'Fazer story'}
                    </button>
                  )}
                  {podeEditar && <button type="button" style={{ ...bt(m.fotoOk === false ? ATENCAO : T1, m.fotoOk === false), justifyContent: 'center', minHeight: 36 }} onClick={() => setTrocando(m)}>{ic('fa-image')}Trocar foto</button>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {lista.length > 8 && <button type="button" style={{ ...bt(T1), justifySelf: 'start' }} onClick={() => setTodas(!todas)}>{todas ? 'Mostrar menos' : `Ver todas as ${lista.length}`}</button>}
      {aviso && createPortal(
        <div role="status" className="np-sobe" style={{ position: 'fixed', zIndex: 9999, right: 16, bottom: 16, maxWidth: 'min(420px, calc(100vw - 32px))', display: 'flex', gap: 10, alignItems: 'center', padding: '12px 14px', borderRadius: 14, background: '#FFFFFF', boxShadow: '0 8px 28px rgba(17,17,19,.18)', borderLeft: `4px solid ${aviso.ok ? BOM : 'var(--nt-marca, #D7262C)'}` }}>
          <span style={{ fontSize: 14, color: aviso.ok ? BOM : 'var(--nt-marca-texto, #A11A1F)', flex: 1 }}>{ic(aviso.ok ? 'fa-circle-check' : 'fa-circle-exclamation')} {aviso.texto}</span>
          {aviso.id && <button type="button" style={{ ...bt(BOM, true), minHeight: 34 }} onClick={() => { onAbrir(aviso.id!); setAviso(null); }}>Revisar</button>}
          <button type="button" aria-label="Fechar" style={{ ...bt(T1), minHeight: 34, padding: '0 10px' }} onClick={() => setAviso(null)}>{ic('fa-xmark')}</button>
        </div>, document.body)}
      {lavoura && createPortal(<ConfirmarLavoura m={lavoura} onFechar={() => setLavoura(null)} onConfirmou={async () => { setLavoura(null); await carregar(); }} />, document.body)}
      {culturasAberto && createPortal(<CulturasDaRegiao onFechar={() => setCulturasAberto(false)} />, document.body)}
      {trocando && createPortal(<TrocarFoto m={trocando} onFechar={() => setTrocando(null)} onTrocou={async () => { setTrocando(null); await carregar(); }} />, document.body)}
    </div>
  );
}

/** Janela "Trocar foto": opções da internet (Bing) ou foto do celular. */
function TrocarFoto({ m, onFechar, onTrocou }: { m: Maq; onFechar: () => void; onTrocou: () => void }) {
  const [opcoes, setOpcoes] = useState<Opcao[] | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  useEffect(() => {
    fetchAuth(`/api/marketing/maquinas?opcoes=${encodeURIComponent(m.chave)}`).then((r) => r.json()).then((j) => {
      if (!j.ok) setErro(j.erro || 'Não achei fotos.'); setOpcoes(j.opcoes || []);
    }).catch(() => { setErro('Não achei fotos.'); setOpcoes([]); });
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onFechar(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [m.chave, onFechar]);

  async function salvar(corpo: Record<string, string>) {
    setSalvando(true); setErro('');
    try {
      const r = await fetchAuth('/api/marketing/maquinas', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chave: m.chave, ...corpo }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) { setErro(j.erro || 'Não consegui trocar.'); return; }
      onTrocou();
    } finally { setSalvando(false); }
  }
  function doCelular(f: File | undefined) {
    if (!f) return;
    const leitor = new FileReader();
    leitor.onload = () => salvar({ arquivo: String(leitor.result) });
    leitor.readAsDataURL(f);
  }

  return (
    <div role="dialog" aria-modal="true" onClick={onFechar}
      style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(17,17,19,.45)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '5vh 12px', overflowY: 'auto' }}>
      <div onClick={(e) => e.stopPropagation()} className="np-entra"
        style={{ width: '100%', maxWidth: 900, background: FUNDO, borderRadius: 16, padding: 22, display: 'grid', gap: 14, color: T1, boxShadow: '0 8px 24px rgba(17,17,19,.15)' }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
          <span style={{ display: 'grid', gap: 4, flex: 1 }}>
            <span style={{ fontSize: 20, fontWeight: 600 }}>Foto de: {m.nome}</span>
            <span style={{ fontSize: 13, color: T1 }}>Toque na foto certa ou mande uma do celular. Vale para o portal todo (Pátio, Visual Estoque e posts).</span>
          </span>
          <button type="button" aria-label="Fechar" onClick={onFechar} style={{ ...bt(T1), minHeight: 40, padding: '0 12px' }}>{ic('fa-xmark')}</button>
        </div>
        <label style={{ ...bt(T1, true), justifySelf: 'start', cursor: salvando ? 'wait' : 'pointer' }}>
          {ic(salvando ? 'fa-spinner fa-spin' : 'fa-mobile-screen')}{salvando ? 'Guardando…' : 'Mandar foto do celular'}
          <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" hidden disabled={salvando} onChange={(e) => doCelular(e.target.files?.[0])} />
        </label>
        {erro && <span style={{ fontSize: 13, color: 'var(--nt-marca-texto, #A11A1F)' }}>{erro}</span>}
        {!opcoes ? <span style={{ fontSize: 13 }}>{ic('fa-spinner fa-spin')} Buscando fotos na internet…</span> : (
          <div style={{ display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fill, minmax(min(150px, 100%), 1fr))' }}>
            {opcoes.map((o) => (
              <button key={o.original} type="button" disabled={salvando} onClick={() => salvar({ url: o.original, miniatura: o.miniatura })}
                style={{ aspectRatio: '4 / 3', borderRadius: 12, overflow: 'hidden', border: `1px solid ${BORDA}`, padding: 0, background: FUNDO, cursor: 'pointer' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={o.miniatura} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ trava de cultura (03/12/2026, Fase 2)
function Janela({ titulo, sub, onFechar, children }: { titulo: string; sub: string; onFechar: () => void; children: React.ReactNode }) {
  return (
    <div role="dialog" aria-modal="true" onClick={onFechar}
      style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(17,17,19,.45)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '5vh 12px', overflowY: 'auto' }}>
      <div onClick={(e) => e.stopPropagation()} className="np-entra"
        style={{ width: '100%', maxWidth: 640, background: FUNDO, borderRadius: 16, padding: 22, display: 'grid', gap: 14, color: T1, boxShadow: '0 8px 24px rgba(17,17,19,.15)' }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
          <span style={{ display: 'grid', gap: 4, flex: 1 }}>
            <span style={{ fontSize: 20, fontWeight: 600 }}>{titulo}</span>
            <span style={{ fontSize: 13, color: T1 }}>{sub}</span>
          </span>
          <button type="button" aria-label="Fechar" onClick={onFechar} style={{ ...bt(T1), minHeight: 40, padding: '0 12px' }}>{ic('fa-xmark')}</button>
        </div>
        {children}
      </div>
    </div>
  );
}

const chip = (ativo: boolean, cor: string): React.CSSProperties => ({
  font: 'inherit', fontSize: 13, padding: '6px 12px', borderRadius: 999, cursor: 'pointer', minHeight: 34,
  border: `1px solid ${ativo ? cor : BORDA}`, background: ativo ? `color-mix(in srgb, ${cor} 14%, #fff)` : '#fff', color: ativo ? cor : T1, fontWeight: ativo ? 600 : 400,
});

/** A IA sugere em que lavoura e cenário a máquina trabalha; a pessoa corrige e confirma (vale para o tipo todo). */
export function ConfirmarLavoura({ m, onFechar, onConfirmou }: { m: Maq; onFechar: () => void; onConfirmou: () => void }) {
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [culturas, setCulturas] = useState<string[]>([]);
  const [cenarios, setCenarios] = useState<string[]>([]);
  const [tipo, setTipo] = useState(m.tipo || '');
  const [ok, setOk] = useState<string[]>(m.compat?.culturas_ok || []);
  const [proib, setProib] = useState<string[]>(m.compat?.culturas_proibidas || []);
  const [cen, setCen] = useState<string[]>(m.compat?.cenario || []);
  const [meses, setMeses] = useState<number[]>(m.compat?.meses || []);
  const [obs, setObs] = useState(m.compat?.observacao || '');
  const [porte, setPorte] = useState(m.compat?.porte_trator || '');
  const [nova, setNova] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const r = await fetchAuth('/api/marketing/compat');
        const j = await r.json().catch(() => ({}));
        if (!j.ok) throw new Error(j.erro || 'Não consegui ler as culturas.');
        setCulturas(((j.culturas || []) as { cultura: string; ativo: boolean }[]).filter((c) => c.ativo).map((c) => c.cultura)); setCenarios(j.cenarios || []);
        if (!m.compat) {   // sem nada ainda: a IA sugere
          const s = await fetchAuth('/api/marketing/compat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sugerir: m.chave }) });
          const k = await s.json().catch(() => ({}));
          if (!k.ok) throw new Error(k.erro || 'A IA não conseguiu sugerir.');
          setTipo(k.tipo); setOk(k.compat.culturas_ok); setProib(k.compat.culturas_proibidas); setCen(k.compat.cenario); setMeses(k.compat.meses || []); setObs(k.compat.observacao || ''); setPorte(k.compat.porte_trator || '');
        }
      } catch (e) { setErro((e as Error).message); } finally { setCarregando(false); }
    })();
  }, [m]);

  // cada cultura gira: nada → combina → proibida → nada
  const girar = (c: string) => {
    if (ok.includes(c)) { setOk(ok.filter((x) => x !== c)); setProib([...proib, c]); }
    else if (proib.includes(c)) setProib(proib.filter((x) => x !== c));
    else setOk([...ok, c]);
  };
  const todas = [...new Set([...culturas, ...ok, ...proib])];
  async function confirmar() {
    setSalvando(true); setErro('');
    try {
      const r = await fetchAuth('/api/marketing/compat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ confirmar: { chave: m.chave, tipo, culturas_ok: ok, culturas_proibidas: proib, cenario: cen, meses, observacao: obs, porte_trator: porte } }) });
      const j = await r.json().catch(() => ({}));
      if (!j.ok) throw new Error(j.erro || 'Não consegui salvar.');
      onConfirmou();
    } catch (e) { setErro((e as Error).message); } finally { setSalvando(false); }
  }

  return (
    <Janela titulo={`Lavoura de: ${m.nome}`} sub="A IA sugeriu; confira e confirme. Vale para todas as máquinas deste tipo. Sem isso o post não é gerado." onFechar={onFechar}>
      {carregando ? <span style={{ fontSize: 14 }}>{ic('fa-spinner fa-spin')} A IA está sugerindo…</span> : (
        <>
          {erro && <span style={{ fontSize: 13, padding: '8px 12px', borderRadius: 10, background: 'var(--nt-marca-suave, #FDECEC)', color: 'var(--nt-marca-texto, #A11A1F)' }}>{erro}</span>}
          <label style={{ display: 'grid', gap: 4, fontSize: 13, fontWeight: 600 }}>Tipo de máquina
            <input value={tipo} onChange={(e) => setTipo(e.target.value)} style={{ font: 'inherit', fontWeight: 400, padding: '8px 10px', borderRadius: 10, border: `1px solid ${BORDA}` }} />
          </label>
          <div style={{ display: 'grid', gap: 6 }}>
            <span style={{ fontSize: 13, fontWeight: 600 }}>Culturas <span style={{ fontWeight: 400 }}>(toque: verde = combina · vermelho = proibido)</span></span>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {todas.map((c) => <button key={c} type="button" onClick={() => girar(c)} style={chip(ok.includes(c) || proib.includes(c), ok.includes(c) ? '#16a34a' : '#D7262C')}>{ok.includes(c) ? '✓ ' : proib.includes(c) ? '✕ ' : ''}{c}</button>)}
              <span style={{ display: 'inline-flex', gap: 4 }}>
                <input value={nova} onChange={(e) => setNova(e.target.value)} placeholder="outra cultura" style={{ font: 'inherit', fontSize: 13, width: 120, padding: '6px 10px', borderRadius: 999, border: `1px solid ${BORDA}` }} />
                <button type="button" style={{ ...bt(T1), minHeight: 34 }} onClick={() => { const c = nova.trim().toLowerCase(); if (c && !todas.includes(c)) setOk([...ok, c]); setNova(''); }}>{ic('fa-plus')}</button>
              </span>
            </div>
            {!culturas.length && <span style={{ fontSize: 12, color: ATENCAO }}>As culturas da região ainda não foram confirmadas (botão "Culturas da região").</span>}
          </div>
          <div style={{ display: 'grid', gap: 6 }}>
            <span style={{ fontSize: 13, fontWeight: 600 }}>Cenário (em que momento ela trabalha)</span>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {cenarios.map((c) => <button key={c} type="button" onClick={() => setCen(cen.includes(c) ? cen.filter((x) => x !== c) : [...cen, c])} style={chip(cen.includes(c), '#A16207')}>{c}</button>)}
            </div>
          </div>
          <div style={{ display: 'grid', gap: 6 }}>
            <span style={{ fontSize: 13, fontWeight: 600 }}>Época de uso <span style={{ fontWeight: 400 }}>(opcional; fora dela só avisa)</span></span>
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              {MESES.map((nome, i) => <button key={nome} type="button" onClick={() => setMeses(meses.includes(i + 1) ? meses.filter((x) => x !== i + 1) : [...meses, i + 1].sort((a, b) => a - b))} style={{ ...chip(meses.includes(i + 1), '#0284c7'), padding: '6px 9px' }}>{nome}</button>)}
            </div>
          </div>
          <label style={{ display: 'grid', gap: 4, fontSize: 13, fontWeight: 600 }}>Trator certo <span style={{ fontWeight: 400 }}>(opcional, ex.: 50 a 75 cv, estreito/fruteiro)</span>
            <input value={porte} onChange={(e) => setPorte(e.target.value)} style={{ font: 'inherit', fontWeight: 400, padding: '8px 10px', borderRadius: 10, border: `1px solid ${BORDA}` }} />
          </label>
          <label style={{ display: 'grid', gap: 4, fontSize: 13, fontWeight: 600 }}>Observação <span style={{ fontWeight: 400 }}>(opcional)</span>
            <input value={obs} onChange={(e) => setObs(e.target.value)} style={{ font: 'inherit', fontWeight: 400, padding: '8px 10px', borderRadius: 10, border: `1px solid ${BORDA}` }} />
          </label>
          <button type="button" disabled={salvando || !tipo.trim() || (!ok.length && !cen.length)} onClick={confirmar} style={{ ...bt(BOM, true), justifySelf: 'start', minHeight: 44 }}>
            {ic(salvando ? 'fa-spinner fa-spin' : 'fa-check')}{salvando ? 'Salvando…' : 'Confirmar'}
          </button>
        </>
      )}
    </Janela>
  );
}

/** Culturas da região (Piraju e região): a equipe comercial liga/desliga, acrescenta e confirma. */
function CulturasDaRegiao({ onFechar }: { onFechar: () => void }) {
  const [lista, setLista] = useState<{ cultura: string; ativo: boolean }[] | null>(null);
  const [nova, setNova] = useState('');
  const [erro, setErro] = useState('');
  const [salvo, setSalvo] = useState(false);
  useEffect(() => {
    (async () => {
      const r = await fetchAuth('/api/marketing/compat'); const j = await r.json().catch(() => ({}));
      if (!j.ok) { setErro(j.erro || 'Não consegui ler.'); setLista([]); return; }
      setLista((j.culturas || []).map((c: { cultura: string; ativo: boolean }) => ({ cultura: c.cultura, ativo: c.ativo })));
    })();
  }, []);
  async function salvar() {
    setErro(''); setSalvo(false);
    const r = await fetchAuth('/api/marketing/compat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ culturas: lista }) });
    const j = await r.json().catch(() => ({}));
    if (!j.ok) setErro(j.erro || 'Não consegui salvar.'); else setSalvo(true);
  }
  return (
    <Janela titulo="Culturas da região" sub="As lavouras que a IA pode usar nos posts. Toque para ligar ou desligar; acrescente as que faltam e salve." onFechar={onFechar}>
      {!lista ? <span>{ic('fa-spinner fa-spin')} Lendo…</span> : (
        <>
          {erro && <span style={{ fontSize: 13, color: 'var(--nt-marca-texto, #A11A1F)' }}>{erro}</span>}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {lista.map((c, i) => <button key={c.cultura} type="button" onClick={() => setLista(lista.map((x, k) => (k === i ? { ...x, ativo: !x.ativo } : x)))} style={chip(c.ativo, '#16a34a')}>{c.ativo ? '✓ ' : ''}{c.cultura}</button>)}
            {!lista.length && <span style={{ fontSize: 13 }}>Nenhuma ainda. Acrescente as culturas da região (ex.: café, soja, milho, cana, pastagem).</span>}
          </div>
          <span style={{ display: 'inline-flex', gap: 6 }}>
            <input value={nova} onChange={(e) => setNova(e.target.value)} placeholder="nova cultura" onKeyDown={(e) => { if (e.key === 'Enter' && nova.trim()) { setLista([...lista, { cultura: nova.trim().toLowerCase(), ativo: true }]); setNova(''); } }}
              style={{ font: 'inherit', padding: '8px 12px', borderRadius: 10, border: `1px solid ${BORDA}`, flex: 1 }} />
            <button type="button" style={bt(T1)} onClick={() => { if (nova.trim()) { setLista([...lista, { cultura: nova.trim().toLowerCase(), ativo: true }]); setNova(''); } }}>{ic('fa-plus')}Acrescentar</button>
          </span>
          <button type="button" onClick={salvar} style={{ ...bt(BOM, true), justifySelf: 'start', minHeight: 44 }}>{ic(salvo ? 'fa-circle-check' : 'fa-check')}{salvo ? 'Salvo' : 'Confirmar culturas'}</button>
        </>
      )}
    </Janela>
  );
}
