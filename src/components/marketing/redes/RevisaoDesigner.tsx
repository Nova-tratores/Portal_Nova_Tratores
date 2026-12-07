'use client';
// =============================================================================
// Revisão do designer (04/12/2026). José: "com aprovação do designer ... que ele analise como um designer e marketing
// profissional, de forma que consiga dar dicas do que melhorar para o post ficar o mais profissional possível".
// Mostra a nota do diretor de arte (lib/marketing/robo/diretorArte.ts), o que está ruim e as dicas. Toda arte guardada
// no "Editar arte" é revisada de novo; o botão pede uma revisão da arte como está.
// =============================================================================
import { useState } from 'react';
import { fetchAuth } from '@/lib/auth/client';
import type { Camadas } from '@/lib/marketing/robo/paletas';
import { ATENCAO, BOM, NEUTRO, Secao, T2, bt, ic } from './np';

type Revisao = NonNullable<Camadas['revisao']>;

export default function RevisaoDesigner({ postId, revisao, podeEditar, onMudou }: { postId: string; revisao?: Revisao; podeEditar: boolean; onMudou: (arte: Camadas) => void }) {
  const [pedindo, setPedindo] = useState(false);
  const [erro, setErro] = useState('');
  async function pedir() {
    setPedindo(true); setErro('');
    try {
      const res = await fetchAuth('/api/marketing/posts/arte', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: postId, revisar: true }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok) { setErro(j.erro || 'Não consegui pedir a revisão.'); return; }
      onMudou(j.arte);
    } finally { setPedindo(false); }
  }
  const cor = !revisao ? NEUTRO : revisao.aprovado ? BOM : ATENCAO;
  const lista = (titulo: string, itens: string[], icone: string, c: string) => itens.length > 0 && (
    <div style={{ display: 'grid', gap: 6 }}>
      <b style={{ fontWeight: 600, fontSize: 14 }}>{titulo}</b>
      {itens.map((x, i) => <span key={i} style={{ display: 'flex', gap: 8, fontSize: 13.5, lineHeight: 1.45 }}><span style={{ color: c, flex: 'none' }}>{ic(icone)}</span>{x}</span>)}
    </div>
  );
  return (
    <Secao icone="fa-palette" titulo="Revisão do designer"
      sub={revisao ? `${revisao.aprovado ? 'Conferência ok' : 'Não passou na conferência, veja o que falhou'} · nota de gosto ${revisao.nota}/10 (só informação). Toda arte guardada passa por aqui de novo` : 'Ainda sem revisão. Peça uma para ver a conferência e as dicas'}>
      <div style={{ display: 'grid', gap: 14 }}>
        {revisao && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, justifySelf: 'start', padding: '6px 12px', borderRadius: 999, fontSize: 14, fontWeight: 600, color: cor, background: `color-mix(in srgb, ${cor} 12%, transparent)` }}>
            {ic(revisao.aprovado ? 'fa-circle-check' : 'fa-triangle-exclamation')} {revisao.aprovado ? 'Conferência ok' : 'Conferência: falhou'}
          </span>
        )}
        {revisao && lista('O que está pegando', revisao.problemas, 'fa-circle-exclamation', ATENCAO)}
        {revisao && lista('Dicas para ficar profissional', revisao.dicas || [], 'fa-lightbulb', BOM)}
        {podeEditar && (
          <button type="button" style={{ ...bt(NEUTRO), justifySelf: 'start' }} disabled={pedindo} onClick={pedir}>
            {ic(pedindo ? 'fa-spinner fa-spin' : 'fa-rotate')}{pedindo ? 'O designer está olhando… (uns 30 s)' : 'Pedir nova revisão'}
          </button>
        )}
        {erro && <span style={{ fontSize: 13, color: ATENCAO }}>{erro}</span>}
        {!revisao && !podeEditar && <span style={{ fontSize: 13, color: T2 }}>Sem revisão ainda.</span>}
      </div>
    </Secao>
  );
}
