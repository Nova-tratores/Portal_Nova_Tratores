'use client';
// Biblioteca de pontos fortes + fila de assuntos (07/12/2026). José: "uma biblioteca de pontos fortes de cada máquina,
// pra anunciar mesmo" · "uma fila pronta, com os assuntos que vai falar". API: /api/marketing/pontos.
// Cada ponto veio de um folder, ficha técnica ou manual (arquivo + página). O robô só usa ponto APROVADO.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchAuth } from '@/lib/auth/client';
import { ATENCAO, AZUL, BOM, MARCA, NEUTRO, T1, T2, T3, bt, campoNP, ic } from './np';

type Ponto = { id: string; titulo: string; texto: string; numero: string | null; fonte: string; pagina: number | null; situacao: 'rascunho' | 'aprovado' | 'fora'; origem: string };
type Ficha = { modelo: string; marca: string | null; tipo: string | null; pontos: Ponto[]; observacao: string | null; numeros: Record<string, unknown> };
type ItemFila = { id: string; ordem: number; modelo: string; ponto_id: string; formato: 'story' | 'feed' };

const COR_SIT = { aprovado: BOM, rascunho: ATENCAO, fora: NEUTRO } as const;
const NOME_SIT = { aprovado: 'Aprovado', rascunho: 'Para conferir', fora: 'Fora' } as const;
const pequeno = (cor: string, cheio = false) => ({ ...bt(cor, cheio), minHeight: 30, padding: '3px 10px', fontSize: 12.5, gap: 5, borderRadius: 8 });
// 07/12/2026 (José: "cores ruins para ler"): letra do selo escurecida, fundo um pouco mais forte
const chip = (txt: string, cor: string) => <span style={{ fontSize: 11.5, fontWeight: 600, padding: '2px 9px', borderRadius: 999, color: `color-mix(in srgb, ${cor} 70%, #111)`, background: `color-mix(in srgb, ${cor} 14%, transparent)`, whiteSpace: 'nowrap' }}>{txt}</span>;

export default function BibliotecaPontos({ podeEditar }: { podeEditar: boolean }) {
  const [fichas, setFichas] = useState<Ficha[]>([]);
  const [fila, setFila] = useState<ItemFila[]>([]);
  const [estoque, setEstoque] = useState<string[]>([]);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [aberta, setAberta] = useState<string | null>(null);
  const [busca, setBusca] = useState('');
  const [soEstoque, setSoEstoque] = useState(false);
  const [editando, setEditando] = useState<{ modelo: string; id: string; titulo: string; texto: string } | null>(null);
  const [fazendo, setFazendo] = useState('');

  const carregar = useCallback(async () => {
    try {
      const r = await fetchAuth('/api/marketing/pontos'); const j = await r.json();
      if (!r.ok || !j.ok) { setErro(j.erro || 'Não consegui abrir a biblioteca.'); return; }
      setFichas(j.fichas); setFila(j.fila); setEstoque(j.estoque || []); setErro('');
    } finally { setCarregando(false); }
  }, []);
  useEffect(() => { carregar(); }, [carregar]);

  async function mudar(modelo: string, ponto_id: string, corpo: Record<string, unknown>) {
    setFazendo(`${modelo}|${ponto_id}`);
    try {
      const r = await fetchAuth('/api/marketing/pontos', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ modelo, ponto_id, ...corpo }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) { setErro(j.erro || 'Não deu certo.'); return; }
      setFichas((fs) => fs.map((f) => (f.modelo === modelo ? j.ficha : f)));
      if (corpo.situacao && corpo.situacao !== 'aprovado') carregar();   // saiu da fila
    } finally { setFazendo(''); }
  }
  async function aprovarTodos(f: Ficha) {
    for (const p of f.pontos.filter((x) => x.situacao === 'rascunho')) await mudar(f.modelo, p.id, { situacao: 'aprovado' });
  }
  async function mexerFila(corpo: Record<string, unknown>, chave: string) {
    setFazendo(chave);
    try {
      const r = await fetchAuth('/api/marketing/pontos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) { setErro(j.erro || 'Não deu certo.'); return; }
      setFila(j.fila);
      if (corpo.montar && !j.entraram) setErro('Nenhum assunto novo: aprove pontos fortes primeiro (a fila só usa ponto aprovado).');
    } finally { setFazendo(''); }
  }

  const pontoDe = useMemo(() => new Map(fichas.flatMap((f) => f.pontos.map((p) => [`${f.modelo}|${p.id}`, p] as const))), [fichas]);
  const lista = fichas
    .filter((f) => !soEstoque || estoque.includes(f.modelo))
    .filter((f) => !busca || `${f.modelo} ${f.tipo}`.toLowerCase().includes(busca.toLowerCase()))
    .sort((a, b) => Number(estoque.includes(b.modelo)) - Number(estoque.includes(a.modelo)));
  const total = fichas.reduce((s, f) => s + f.pontos.length, 0);
  const aprovados = fichas.reduce((s, f) => s + f.pontos.filter((p) => p.situacao === 'aprovado').length, 0);

  if (carregando) return <span style={{ fontSize: 13, color: T3 }}>{ic('fa-spinner fa-spin')} Abrindo a biblioteca…</span>;

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      {erro && <span style={{ fontSize: 13, color: '#dc2626' }}>{erro}</span>}

      {/* ── fila de assuntos ── */}
      <div style={{ display: 'grid', gap: 8, padding: 12, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontWeight: 600, color: T1 }}>{ic('fa-list-ol')} Fila de assuntos ({fila.length})</span>
          <span style={{ fontSize: 12.5, color: T2, flex: '1 1 200px' }}>Os próximos anúncios: máquina + o ponto forte que vai falar. O robô do estoque segue esta ordem.</span>
          {podeEditar && <button type="button" style={pequeno(MARCA, true)} disabled={!!fazendo} onClick={() => mexerFila({ montar: 20 }, 'montar')}>{ic(fazendo === 'montar' ? 'fa-spinner fa-spin' : 'fa-wand-magic-sparkles')}Completar fila (+20)</button>}
        </div>
        {fila.length ? fila.slice(0, 30).map((x, i) => {
          const p = pontoDe.get(`${x.modelo}|${x.ponto_id}`);
          return (
            <div key={x.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, padding: '6px 8px', borderRadius: 8, background: i === 0 ? `color-mix(in srgb, ${MARCA} 6%, transparent)` : 'transparent' }}>
              <span style={{ width: 22, textAlign: 'right', color: T3 }}>{i + 1}.</span>
              <span style={{ flex: 1, minWidth: 0 }}><b style={{ color: T1 }}>{x.modelo}</b><span style={{ color: T2 }}> · {p?.titulo || 'ponto removido'}</span></span>
              {chip(x.formato === 'feed' ? 'Feed' : 'Story', x.formato === 'feed' ? AZUL : MARCA)}
              {podeEditar && <>
                <button type="button" title="Subir" style={pequeno(NEUTRO)} disabled={!!fazendo || i === 0} onClick={() => mexerFila({ fila: { id: x.id, acao: 'subir' } }, x.id)}>{ic('fa-arrow-up')}</button>
                <button type="button" title="Descer" style={pequeno(NEUTRO)} disabled={!!fazendo || i === fila.length - 1} onClick={() => mexerFila({ fila: { id: x.id, acao: 'descer' } }, x.id)}>{ic('fa-arrow-down')}</button>
                <button type="button" title="Tirar da fila" style={pequeno(NEUTRO)} disabled={!!fazendo} onClick={() => mexerFila({ fila: { id: x.id, acao: 'tirar' } }, x.id)}>{ic('fa-xmark')}</button>
              </>}
            </div>
          );
        }) : <span style={{ fontSize: 13, color: T3 }}>Fila vazia. Aprove os pontos fortes abaixo e toque em “Completar fila”.</span>}
      </div>

      {/* ── biblioteca ── */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <span style={{ fontSize: 13, color: T2 }}>{fichas.length} máquinas · {aprovados} de {total} pontos aprovados</span>
        <input style={{ ...campoNP, maxWidth: 240, minHeight: 34 }} placeholder="Buscar máquina" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <button type="button" style={pequeno(soEstoque ? MARCA : NEUTRO, soEstoque)} onClick={() => setSoEstoque((v) => !v)}>{ic('fa-warehouse')}Só do estoque ({estoque.length})</button>
      </div>
      <div style={{ display: 'grid', gap: 8 }}>
        {lista.map((f) => {
          const ab = aberta === f.modelo, nAp = f.pontos.filter((p) => p.situacao === 'aprovado').length, nRas = f.pontos.filter((p) => p.situacao === 'rascunho').length;
          return (
            <div key={f.modelo} style={{ borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)' }}>
              <button type="button" onClick={() => setAberta(ab ? null : f.modelo)} style={{ all: 'unset', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', width: '100%', boxSizing: 'border-box', flexWrap: 'wrap' }}>
                <span style={{ fontWeight: 600, color: T1 }}>{f.modelo}</span>
                {f.tipo && chip(f.tipo, NEUTRO)}
                {estoque.includes(f.modelo) && chip('No estoque', MARCA)}
                <span style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>{nAp > 0 && chip(`${nAp} aprovados`, BOM)}{nRas > 0 && chip(`${nRas} para conferir`, ATENCAO)}</span>
                {ic(ab ? 'fa-chevron-up' : 'fa-chevron-down')}
              </button>
              {ab && (
                <div style={{ display: 'grid', gap: 8, padding: '0 12px 12px' }}>
                  {f.observacao && (
                    <div style={{ display: 'grid', gap: 3, padding: '8px 12px', borderRadius: 10, background: 'var(--nt-superficie-2, #F6F6F7)', borderLeft: `3px solid ${ATENCAO}` }}>
                      <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: 0.6, textTransform: 'uppercase', color: T2 }}><span style={{ color: ATENCAO }}>{ic('fa-triangle-exclamation')}</span> Atenção</span>
                      <span style={{ fontSize: 13, color: T1, lineHeight: 1.5 }}>{f.observacao}</span>
                    </div>
                  )}
                  {podeEditar && nRas > 0 && <button type="button" style={{ ...pequeno(BOM), width: 'fit-content' }} disabled={!!fazendo} onClick={() => aprovarTodos(f)}>{ic('fa-check-double')}Aprovar os {nRas} desta máquina</button>}
                  {f.pontos.map((p) => {
                    const ed = editando?.modelo === f.modelo && editando.id === p.id, ocupado = fazendo === `${f.modelo}|${p.id}`;
                    return (
                      <div key={p.id} style={{ display: 'grid', gap: 4, padding: 10, borderRadius: 10, border: `1px solid color-mix(in srgb, ${COR_SIT[p.situacao]} 30%, var(--border))`, opacity: p.situacao === 'fora' ? 0.55 : 1 }}>
                        {ed ? (
                          <>
                            <input style={{ ...campoNP, minHeight: 34 }} value={editando.titulo} maxLength={80} onChange={(e) => setEditando({ ...editando, titulo: e.target.value })} />
                            <textarea style={{ ...campoNP, minHeight: 60, resize: 'vertical' }} value={editando.texto} maxLength={300} onChange={(e) => setEditando({ ...editando, texto: e.target.value })} />
                            <span style={{ display: 'flex', gap: 6 }}>
                              <button type="button" style={pequeno(BOM, true)} onClick={async () => { await mudar(f.modelo, p.id, { titulo: editando.titulo, texto: editando.texto }); setEditando(null); }}>{ic('fa-check')}Salvar</button>
                              <button type="button" style={pequeno(NEUTRO)} onClick={() => setEditando(null)}>Cancelar</button>
                            </span>
                          </>
                        ) : (
                          <>
                            <span style={{ display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap' }}>
                              <b style={{ color: T1, fontSize: 14 }}>{p.titulo}</b>
                              {p.numero && chip(p.numero, AZUL)}
                              {chip(NOME_SIT[p.situacao], COR_SIT[p.situacao])}
                            </span>
                            <span style={{ fontSize: 13.5, color: T1, lineHeight: 1.5 }}>{p.texto}</span>
                            <span style={{ fontSize: 11.5, color: T2 }}>{ic(p.origem === 'manual' ? 'fa-book' : 'fa-file-pdf')} {p.fonte}{p.pagina ? `, pág. ${p.pagina}` : ''}</span>
                          </>
                        )}
                        {podeEditar && !ed && (
                          <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            {p.situacao !== 'aprovado' && <button type="button" style={pequeno(BOM)} disabled={ocupado} onClick={() => mudar(f.modelo, p.id, { situacao: 'aprovado' })}>{ic('fa-check')}Aprovar</button>}
                            {p.situacao !== 'fora' && <button type="button" style={pequeno(NEUTRO)} disabled={ocupado} onClick={() => mudar(f.modelo, p.id, { situacao: 'fora' })}>{ic('fa-xmark')}Tirar</button>}
                            {p.situacao === 'fora' && <button type="button" style={pequeno(NEUTRO)} disabled={ocupado} onClick={() => mudar(f.modelo, p.id, { situacao: 'rascunho' })}>{ic('fa-rotate-left')}Voltar</button>}
                            <button type="button" style={pequeno(NEUTRO)} disabled={ocupado} onClick={() => setEditando({ modelo: f.modelo, id: p.id, titulo: p.titulo, texto: p.texto })}>{ic('fa-pen')}Corrigir</button>
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
