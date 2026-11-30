'use client';
// =============================================================================
// Calendário da semana (30/11/2026: as faixas ficaram confusas; José escolheu "semana simples"). Antes, em faixas (27/11/2026). José: "Calendário único com faixas. Eventos, campanhas, promoções, posts e datas
// do agro em linhas paralelas na mesma linha do tempo. Pra mudar a data, é só arrastar."
// 14 dias lado a lado; cada tipo numa faixa. Arrastar uma barra para outro dia muda a data dela (mantendo a duração):
//   - post → PATCH /api/marketing/posts (pelo onMoverPost da página)
//   - campanha / evento → PATCH /api/marketing/acoes/[id] (data_inicio, data_fim)
//   - promoção → PATCH /api/marketing/promocoes (inicio, fim)
// Datas do agro são fixas (não arrastam). Quem não tem acesso a campanhas ou promoções vê a faixa vazia com o aviso.
// =============================================================================
import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchAuth } from '@/lib/auth/client';
import { STATUS_POST, type Midia, type RedeId, type StatusPost } from '@/lib/marketing/redes/redes';
import { DATAS_AGRO } from '@/lib/marketing/redes/datasAgro';
import { ATENCAO, BOM, BORDA, CAFES, FUNDO, INFO, MARCA, SUP2, SUP3, T1, T2, T3, ic } from './np';

// 27/11/2026 (docs/design-marketing.md): sem cinza e cor só com significado. Faixas em café; datas obrigatórias em
// atenção, boas em informação; post pela situação (ideia café, pronto informação, publicado bom, erro marca).
const COR_STATUS: Record<string, string> = { ideia: T3, pronto: INFO, agendado: INFO, publicado: BOM, parcial: ATENCAO, erro: MARCA };

export type PostFaixa = { id: string; titulo: string; quando: string | null; status: StatusPost; midia: Midia; redes: RedeId[] };
type Faixa = 'agro' | 'campanha' | 'promo' | 'post' | 'insta';
type Item = { id: string; faixa: Faixa; ini: string; fim: string; titulo: string; cor: string; icone: string; arrasta: boolean; imagem?: string | null; sub?: string; abrir: () => void };

const FUSO = 'America/Sao_Paulo';
const DIAS = 7;   // 27/11/2026: com 14 os cartões viravam "Bl Fr"; uma semana por vez
const soma = (d: string, n: number) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const entre = (a: string, b: string) => Math.round((new Date(`${b}T12:00:00Z`).getTime() - new Date(`${a}T12:00:00Z`).getTime()) / 864e5);
const hoje = () => new Date().toLocaleDateString('en-CA', { timeZone: FUSO });
const diaDe = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: FUSO });
const ehVideo = (u: string) => /\.(mp4|mov|webm)(\?|$)/i.test(u);



/** Empilha as barras que se cruzam em linhas diferentes dentro da faixa. */
function empilhar(itens: Item[]): (Item & { linha: number })[] {
  const fins: string[] = [];
  return [...itens].sort((a, b) => a.ini.localeCompare(b.ini) || b.fim.localeCompare(a.fim)).map((it) => {
    let l = fins.findIndex((f) => f < it.ini);
    if (l < 0) { l = fins.length; fins.push(it.fim); } else fins[l] = it.fim;
    return { ...it, linha: l };
  });
}

export default function CalendarioFaixas({ inicio, posts, podeEditar, onAbrirPost, onNovoPost, onMoverPost, onDataAgro }: {
  inicio: string; posts: PostFaixa[]; podeEditar: boolean
  onAbrirPost: (id: string) => void; onNovoPost: (dia: string) => void; onMoverPost: (id: string, dia: string) => void
  onDataAgro: (dia: string, nome: string) => void
}) {
  const [acoes, setAcoes] = useState<{ id: string; nome: string; tipo: string; status: string; data_inicio: string | null; data_fim: string | null }[] | null>(null);
  const [promos, setPromos] = useState<{ id: string; titulo: string; inicio: string | null; fim: string | null; ativo: boolean; post_id?: string | null }[] | null>(null);
  const [semAcesso, setSemAcesso] = useState<Partial<Record<Faixa, boolean>>>({});
  const [arrastando, setArrastando] = useState<{ it: Item; pega: number } | null>(null);
  const [alvo, setAlvo] = useState<{ faixa: Faixa; dia: string } | null>(null);
  const [aviso, setAviso] = useState('');
  const [insta, setInsta] = useState<{ id: string; quando: string; tipo: string | null; curtidas: number | null; comentarios: number | null; legenda: string | null; link: string | null; imagem: string | null }[] | null>(null);
  const [instaLido, setInstaLido] = useState<string | null>(null);

  // o que a Nova postou no Instagram nestes 14 dias (lê de novo o Instagram se a última leitura tem mais de 2 h)
  useEffect(() => {
    let vivo = true;
    fetchAuth(`/api/marketing/rivais?nossos=${inicio},${soma(inicio, DIAS - 1)}`).then(async (r) => {
      const j = await r.json().catch(() => ({}));
      if (!vivo) return;
      if (!r.ok || !j.ok) { setSemAcesso((x) => ({ ...x, insta: true })); setInsta([]); return; }
      setInsta(j.posts || []); setInstaLido(j.lidoEm || null);
    }).catch(() => { if (vivo) setInsta([]); });
    return () => { vivo = false; };
  }, [inicio]);

  const carregar = useCallback(async () => {
    const [ra, rp] = await Promise.all([fetchAuth('/api/marketing/acoes'), fetchAuth('/api/marketing/promocoes')]);
    const ja = await ra.json().catch(() => ({})), jp = await rp.json().catch(() => ({}));
    setSemAcesso((x) => ({ ...x, campanha: !ra.ok, promo: !rp.ok }));
    setAcoes(ra.ok ? ja.acoes || [] : []);
    setPromos(rp.ok ? jp.promocoes || [] : []);
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { carregar(); }, [carregar]);

  const dias = useMemo(() => Array.from({ length: DIAS }, (_, i) => soma(inicio, i)), [inicio]);
  const fimJanela = dias[DIAS - 1];

  const itens = useMemo(() => {
    const dentro = (ini: string, fim: string) => fim >= inicio && ini <= fimJanela;
    const l: Item[] = [];
    for (const d of DATAS_AGRO) {
      const fim = d.ate || d.d;
      if (d.prior >= 2 && dentro(d.d, fim)) l.push({ id: `agro:${d.d}:${d.nome}`, faixa: 'agro', ini: d.d, fim, titulo: d.nome.replace(/\s*\(.*\)$/, ''), cor: d.prior === 3 ? ATENCAO : INFO, icone: 'fa-wheat-awn', arrasta: false, abrir: () => onDataAgro(d.d, d.nome) });
    }
    for (const a of acoes || []) {
      if (!a.data_inicio || a.status === 'cancelada') continue;
      const ini = a.data_inicio.slice(0, 10), fim = (a.data_fim || a.data_inicio).slice(0, 10);
      if (dentro(ini, fim)) l.push({ id: a.id, faixa: 'campanha', ini, fim, titulo: a.nome, cor: CAFES[0], icone: a.tipo === 'feira' ? 'fa-tent' : 'fa-flag', arrasta: podeEditar, abrir: () => { window.location.href = `/marketing/${a.id}`; } });
    }
    for (const p of promos || []) {
      if (!p.inicio && !p.fim) continue;
      const ini = (p.inicio || p.fim)!.slice(0, 10), fim = (p.fim || p.inicio)!.slice(0, 10);
      if (dentro(ini, fim)) l.push({ id: p.id, faixa: 'promo', ini, fim, titulo: p.titulo, cor: p.ativo ? CAFES[1] : CAFES[3], icone: 'fa-tags', arrasta: podeEditar, sub: p.ativo ? undefined : 'desligada',
        abrir: () => { window.location.href = p.post_id ? `/marketing/conteudo?post=${p.post_id}` : '/marketing/promocoes'; } });
    }
    // Instagram: cada post do feed; os stories do dia viram uma barra só ("3 stories")
    const stories = new Map<string, { n: number; imagem: string | null; link: string | null }>();
    for (const p of insta || []) {
      const dia = diaDe(p.quando);
      if (!dentro(dia, dia)) continue;
      if (p.tipo === 'STORY') { const x = stories.get(dia) || { n: 0, imagem: p.imagem, link: p.link }; x.n++; stories.set(dia, x); continue; }
      const texto = (p.legenda || '').replace(/#S+/g, '').replace(/s+/g, ' ').trim();
      l.push({ id: `ig:${p.id}`, faixa: 'insta', ini: dia, fim: dia, titulo: texto.slice(0, 80) || 'Post sem texto', cor: BOM, icone: 'fa-heart', imagem: p.imagem,
        sub: `♥ ${(p.curtidas ?? 0).toLocaleString('pt-BR')}  ·  💬 ${p.comentarios ?? 0}`, arrasta: false, abrir: () => { if (p.link) window.open(p.link, '_blank', 'noopener'); } });
    }
    for (const [dia, x] of stories) l.push({ id: `igs:${dia}`, faixa: 'insta', ini: dia, fim: dia, titulo: `${x.n} stor${x.n === 1 ? 'y' : 'ies'}`, cor: BOM, icone: 'fa-circle-play', imagem: x.imagem,
      sub: 'stories do dia', arrasta: false, abrir: () => { if (x.link) window.open(x.link, '_blank', 'noopener'); } });

    for (const p of posts) {
      if (!p.quando) continue;
      const dia = diaDe(p.quando);
      if (!dentro(dia, dia)) continue;
      const s = STATUS_POST[p.status] || STATUS_POST.ideia;
      const corPost = COR_STATUS[p.status] || T3;
      const img = [p.midia?.feed, p.midia?.vertical, p.midia?.video].find(Boolean) || null;
      l.push({ id: p.id, faixa: 'post', ini: dia, fim: dia, titulo: p.titulo, cor: corPost, icone: s.icone, imagem: img, sub: s.nome,
        arrasta: podeEditar && !['publicado', 'parcial'].includes(p.status), abrir: () => onAbrirPost(p.id) });
    }
    return l;
  }, [acoes, promos, posts, insta, inicio, fimJanela, podeEditar, onAbrirPost, onDataAgro]);

  async function soltar(dia: string) {
    const a = arrastando; setArrastando(null); setAlvo(null);
    if (!a) return;
    const faixa = a.it.faixa;
    const delta = entre(soma(a.it.ini, a.pega), dia);
    if (!delta) return;
    const ini = soma(a.it.ini, delta), fim = soma(a.it.fim, delta);
    setAviso('');
    if (faixa === 'post') { onMoverPost(a.it.id, ini); return; }
    // mostra já no lugar novo; se der erro, volta
    if (faixa === 'campanha') setAcoes((l) => (l || []).map((x) => x.id === a.it.id ? { ...x, data_inicio: ini, data_fim: x.data_fim ? fim : null } : x));
    if (faixa === 'promo') setPromos((l) => (l || []).map((x) => x.id === a.it.id ? { ...x, inicio: x.inicio ? ini : null, fim: x.fim ? fim : null } : x));
    const r = faixa === 'campanha'
      ? await fetchAuth(`/api/marketing/acoes/${a.it.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data_inicio: ini, data_fim: fim }) })
      : await fetchAuth('/api/marketing/promocoes', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: a.it.id, inicio: ini, fim }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.ok === false || j.error) setAviso(`Não consegui mudar a data de "${a.it.titulo}": ${j.erro || j.error || 'erro ao gravar'}`);
    else if (faixa === 'campanha') setAviso(`"${a.it.titulo}" agora começa em ${ini.split('-').reverse().slice(0, 2).join('/')}. Os posts automáticos da data nova aparecem em alguns minutos.`);
    await carregar();
  }

  const hj = hoje();
  const faixasTopo = empilhar(itens.filter((i) => i.faixa === 'campanha' || i.faixa === 'promo'));
  const linhasTopo = faixasTopo.length ? Math.max(...faixasTopo.map((i) => i.linha + 1)) : 0;
  const doDia = (d: string, f: Faixa) => itens.filter((i) => i.faixa === f && i.ini <= d && i.fim >= d);
  const COLS = `repeat(${DIAS}, minmax(0, 1fr))`;
  const soltarNoDia = (d: string) => ({
    onDragOver: (e: React.DragEvent) => { if (arrastando) { e.preventDefault(); if (alvo?.dia !== d) setAlvo({ faixa: arrastando.it.faixa, dia: d }); } },
    onDrop: (e: React.DragEvent) => { e.preventDefault(); soltar(d); },
  });
  const pegar = (it: Item, pega: number) => ({
    draggable: it.arrasta,
    onDragStart: (e: React.DragEvent) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', it.id); setArrastando({ it, pega }); },
    onDragEnd: () => { setArrastando(null); setAlvo(null); },
  });
  const miniatura = (img: string | null | undefined, cor: string) => (
    <span style={{ width: '100%', aspectRatio: '4 / 5', maxHeight: 150, borderRadius: 10, overflow: 'hidden', display: 'grid', placeItems: 'center', background: SUP2, color: cor }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {img && !ehVideo(img) ? <img src={img} alt="" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top' }} /> : ic(img ? 'fa-film' : 'fa-image')}
    </span>
  );

  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {aviso && <span style={{ fontSize: 13, padding: '8px 12px', borderRadius: 10, background: 'var(--nt-info-suave, #E6F0F8)', color: INFO }}>{ic('fa-circle-info')} {aviso}</span>}
      <div style={{ border: `1px solid ${BORDA}`, borderRadius: 16, overflow: 'hidden', background: FUNDO }}>
        {/* cabeçalho: dia + datas do agro daquele dia */}
        <div style={{ display: 'grid', gridTemplateColumns: COLS, background: SUP2 }}>
          {dias.map((d, k) => {
            const dt = new Date(`${d}T12:00:00Z`);
            return (
              <div key={d} style={{ display: 'grid', gap: 6, alignContent: 'start', padding: '10px 10px 8px', borderLeft: k ? `1px solid ${BORDA}` : 'none', background: d === hj ? 'var(--nt-info-suave, #E6F0F8)' : 'transparent' }}>
                <span style={{ display: 'flex', alignItems: 'baseline', gap: 6, color: d === hj ? INFO : T2 }}>
                  <span style={{ fontSize: 13, textTransform: 'capitalize' }}>{dt.toLocaleDateString('pt-BR', { weekday: 'short', timeZone: 'UTC' }).replace('.', '')}</span>
                  <span style={{ fontSize: 24, fontWeight: 600, color: d === hj ? INFO : T1, lineHeight: 1 }}>{dt.getUTCDate()}</span>
                  {d === hj && <span style={{ fontSize: 13, fontWeight: 600 }}>hoje</span>}
                </span>
                {doDia(d, 'agro').map((it) => (
                  <button key={it.id} type="button" onClick={it.abrir} title={`${it.titulo} · toque para criar o post da data`}
                    style={{ font: 'inherit', fontSize: 13, textAlign: 'left', border: 'none', cursor: 'pointer', padding: '3px 8px', borderRadius: 999, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                      background: it.cor === ATENCAO ? 'var(--nt-atencao-suave, #FDF3E1)' : 'var(--nt-info-suave, #E6F0F8)', color: it.cor }}>
                    {ic('fa-wheat-awn')} {it.titulo}
                  </button>
                ))}
              </div>
            );
          })}
        </div>

        {/* campanhas e promoções: faixa fina atravessando os dias (arrasta para mudar a data) */}
        {linhasTopo > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: COLS, gridTemplateRows: `repeat(${linhasTopo}, 34px)`, padding: '6px 0', borderTop: `1px solid ${BORDA}`, borderBottom: `1px solid ${BORDA}`, position: 'relative' }}>
            {dias.map((d, k) => <span key={d} {...soltarNoDia(d)} style={{ gridColumn: k + 1, gridRow: '1 / -1', margin: '-6px 0', borderLeft: k ? `1px solid ${BORDA}` : 'none', background: alvo?.dia === d && arrastando && arrastando.it.faixa !== 'post' ? SUP3 : 'transparent' }} />)}
            {faixasTopo.map((it) => {
              const c0 = Math.max(0, entre(inicio, it.ini)), c1 = Math.min(DIAS - 1, entre(inicio, it.fim));
              return (
                <button key={it.id} type="button" {...pegar(it, 0)} onClick={it.abrir}
                  onMouseDown={(e) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); (e.currentTarget as HTMLElement).dataset.pega = String(Math.floor(((e.clientX - r.left) / r.width) * (c1 - c0 + 1)) + c0 - entre(inicio, it.ini)); }}
                  onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; setArrastando({ it, pega: Number((e.currentTarget as HTMLElement).dataset.pega) || 0 }); }}
                  title={`${it.faixa === 'promo' ? 'Promoção' : 'Campanha'}: ${it.titulo} · ${it.ini.split('-').reverse().slice(0, 2).join('/')} a ${it.fim.split('-').reverse().slice(0, 2).join('/')}${it.arrasta ? ' · arraste para mudar a data' : ''}`}
                  style={{ gridColumn: `${c0 + 1} / ${c1 + 2}`, gridRow: it.linha + 1, zIndex: 1, margin: '3px 6px', minWidth: 0, font: 'inherit', fontSize: 13, fontWeight: 600, textAlign: 'left',
                    cursor: it.arrasta ? 'grab' : 'pointer', opacity: arrastando?.it.id === it.id ? 0.45 : 1, display: 'flex', gap: 6, alignItems: 'center', padding: '0 10px',
                    whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', borderRadius: 999, border: 'none', background: it.faixa === 'promo' ? 'var(--nt-atencao-suave, #FDF3E1)' : SUP3, color: it.faixa === 'promo' ? ATENCAO : T1 }}>
                  {ic(it.faixa === 'promo' ? 'fa-tags' : it.icone)}<span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{it.titulo}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* os dias: posts planejados, o que saiu no Instagram e "+ criar" */}
        <div style={{ display: 'grid', gridTemplateColumns: COLS, minHeight: 260 }}>
          {dias.map((d, k) => {
            const planejados = doDia(d, 'post'), saiu = doDia(d, 'insta');
            const eAlvo = alvo?.dia === d && arrastando?.it.faixa === 'post';
            return (
              <div key={d} {...soltarNoDia(d)} style={{ display: 'grid', gap: 8, alignContent: 'start', padding: 8, borderLeft: k ? `1px solid ${BORDA}` : 'none',
                background: eAlvo ? SUP3 : d === hj ? 'color-mix(in srgb, var(--nt-info-suave, #E6F0F8) 45%, transparent)' : 'transparent' }}>
                {planejados.map((it) => (
                  <button key={it.id} type="button" className="np-sobe" {...pegar(it, 0)} onClick={it.abrir} title={`${it.titulo} · ${it.sub}${it.arrasta ? ' · arraste para outro dia' : ''}`}
                    style={{ display: 'grid', gap: 6, padding: 6, borderRadius: 12, border: `1px solid ${BORDA}`, background: FUNDO, font: 'inherit', textAlign: 'left', color: T1,
                      cursor: it.arrasta ? 'grab' : 'pointer', opacity: arrastando?.it.id === it.id ? 0.45 : 1 }}>
                    {miniatura(it.imagem, it.cor)}
                    <span style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.3, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{it.titulo}</span>
                    <span style={{ justifySelf: 'start', fontSize: 13, padding: '1px 8px', borderRadius: 999, color: it.cor, background: SUP2 }}>{ic(it.icone)} {it.sub}</span>
                  </button>
                ))}
                {saiu.map((it) => (
                  <button key={it.id} type="button" onClick={it.abrir} title="Saiu no Instagram · toque para abrir"
                    style={{ display: 'grid', gridTemplateColumns: '44px 1fr', gap: 8, alignItems: 'center', padding: 6, borderRadius: 12, border: 'none', font: 'inherit', textAlign: 'left', cursor: 'pointer',
                      background: 'var(--nt-bom-suave, #E7F4EC)', color: BOM }}>
                    <span style={{ width: 44, height: 44, borderRadius: 8, overflow: 'hidden', background: FUNDO, display: 'grid', placeItems: 'center' }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {it.imagem ? <img src={it.imagem} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <i className="fa-brands fa-instagram" />}
                    </span>
                    <span style={{ display: 'grid', gap: 1, minWidth: 0 }}>
                      <span style={{ fontSize: 13, fontWeight: 600 }}><i className="fa-brands fa-instagram" /> {it.id.startsWith('igs:') ? it.titulo : 'Saiu no Insta'}</span>
                      <span style={{ fontSize: 13 }}>{it.id.startsWith('igs:') ? 'stories do dia' : it.sub}</span>
                    </span>
                  </button>
                ))}
                {podeEditar && d >= hj && (
                  <button type="button" onClick={() => onNovoPost(d)}
                    style={{ font: 'inherit', fontSize: 13, padding: '8px 6px', borderRadius: 10, cursor: 'pointer', color: T2, background: 'transparent', border: `1px dashed ${'var(--nt-borda-forte, #D6C4B0)'}` }}>
                    {ic('fa-plus')} Criar post
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
      {(semAcesso.insta || semAcesso.campanha) && <span style={{ fontSize: 13, color: T3 }}>{semAcesso.insta ? 'O Instagram não está ligado, então não aparece o que saiu. ' : ''}{semAcesso.campanha ? 'Campanhas não aparecem para quem não tem acesso a elas.' : ''}</span>}
      {instaLido && <span style={{ fontSize: 13, color: T3 }}><i className="fa-brands fa-instagram" /> Verde = saiu no Instagram (lido em {new Date(instaLido).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}). Arraste um post ou uma campanha para mudar a data.</span>}
    </div>
  );
}
