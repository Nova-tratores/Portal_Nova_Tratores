'use client';
// 30/11/2026 (José: "nas datas comemorativas, nos dias dos mecânicos por exemplo, você vai pegar essas marcas que a gente
// deixou ali para comparar e ver o que eles postaram para essa data 1 ano antes e colocar de referência; quando a gente
// achar uma que gostar, aparece o botão 'Fazer a nossa versão' e gera o post de acordo com o que a gente escolheu").
// Abre numa janela os posts das marcas do radar de 4 dias antes a 4 dias depois da mesma data do ano passado
// (lib/marketing/rivais/rivais.ts → referenciasDaData). "Fazer a nossa versão" cria o post já no dia, e a IA faz a arte.
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { fetchAuth } from '@/lib/auth/client';
import JanelaPostRival from './JanelaPostRival';
import { AZUL as AZUL_LINK, BOM, BORDA, BORDA_FORTE, FUNDO, SUP2, T1, T2, T3, bt, ic } from './np';

type RefData = { id: string; username: string; nome: string | null; quando: string; tipo: string | null; curtidas: number | null; comentarios: number | null; legenda: string | null; link: string | null; imagem: string | null; noTema: boolean };

export default function ReferenciasDaData({ dia, nome, podeEditar, discreto }: { dia: string; nome: string; podeEditar: boolean; discreto?: boolean }) {
  const [aberto, setAberto] = useState(false);
  const [d, setD] = useState<{ ano: number; posts: RefData[] } | null>(null);
  const [erro, setErro] = useState('');
  const [fazendo, setFazendo] = useState('');
  const [vendo, setVendo] = useState<RefData | null>(null);
  const anoPassado = Number(dia.slice(0, 4)) - 1;

  async function abrir() {
    setAberto(true);
    if (d) return;
    setErro('');
    const r = await fetchAuth('/api/marketing/rivais', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: 'referencias_data', dia, nome }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) { setErro(j.erro || 'Não consegui buscar as referências.'); return; }
    setD({ ano: j.ano, posts: j.posts || [] });
  }
  async function versao(p: RefData) {
    setFazendo(p.id); setErro('');
    const r = await fetchAuth('/api/marketing/rivais', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: 'nossa_versao', post: p.id, data_dia: dia, data_nome: nome }) });
    const j = await r.json().catch(() => ({}));
    setFazendo('');
    if (!r.ok || !j.ok) { setErro(j.erro || 'Não consegui criar o post.'); return; }
    window.location.assign(`/marketing/conteudo?post=${j.postId}${j.gerando ? '&gerando=1' : ''}`);
  }
  useEffect(() => {
    if (!aberto) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !vendo) setAberto(false); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [aberto, vendo]);

  const dataBR = dia.split('-').reverse().join('/');
  return (
    <>
      <button type="button" onClick={abrir}
        style={discreto
          // 01/12/2026: no cartão da data, vira um link pequeno (o cartão ficava pesado com a pílula grande)
          ? { display: 'inline-flex', gap: 6, alignItems: 'center', font: 'inherit', fontSize: 13, color: AZUL_LINK, padding: 0, border: 'none', background: 'transparent', cursor: 'pointer' }
          : { display: 'inline-flex', gap: 8, alignItems: 'center', justifySelf: 'start', font: 'inherit', fontSize: 13, color: T1, padding: '6px 12px', borderRadius: 999, border: `1px solid ${BORDA_FORTE}`, background: 'transparent', cursor: 'pointer' }}>
        {ic('fa-binoculars')} O que as marcas postaram em {anoPassado}
      </button>
      {/* 01/12/2026: as janelas vão direto no <body> (portal). Dentro do cartão animado (transform), o position:fixed
          ficava preso ao cartão e a janela abria espremida dentro dele */}
      {vendo && createPortal(<JanelaPostRival p={vendo} nome={vendo.nome || `@${vendo.username}`} onFechar={() => setVendo(null)} fazendo={fazendo === vendo.id}
        onVersao={podeEditar ? () => versao(vendo) : undefined} />, document.body)}
      {aberto && createPortal(
        <div role="dialog" aria-modal="true" onClick={() => setAberto(false)}
          style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(17,17,19,.45)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '5vh 12px', overflowY: 'auto' }}>
          <div onClick={(e) => e.stopPropagation()} className="np-entra"
            style={{ width: '100%', maxWidth: 1000, background: FUNDO, borderRadius: 16, padding: 22, display: 'grid', gap: 16, color: T1, boxShadow: '0 8px 24px rgba(17,17,19,.15)' }}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <span style={{ display: 'grid', gap: 4, flex: 1 }}>
                <span style={{ fontSize: 24, fontWeight: 600 }}>{nome}: o que as marcas postaram em {anoPassado}</span>
                <span style={{ fontSize: 13, color: T2 }}>
                  Posts das marcas do radar de 4 dias antes a 4 dias depois da data, no ano passado. Os que falam do assunto vêm primeiro.
                  Escolha um e a IA faz a nossa versão com trator Mahindra, já marcada para {dataBR}.
                </span>
              </span>
              <button type="button" aria-label="Fechar" onClick={() => setAberto(false)} style={{ ...bt(T2), minHeight: 40, padding: '0 12px' }}>{ic('fa-xmark')}</button>
            </div>

            {erro && <span style={{ fontSize: 13, padding: '8px 12px', borderRadius: 10, background: 'var(--nt-marca-suave, #FDECEC)', color: 'var(--nt-marca-texto, #A11A1F)' }}>{erro}</span>}

            {!d && !erro && (
              <div style={{ display: 'grid', gap: 10 }}>
                <span style={{ fontSize: 13, color: T2 }}><i className="fa-solid fa-spinner fa-spin" /> Buscando no Instagram das marcas… Da primeira vez pode levar até 1 minuto (o radar busca os posts de um ano atrás e guarda).</span>
                <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))' }}>
                  {[0, 1, 2, 3].map((i) => <span key={i} style={{ aspectRatio: '4 / 5', borderRadius: 12, background: SUP2 }} />)}
                </div>
              </div>
            )}

            {d && !d.posts.length && <span style={{ fontSize: 15, color: T2, padding: '24px 0', textAlign: 'center' }}>Nenhuma marca do radar postou perto dessa data em {d.ano}.</span>}

            {d && d.posts.length > 0 && (
              <div style={{ display: 'grid', gap: 14, gridTemplateColumns: 'repeat(auto-fill, minmax(min(200px, 100%), 1fr))' }}>
                {d.posts.map((p) => (
                  <div key={p.id} className="np-sobe" style={{ display: 'grid', gap: 8, alignContent: 'start', padding: 8, borderRadius: 16, border: `1px solid ${BORDA}`, background: FUNDO }}>
                    <button type="button" onClick={() => setVendo(p)} title="Ver todas as imagens" style={{ position: 'relative', aspectRatio: '4 / 5', borderRadius: 12, overflow: 'hidden', background: SUP2, display: 'grid', placeItems: 'center', color: T3, border: 'none', padding: 0, cursor: 'zoom-in', width: '100%' }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {p.imagem ? <img src={p.imagem} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : ic('fa-image')}
                      {p.noTema && <span style={{ position: 'absolute', left: 8, top: 8, fontSize: 13, fontWeight: 600, padding: '2px 10px', borderRadius: 999, background: 'var(--nt-bom-suave, #E7F4EC)', color: BOM }}>{ic('fa-check')} fala da data</span>}
                    </button>
                    <span style={{ display: 'grid', gap: 2, padding: '0 4px' }}>
                      <span style={{ fontSize: 13, fontWeight: 600 }}>{p.nome || `@${p.username}`}</span>
                      <span style={{ fontSize: 13, color: T2 }}>
                        {new Date(p.quando).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Sao_Paulo' })} · ♥ {(p.curtidas ?? 0).toLocaleString('pt-BR')} · 💬 {(p.comentarios ?? 0).toLocaleString('pt-BR')}
                      </span>
                      {p.legenda && <span style={{ fontSize: 13, color: T3, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{p.legenda}</span>}
                    </span>
                    {podeEditar && (
                      <button type="button" style={{ ...bt(T1), justifyContent: 'center' }} disabled={!!fazendo} onClick={() => versao(p)}>
                        {ic('fa-wand-magic-sparkles')} {fazendo === p.id ? 'Criando…' : 'Fazer a nossa versão'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>, document.body
      )}
    </>
  );
}
