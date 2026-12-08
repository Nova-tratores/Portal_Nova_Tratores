'use client';
// =============================================================================
// Modo revisão dos pontos fortes (07/12/2026, prompt-redesign-conteudo.md, Etapa 3; modelo "revisão de cartões").
// Um ponto por vez, em cartão grande, com a fonte (folder/ficha/manual + página) e 3 botões: Aprovar · Pular · Tirar
// (atalhos A, →, R). "Só máquinas do estoque" ligado por padrão. Usa a mesma API da biblioteca (PATCH situacao).
// =============================================================================
import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchAuth } from '@/lib/auth/client';
import type { Ficha, Ponto } from '@/lib/marketing/robo/pontosFortes';
import { MARCA, T1, T2, bt, ic } from './np';

const VERDE = '#16A34A', CREME = '#FBF7F1', BORDA = '#EADFD2';
type Item = { modelo: string; tipo: string | null; ponto: Ponto };

export default function RevisaoPontos({ onFechar, onMudou }: { onFechar: () => void; onMudou: () => void }) {
  const [fichas, setFichas] = useState<Ficha[] | null>(null);
  const [estoque, setEstoque] = useState<string[]>([]);
  const [soEstoque, setSoEstoque] = useState(true);
  const [pulados, setPulados] = useState<string[]>([]);
  const [feitos, setFeitos] = useState(0);
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState('');
  const ler = useCallback(async () => {
    const r = await fetchAuth('/api/marketing/pontos'); const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) { setErro(j.erro || 'Não consegui ler os pontos.'); setFichas([]); return; }
    setFichas(j.fichas); setEstoque(j.estoque || []);
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { ler(); }, [ler]);

  const fila: Item[] = useMemo(() => (fichas || [])
    .filter((f) => !soEstoque || estoque.includes(f.modelo))
    .flatMap((f) => f.pontos.filter((p) => p.situacao === 'rascunho').map((ponto) => ({ modelo: f.modelo, tipo: f.tipo, ponto })))
    .filter((x) => !pulados.includes(x.ponto.id)), [fichas, estoque, soEstoque, pulados]);
  const total = (fichas || []).reduce((s, f) => s + f.pontos.length, 0);
  const aprovados = (fichas || []).reduce((s, f) => s + f.pontos.filter((p) => p.situacao === 'aprovado').length, 0);
  const atual = fila[0];

  const decidir = useCallback(async (situacao: 'aprovado' | 'fora' | null) => {
    if (!atual || gravando) return;
    if (!situacao) { setPulados((l) => [...l, atual.ponto.id]); return; }
    setGravando(true); setErro('');
    try {
      const r = await fetchAuth('/api/marketing/pontos', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ modelo: atual.modelo, ponto_id: atual.ponto.id, situacao }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) { setErro(j.erro || 'Não consegui gravar.'); return; }
      setFichas((fs) => (fs || []).map((f) => (f.modelo === atual.modelo ? j.ficha : f)));
      setFeitos((n) => n + 1); onMudou();
    } finally { setGravando(false); }
  }, [atual, gravando, onMudou]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.key === 'a' || e.key === 'A') decidir('aprovado');
      else if (e.key === 'ArrowRight') decidir(null);
      else if (e.key === 'r' || e.key === 'R') decidir('fora');
      else if (e.key === 'Escape') onFechar();
    };
    window.addEventListener('keydown', tecla); return () => window.removeEventListener('keydown', tecla);
  }, [decidir, onFechar]);

  const grande = (cor: string, cheio: boolean): React.CSSProperties => ({ ...bt(cor, cheio), flex: 1, justifyContent: 'center', minHeight: 56, fontSize: 16 });
  return (
    <div role="dialog" aria-modal="true" onClick={onFechar} style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(22,18,14,.45)', display: 'grid', placeItems: 'center', padding: 12 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: 'min(640px, 100%)', maxHeight: '94vh', overflowY: 'auto', background: '#fff', color: T1, borderRadius: 20, padding: 22, display: 'grid', gap: 16 }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <b style={{ fontSize: 19, flex: 1 }}>Revisar pontos fortes</b>
          <button type="button" onClick={() => setSoEstoque(!soEstoque)} style={{ ...bt(soEstoque ? MARCA : T1, soEstoque), minHeight: 40 }}>{ic('fa-warehouse')}Só máquinas do estoque</button>
          <button type="button" onClick={onFechar} style={{ ...bt(T1), minHeight: 40 }}>{ic('fa-xmark')}Fechar</button>
        </div>
        <div style={{ display: 'grid', gap: 6 }}>
          <span style={{ fontSize: 14 }}><b style={{ fontSize: 22, color: VERDE }}>{aprovados}</b> de {total} aprovados{feitos ? ` · ${feitos} decididos agora` : ''} · faltam {fila.length} nesta seleção</span>
          <span style={{ height: 8, borderRadius: 99, background: CREME, overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', width: `${total ? (aprovados / total) * 100 : 0}%`, background: VERDE }} /></span>
        </div>
        {erro && <span style={{ color: MARCA, fontSize: 13.5 }}>{erro}</span>}
        {fichas === null ? <span style={{ color: T2 }}>{ic('fa-spinner fa-spin')} Carregando…</span>
          : !atual ? (
            <div style={{ display: 'grid', gap: 10, padding: 20, borderRadius: 16, background: CREME, textAlign: 'center' }}>
              <span style={{ fontSize: 30, color: VERDE }}>{ic('fa-circle-check')}</span>
              <b>Nada para revisar aqui.</b>
              <span style={{ fontSize: 13.5, color: T2 }}>{soEstoque ? 'Desligue "Só máquinas do estoque" para ver as outras máquinas.' : pulados.length ? 'Você pulou alguns; feche e abra de novo para vê-los.' : 'Todos os pontos já foram decididos.'}</span>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 12, padding: 20, borderRadius: 18, border: `1px solid ${BORDA}`, background: CREME }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: MARCA, letterSpacing: 0.5 }}>{atual.modelo.toUpperCase()}{atual.tipo ? ` · ${atual.tipo}` : ''}</span>
              <b style={{ fontSize: 22, lineHeight: 1.25 }}>{atual.ponto.titulo}</b>
              <span style={{ fontSize: 16.5, lineHeight: 1.55 }}>{atual.ponto.texto}</span>
              {atual.ponto.numero && <span style={{ fontSize: 15, fontWeight: 700 }}>{ic('fa-hashtag')} {atual.ponto.numero}</span>}
              <span style={{ fontSize: 13, color: T2 }}>{ic(atual.ponto.origem === 'manual' ? 'fa-book' : 'fa-file-pdf')} {atual.ponto.fonte}{atual.ponto.pagina ? `, pág. ${atual.ponto.pagina}` : ''}</span>
            </div>
          )}
        {atual && (
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" disabled={gravando} onClick={() => decidir('aprovado')} style={grande(VERDE, true)}>{ic('fa-check')}Aprovar <small style={{ opacity: 0.8 }}>(A)</small></button>
            <button type="button" disabled={gravando} onClick={() => decidir(null)} style={grande(T1, false)}>{ic('fa-forward')}Pular <small style={{ opacity: 0.7 }}>(→)</small></button>
            <button type="button" disabled={gravando} onClick={() => decidir('fora')} style={grande(MARCA, false)}>{ic('fa-xmark')}Tirar <small style={{ opacity: 0.7 }}>(R)</small></button>
          </div>
        )}
        <span style={{ fontSize: 12.5, color: T2 }}>Aprovar = o robô pode usar este ponto nos anúncios. Tirar = nunca usar (dá para voltar em “Ver por máquina”).</span>
      </div>
    </div>
  );
}
