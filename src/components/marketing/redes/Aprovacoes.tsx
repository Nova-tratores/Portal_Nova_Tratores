'use client';
// =============================================================================
// Aprovações do post (04/12/2026). José: "no mínimo precisa de 2 pessoas para postar e cada post marca quem aprovou
// ou se olhou e, se faltar uma autorização, a gente consegue cutucar alguém para aprovar".
// Regra em lib/marketing/redes/aprovacao.ts. Quem é aprovador e abre o post fica marcado como "olhou".
// =============================================================================
import { useEffect, useRef, useState } from 'react';
import { fetchAuth } from '@/lib/auth/client';
import { APROVACAO_DESLIGADA_ATE, APROVADORES, MIN_APROVACOES, aprovacaoDesligada, ehAprovador, faltamAprovacoes, situacaoDosAprovadores } from '@/lib/marketing/redes/aprovacao';
import { ATENCAO, BOM, NEUTRO, Secao, T2, T3, bt, ic } from './np';

const FUSO = 'America/Sao_Paulo';
const hora = (iso: string | null) => (iso ? new Date(iso).toLocaleString('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');

export default function Aprovacoes({ postId, aprovacoes, eu, onMudou, doChat }: { postId: string; aprovacoes: unknown; eu: string | null; onMudou: (lista: unknown) => void; doChat?: boolean }) {
  const [fazendo, setFazendo] = useState<string | null>(null);
  const [aviso, setAviso] = useState('');
  const olhou = useRef<string | null>(null);
  const souAprovador = ehAprovador(eu);
  const lista = situacaoDosAprovadores(aprovacoes);
  const falta = faltamAprovacoes(aprovacoes);
  const minha = lista.find((x) => x.id === eu);

  async function mandar(corpo: Record<string, unknown>, chave: string) {
    setFazendo(chave); setAviso('');
    try {
      const res = await fetchAuth('/api/marketing/posts', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: postId, ...corpo }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok) { setAviso(j.erro || 'Não deu certo.'); return; }
      if (j.cutucado) setAviso(`Avisei ${j.cutucado} no sino.`);
      else onMudou(j.post?.aprovacoes);
    } finally { setFazendo(null); }
  }

  // aprovador abriu o post: marca "olhou" (uma vez por abertura; quem já aprovou não precisa)
  useEffect(() => {
    if (!souAprovador || !postId || olhou.current === postId || minha?.situacao === 'aprovou') return;
    olhou.current = postId;
    fetchAuth('/api/marketing/posts', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: postId, aprovacao: 'olhei' }) })
      .then((r) => r.json()).then((j) => { if (j?.ok && j.post) onMudou(j.post.aprovacoes); }).catch(() => {});
  }, [postId, souAprovador, minha?.situacao, onMudou]);

  const cor = falta ? ATENCAO : BOM;
  // 04/12/2026: post pedido pelo Chatwoot passou pela verificação da foto e não precisa de aprovação
  if (doChat) return (
    <Secao icone="fa-comment-dots" titulo="Aprovação" sub="Veio do Chatwoot: um funcionário pediu pelo chat e a foto passou na verificação. Não precisa de aprovação."><span /></Secao>
  );
  // 04/12/2026 (José: "tira a autorização por um período"): enquanto desligada, o post sai sem esperar ninguém
  if (aprovacaoDesligada()) return (
    <Secao icone="fa-user-check" titulo="Aprovação"
      sub={`Aprovação desligada até ${APROVACAO_DESLIGADA_ATE.split('-').reverse().slice(0, 2).join('/')}: o post sai no horário sem esperar ninguém.`}><span /></Secao>
  );
  return (
    <Secao icone="fa-user-check" titulo="Aprovação"
      sub={falta ? `Falta${falta > 1 ? 'm' : ''} ${falta} de ${MIN_APROVACOES} aprovações para este post sair. Mudou texto ou arte, aprova de novo.` : `Aprovado por ${MIN_APROVACOES} ou mais. Pode sair.`}>
      <div style={{ display: 'grid', gap: 8 }}>
        {lista.map((a) => {
          const [icone, texto, c] = a.situacao === 'aprovou' ? ['fa-circle-check', `Aprovou ${hora(a.em)}`, BOM]
            : a.situacao === 'olhou' ? ['fa-eye', `Olhou ${hora(a.em)}, ainda não aprovou`, ATENCAO] : ['fa-circle', 'Ainda não viu', T3];
          const souEu = a.id === eu;
          return (
            <div key={a.id} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', padding: '10px 12px', borderRadius: 12, border: '1px solid var(--border)', minHeight: 48 }}>
              <span style={{ color: c, width: 20, textAlign: 'center' }}>{ic(icone)}</span>
              <span style={{ flex: '1 1 180px', display: 'grid' }}>
                <b style={{ fontWeight: 600, fontSize: 14.5 }}>{a.nome}{souEu ? ' (você)' : ''}</b>
                <span style={{ fontSize: 13, color: T2 }}>{texto}</span>
              </span>
              {souEu && a.situacao !== 'aprovou' && (
                <button type="button" style={bt(BOM, true)} disabled={!!fazendo} onClick={() => mandar({ aprovacao: 'aprovar' }, 'aprovar')}>
                  {ic(fazendo === 'aprovar' ? 'fa-spinner fa-spin' : 'fa-check')}Aprovar
                </button>
              )}
              {souEu && a.situacao === 'aprovou' && (
                <button type="button" style={bt(NEUTRO)} disabled={!!fazendo} onClick={() => mandar({ aprovacao: 'tirar' }, 'tirar')}>Tirar minha aprovação</button>
              )}
              {!souEu && a.situacao !== 'aprovou' && falta > 0 && (
                <button type="button" style={bt(NEUTRO)} disabled={!!fazendo} onClick={() => mandar({ cutucar: a.id }, a.id)}>
                  {ic(fazendo === a.id ? 'fa-spinner fa-spin' : 'fa-bell')}Cutucar
                </button>
              )}
            </div>
          );
        })}
        {!souAprovador && <span style={{ fontSize: 13, color: T3 }}>Quem aprova: {APROVADORES.map((x) => x.nome).join(', ')}.</span>}
        {aviso && <span style={{ fontSize: 13.5, color: cor }}>{aviso}</span>}
      </div>
    </Secao>
  );
}
