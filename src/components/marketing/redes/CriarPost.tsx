'use client';
// =============================================================================
// "Criar post" em 3 passos (03/12/2026, guia "Conteúdo e publicar", Fase 2). Um caminho só para criar post com a IA,
// aberto pelo "Novo post", pelo "Criar o post" das datas do agro e pelo "Fazer story" do estoque (já com o passo 1).
//   1. Sobre o quê? (máquina do estoque · data do agro · tema livre · tenho uma foto) + formato
//   2. A IA monta (em segundo plano: pode fechar; o aviso chega no sino)
//   3. Revisar e aprovar (prévia do celular, texto editável, Aprovar e agendar / Gerar outra versão / Guardar como ideia)
// O formulário completo continua atrás de "Editar detalhes".
// =============================================================================
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { fetchAuth } from '@/lib/auth/client';
import { ATENCAO, AZUL, BOM, BORDA, FUNDO, MARCA, T1, T2, bt, ic } from './np';
import PreviaCelular from './PreviaCelular';
import { ConfirmarLavoura, type Maq } from './MaquinasEstoque';
import type { DataAgro } from '@/lib/marketing/redes/datasAgro';
import type { Midia, RedeId } from '@/lib/marketing/redes/redes';

export type Origem = 'estoque' | 'data' | 'tema' | 'foto';
type Formato = 'story' | 'feed' | 'reels';
export type InicioCriar = { origem?: Origem; maquina?: string; data?: DataAgro; dia?: string };
type Ger = { id: string; etapa: string; status: string; erro_amigavel: string | null; erro_tecnico: string | null; post_id: string | null };
type PostR = { id: string; titulo: string; legenda: string | null; redes: RedeId[]; midia: Midia; quando: string | null };

const ORIGENS: { id: Origem; icone: string; nome: string; sub: string }[] = [
  { id: 'estoque', icone: 'fa-tractor', nome: 'Máquina do estoque', sub: 'Escolhe a máquina; as mais paradas primeiro.' },
  { id: 'data', icone: 'fa-calendar-star', nome: 'Data do agro', sub: 'As próximas datas, já com as ideias de cada uma.' },
  { id: 'tema', icone: 'fa-pen-nib', nome: 'Tema livre', sub: 'Uma frase: "dica de manutenção do 6075 antes da colheita".' },
  { id: 'foto', icone: 'fa-camera', nome: 'Tenho uma foto', sub: 'Manda a foto; a IA escreve em cima dela.' },
];
const FORMATOS: { id: Formato; nome: string; icone: string }[] = [
  { id: 'story', nome: 'Story', icone: 'fa-mobile-screen' }, { id: 'feed', nome: 'Feed', icone: 'fa-table-cells-large' }, { id: 'reels', nome: 'Reels', icone: 'fa-film' },
];
const SUGERIDO: Record<Origem, Formato> = { estoque: 'story', data: 'feed', tema: 'feed', foto: 'feed' };
const HORA: Record<Formato, string> = { story: '12:00', feed: '09:00', reels: '09:00' };
const ETAPAS: [string, string][] = [['texto', 'Escrevendo o texto'], ['foto', 'Pegando a foto'], ['cena', 'Montando a cena e conferindo'], ['conferindo', 'Fazendo a arte']];
const amanha = () => { const d = new Date(Date.now() + 864e5); return d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }); };
const br = (d: string) => d.split('-').reverse().slice(0, 2).join('/');

export default function CriarPost({ inicio, vazios, datas, onFechar, onAbrirPost, onMudou }: {
  inicio: InicioCriar; vazios: string[]; datas: DataAgro[]; onFechar: () => void; onAbrirPost: (id: string) => void; onMudou: () => void;
}) {
  const [passo, setPasso] = useState<1 | 2 | 3>(1);
  const [origem, setOrigem] = useState<Origem | null>(inicio.origem || null);
  const [formato, setFormato] = useState<Formato>(SUGERIDO[inicio.origem || 'tema']);
  const [maquinas, setMaquinas] = useState<Maq[] | null>(null);
  const [maquina, setMaquina] = useState<string>(inicio.maquina || '');
  const [data, setData] = useState<DataAgro | null>(inicio.data || null);
  const [tema, setTema] = useState('');
  const [foto, setFoto] = useState('');
  const [subindo, setSubindo] = useState(false);
  const livre = vazios.find((d) => d > new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })) || amanha();
  const [dia, setDia] = useState(inicio.data?.d || inicio.dia || livre);
  const [hora, setHora] = useState(HORA[SUGERIDO[inicio.origem || 'tema']]);
  const [erro, setErro] = useState('');
  const [lavoura, setLavoura] = useState<Maq | null>(null);
  const [ger, setGer] = useState<Ger | null>(null);
  const [substituir, setSubstituir] = useState<string | null>(null);
  const [post, setPost] = useState<PostR | null>(null);
  const [legenda, setLegenda] = useState('');
  const [salvando, setSalvando] = useState(false);

  const largo = typeof window !== 'undefined' && window.innerWidth >= 760;

  async function lerMaquinas() {
    const r = await fetchAuth('/api/marketing/maquinas'); const j = await r.json().catch(() => ({}));
    setMaquinas(j.ok ? j.maquinas : []);
  }
  useEffect(() => { if (origem === 'estoque' && !maquinas) lerMaquinas(); }, [origem, maquinas]);

  function escolherOrigem(o: Origem) {
    setOrigem(o); setFormato(SUGERIDO[o]); setHora(HORA[SUGERIDO[o]]); setErro('');
    if (o !== 'data') setDia(inicio.dia || livre);
  }
  function escolherData(d: DataAgro) { setData(d); setDia(d.d >= amanha() ? d.d : livre); }

  async function mandarFoto(f: File) {
    setSubindo(true); setErro('');
    try {
      const fd = new FormData(); fd.append('arquivo', f); fd.append('pasta', 'posts');
      const r = await fetchAuth('/api/marketing/upload', { method: 'POST', body: fd }); const j = await r.json().catch(() => ({}));
      if (!j.ok) throw new Error(j.erro || 'Não consegui mandar a foto.');
      setFoto(j.url);
    } catch (e) { setErro((e as Error).message); } finally { setSubindo(false); }
  }

  const maq = maquinas?.find((m) => m.chave === maquina) || null;
  const falta = !origem ? 'Escolha sobre o quê'
    : origem === 'estoque' ? (!maq ? 'Escolha a máquina' : !maq.compat?.confirmado ? 'Confirme a lavoura da máquina' : !maq.foto || maq.fotoOk === false ? 'A máquina está sem foto certa' : '')
    : origem === 'data' ? (!data ? 'Escolha a data' : '')
    : origem === 'tema' ? (tema.trim().length < 6 ? 'Escreva o tema' : '')
    : !foto ? 'Mande a foto' : '';

  async function gerar() {
    setErro('');
    const referencia_id = origem === 'estoque' ? maquina : origem === 'data' && data ? `${data.d}|${data.nome}` : null;
    // 07/12/2026 (José: "quero tirar uma foto dos mecânicos, subir e a IA editá-la"): data COM foto = caminho da foto real
    // (a foto entra como está e a IA escreve em cima), levando o nome e a ideia da data no tema
    const comFotoDaData = origem === 'data' && !!data && !!foto;
    const temaData = origem === 'data' ? [data ? `${data.nome}: ${data.ideia}` : '', tema].filter(Boolean).join(' · ') : tema;
    const pedido = { formato, dia, hora, tema: temaData, foto };
    const r = await fetchAuth('/api/marketing/gerar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ origem: comFotoDaData ? 'foto' : origem, referencia_id: comFotoDaData ? null : referencia_id, pedido }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    if (!r?.ok || !j.ok) { setErro(j.erro || 'Não consegui começar.'); return; }
    setGer({ id: j.id, etapa: 'fila', status: 'fila', erro_amigavel: null, erro_tecnico: null, post_id: null }); setPasso(2);
  }

  // passo 2: acompanha a geração
  useEffect(() => {
    if (passo !== 2 || !ger || ger.status === 'pronto' || ger.status === 'erro') return;
    const t = setInterval(async () => {
      const r = await fetchAuth(`/api/marketing/gerar?ids=${ger.id}`).catch(() => null);
      const j = r ? await r.json().catch(() => ({})) : {};
      const g = (j.geracoes || [])[0] as Ger | undefined;
      if (g) setGer(g);
    }, 3000);
    return () => clearInterval(t);
  }, [passo, ger]);

  // pronto: lê o post e vai para a revisão; se era "outra versão", apaga a anterior
  useEffect(() => {
    if (!ger || ger.status !== 'pronto' || !ger.post_id) return;
    (async () => {
      if (substituir && substituir !== ger.post_id) { await fetchAuth(`/api/marketing/posts?id=${substituir}`, { method: 'DELETE' }).catch(() => null); setSubstituir(null); }
      const r = await fetchAuth(`/api/marketing/posts?de=${dia}&ate=${dia}`); const j = await r.json().catch(() => ({}));
      const p = ([...(j.posts || []), ...(j.ideias || [])] as PostR[]).find((x) => x.id === ger.post_id);
      if (p) { setPost(p); setLegenda(p.legenda || ''); setPasso(3); onMudou(); }
    })();
  }, [ger, substituir, dia, onMudou]);

  async function salvar(final: 'pronto' | 'ideia') {
    if (!post) return;
    setSalvando(true); setErro('');
    try {
      const corpo = { id: post.id, legenda, status: final, quando: final === 'pronto' ? new Date(`${dia}T${hora}:00-03:00`).toISOString() : null };
      const r = await fetchAuth('/api/marketing/posts', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
      const j = await r.json().catch(() => ({}));
      if (!j.ok) throw new Error(j.erro || 'Não consegui salvar.');
      onMudou(); onFechar();
    } catch (e) { setErro((e as Error).message); } finally { setSalvando(false); }
  }
  async function outraVersao() {
    if (!post) return;
    // guarda o texto editado antes (a versão nova substitui a arte e o texto; o post atual só sai quando a nova ficar pronta)
    setSubstituir(post.id); setPost(null); await gerar();
  }

  // ------------------------------------------------------------------ desenho
  const card = (ativo: boolean): React.CSSProperties => ({
    font: 'inherit', textAlign: 'left', cursor: 'pointer', display: 'grid', gap: 4, padding: 14, borderRadius: 14, minHeight: 92,
    border: `2px solid ${ativo ? MARCA : BORDA}`, background: ativo ? 'color-mix(in srgb, var(--nt-marca, #D7262C) 6%, #fff)' : '#fff', color: T1,
  });
  const campo: React.CSSProperties = { font: 'inherit', padding: '9px 12px', borderRadius: 10, border: `1px solid ${BORDA}`, background: '#fff', color: T1 };

  const corpo = (
    <div style={{ display: 'grid', gap: 16 }}>
      {/* trilha dos 3 passos */}
      <div style={{ display: 'flex', gap: 6 }}>
        {['Sobre o quê?', 'A IA monta', 'Revisar'].map((n, i) => (
          <span key={n} style={{ flex: 1, fontSize: 12.5, fontWeight: passo === i + 1 ? 700 : 500, color: passo > i + 1 ? BOM : passo === i + 1 ? MARCA : T2, borderTop: `3px solid ${passo > i + 1 ? BOM : passo === i + 1 ? MARCA : BORDA}`, paddingTop: 6 }}>
            {passo > i + 1 ? ic('fa-circle-check') : `${i + 1}.`} {n}
          </span>
        ))}
      </div>
      {erro && <span style={{ fontSize: 13, padding: '8px 12px', borderRadius: 10, background: 'var(--nt-marca-suave, #FDECEC)', color: 'var(--nt-marca-texto, #A11A1F)' }}>{erro}</span>}

      {passo === 1 && (
        <>
          <div style={{ display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fill, minmax(min(200px, 100%), 1fr))' }}>
            {ORIGENS.map((o) => (
              <button key={o.id} type="button" onClick={() => escolherOrigem(o.id)} style={card(origem === o.id)}>
                <span style={{ fontSize: 22, color: MARCA }}>{ic(o.icone)}</span>
                <span style={{ fontSize: 15, fontWeight: 600 }}>{o.nome}</span>
                <span style={{ fontSize: 12.5, color: T2 }}>{o.sub}</span>
              </button>
            ))}
          </div>

          {origem === 'estoque' && (!maquinas ? <span>{ic('fa-spinner fa-spin')} Lendo o estoque…</span> : (
            <div style={{ display: 'grid', gap: 6, maxHeight: 300, overflowY: 'auto' }}>
              {maquinas.map((m) => (
                <button key={m.chave} type="button" onClick={() => setMaquina(m.chave)} style={{ ...card(maquina === m.chave), minHeight: 0, padding: 10, gridTemplateColumns: '1fr auto', alignItems: 'center' }}>
                  <span style={{ display: 'grid', gap: 3 }}>
                    <span style={{ fontSize: 14, fontWeight: 600 }}>{m.nome}</span>
                    <span style={{ fontSize: 12, color: T2 }}>{m.dias} dias parada{m.post ? ` · já tem post${m.post.quando ? ` em ${br(m.post.quando.slice(0, 10))}` : ''}` : ''}</span>
                    {m.compat?.confirmado
                      ? <span style={{ fontSize: 12, color: '#166534' }}>{ic('fa-seedling')} Combina com: {m.compat.culturas_ok.join(' · ') || '—'}{m.compat.cenario.length ? ` · Cenário: ${m.compat.cenario.join(' · ')}` : ''}</span>
                      : <span style={{ fontSize: 12, color: ATENCAO }}>{ic('fa-seedling')} Lavoura não confirmada</span>}
                  </span>
                  {maquina === m.chave && !m.compat?.confirmado && <span role="button" tabIndex={0} onClick={(e) => { e.stopPropagation(); setLavoura(m); }} style={{ ...bt(ATENCAO, true), minHeight: 34, fontSize: 13 }}>Confirmar lavoura</span>}
                </button>
              ))}
            </div>
          ))}

          {origem === 'data' && (
            <div style={{ display: 'grid', gap: 6, maxHeight: 300, overflowY: 'auto' }}>
              {datas.map((d) => (
                <button key={`${d.d}${d.nome}`} type="button" onClick={() => escolherData(d)} style={{ ...card(data?.d === d.d && data.nome === d.nome), minHeight: 0, padding: 10 }}>
                  <span style={{ fontSize: 14, fontWeight: 600 }}>{br(d.d)} · {d.nome}</span>
                  <span style={{ fontSize: 12.5, color: T2 }}>{d.ideia}</span>
                </button>
              ))}
            </div>
          )}

          {(origem === 'tema' || origem === 'foto' || origem === 'data') && (
            <label style={{ display: 'grid', gap: 4, fontSize: 13, fontWeight: 600 }}>
              {origem === 'tema' ? 'Sobre o que é o post?' : origem === 'foto' ? 'O que é a foto? (opcional, ajuda a IA)' : 'Quer acrescentar algo? (opcional)'}
              <textarea value={tema} onChange={(e) => setTema(e.target.value)} rows={2} placeholder={origem === 'tema' ? 'Ex.: dica de manutenção do 6075 antes da colheita' : ''} style={{ ...campo, fontWeight: 400, resize: 'vertical' }} />
            </label>
          )}

          {(origem === 'foto' || origem === 'data') && (
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              {origem === 'data' && <span style={{ fontSize: 13, color: T1, width: '100%' }}>{ic('fa-camera')} Tem foto real para esta data (a equipe, a oficina, uma entrega)? Mande que a IA faz o post em cima dela. Sem foto, usa o Banco de fotos.</span>}
              <label style={{ ...bt(T1, true), cursor: subindo ? 'wait' : 'pointer' }}>
                {ic(subindo ? 'fa-spinner fa-spin' : 'fa-camera')}{subindo ? 'Mandando…' : foto ? 'Trocar a foto' : 'Mandar foto'}
                <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) mandarFoto(f); }} />
              </label>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {foto && <img src={foto} alt="" style={{ height: 90, borderRadius: 10, border: `1px solid ${BORDA}` }} />}
            </div>
          )}

          {origem && (
            <>
              <div style={{ display: 'grid', gap: 6 }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>Formato</span>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {FORMATOS.map((f) => (
                    <button key={f.id} type="button" onClick={() => { setFormato(f.id); setHora(HORA[f.id]); }} style={{ ...card(formato === f.id), minHeight: 0, padding: '8px 14px', display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                      {ic(f.icone)}{f.nome}{SUGERIDO[origem] === f.id && <span style={{ fontSize: 11, color: BOM }}>sugerido</span>}
                    </button>
                  ))}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'end' }}>
                <label style={{ display: 'grid', gap: 4, fontSize: 13, fontWeight: 600 }}>Dia sugerido<input type="date" value={dia} onChange={(e) => setDia(e.target.value)} style={campo} /></label>
                <label style={{ display: 'grid', gap: 4, fontSize: 13, fontWeight: 600 }}>Hora<input type="time" value={hora} onChange={(e) => setHora(e.target.value)} style={campo} /></label>
                <span style={{ fontSize: 12, color: T2, paddingBottom: 10 }}>{vazios.includes(dia) ? 'Dia sem post no calendário.' : 'Esse dia já tem post.'}</span>
              </div>
            </>
          )}

          <button type="button" disabled={!!falta} onClick={gerar} style={{ ...bt(MARCA, true), minHeight: 48, fontSize: 15, justifySelf: 'start' }}>
            {ic('fa-wand-magic-sparkles')}{falta || 'Criar com a IA'}
          </button>
        </>
      )}

      {passo === 2 && ger && (
        <div style={{ display: 'grid', gap: 10 }}>
          {ger.status === 'erro' ? (
            <div style={{ display: 'grid', gap: 8, padding: 12, borderRadius: 12, background: 'var(--nt-marca-suave, #FDECEC)' }}>
              <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--nt-marca-texto, #A11A1F)' }}>{ic('fa-circle-exclamation')} {ger.erro_amigavel || 'Não saiu.'}</span>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button type="button" style={bt(T1, true)} onClick={gerar}>{ic('fa-rotate')}Tentar de novo</button>
                <button type="button" style={bt(T1)} onClick={() => { setPasso(1); setGer(null); }}>{ic('fa-arrow-left')}Mudar o pedido</button>
              </div>
              {ger.erro_tecnico && <details style={{ fontSize: 12 }}><summary style={{ cursor: 'pointer' }}>ver detalhes</summary><span style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{ger.erro_tecnico}</span></details>}
            </div>
          ) : (
            <>
              {ETAPAS.map(([k, nome], i) => {
                const atual = ETAPAS.findIndex(([x]) => x === ger.etapa);
                const feito = i < atual || ger.status === 'pronto', agora = !feito && (i === atual || (atual < 0 && i === 0));
                return <span key={k} style={{ fontSize: 15, color: feito ? BOM : agora ? AZUL : T2, fontWeight: agora ? 600 : 400 }}>{ic(feito ? 'fa-circle-check' : agora ? 'fa-spinner fa-spin' : 'fa-circle')} {nome}</span>;
              })}
              <span style={{ fontSize: 13, color: T1 }}>Leva de 1 a 3 minutos. Pode fechar esta janela: a IA continua e o aviso chega no sino.</span>
            </>
          )}
        </div>
      )}

      {passo === 3 && post && (
        <div style={{ display: 'grid', gap: 14, gridTemplateColumns: largo ? 'minmax(0, 1fr) minmax(0, 1fr)' : '1fr', alignItems: 'start' }}>
          <PreviaCelular midia={post.midia} texto={legenda} redes={post.redes} nome="novatratores" quando={`${dia}T${hora}`} />
          <div style={{ display: 'grid', gap: 10 }}>
            <span style={{ fontSize: 15, fontWeight: 600 }}>{post.titulo}</span>
            <label style={{ display: 'grid', gap: 4, fontSize: 13, fontWeight: 600 }}>Texto (pode mexer)
              <textarea value={legenda} onChange={(e) => setLegenda(e.target.value)} rows={9} style={{ ...campo, fontWeight: 400, resize: 'vertical', lineHeight: 1.45 }} />
            </label>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <label style={{ display: 'grid', gap: 4, fontSize: 13, fontWeight: 600 }}>Dia<input type="date" value={dia} onChange={(e) => setDia(e.target.value)} style={campo} /></label>
              <label style={{ display: 'grid', gap: 4, fontSize: 13, fontWeight: 600 }}>Hora<input type="time" value={hora} onChange={(e) => setHora(e.target.value)} style={campo} /></label>
            </div>
            <button type="button" disabled={salvando} onClick={() => salvar('pronto')} style={{ ...bt(BOM, true), minHeight: 48, fontSize: 15 }}>{ic('fa-circle-check')}Aprovar e agendar ({br(dia)} às {hora})</button>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button type="button" disabled={salvando} onClick={outraVersao} style={bt(T1)}>{ic('fa-rotate')}Gerar outra versão</button>
              <button type="button" disabled={salvando} onClick={() => salvar('ideia')} style={bt(T1)}>{ic('fa-lightbulb')}Guardar como ideia</button>
              <button type="button" onClick={() => { onAbrirPost(post.id); onFechar(); }} style={bt(T1)}>{ic('fa-sliders')}Editar detalhes</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return createPortal(
    <div role="dialog" aria-modal="true" onClick={onFechar} style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(17,17,19,.45)', display: 'flex', justifyContent: largo ? 'flex-end' : 'center', alignItems: largo ? 'stretch' : 'flex-end' }}>
      <div onClick={(e) => e.stopPropagation()} className="np-entra"
        style={{ width: largo ? 'min(760px, 100%)' : '100%', maxHeight: largo ? '100vh' : '92vh', overflowY: 'auto', background: FUNDO, color: T1, padding: 20, display: 'grid', gap: 14, alignContent: 'start',
          borderRadius: largo ? '18px 0 0 18px' : '18px 18px 0 0', boxShadow: '0 8px 28px rgba(17,17,19,.2)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 21, fontWeight: 700, flex: 1 }}>{ic('fa-wand-magic-sparkles')} Criar post</span>
          <button type="button" aria-label="Fechar" onClick={onFechar} style={{ ...bt(T1), minHeight: 40, padding: '0 12px' }}>{ic('fa-xmark')}</button>
        </div>
        {corpo}
      </div>
      {lavoura && <div onClick={(e) => e.stopPropagation()}><ConfirmarLavoura m={lavoura} onFechar={() => setLavoura(null)} onConfirmou={async () => { setLavoura(null); await lerMaquinas(); }} /></div>}
    </div>,
    document.body,
  );
}
