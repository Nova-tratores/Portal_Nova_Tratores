'use client';
// Peças comuns da tela de Anúncios das máquinas (Marketing, Fase 1 10/12/2026): selos, janela da máquina, ações.
import { useEffect, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronUp, ClipboardList, Copy, ImageOff, Lightbulb, MessageCircle, X } from 'lucide-react';
import {
  ROTEIRO_FOTOS_USADO, ROTULO_ALERTA, ROTULO_SITUACAO_LINK, ROTULO_STATUS, ROTULO_STATUS_MAQUINA, ROTULO_TIPO, alertasDaMaquina, alertasDoAnuncio,
  cobertura, diasSemRenovar, linkWhatsApp, moeda, podeAnunciar, statusEfetivo,
  type AlertaAnuncio, type AlertaMaquina, type Anuncio, type Contexto, type Ficha, type Maquina, type StatusAnuncio,
} from '@/lib/marketing/anuncios/regras';

export interface Poderes { todos: boolean; preco: boolean; config: boolean }

export interface Detalhe {
  ficha: Ficha | null; fichaPor: string | null; fichaEm: string | null;
  precos: { de: number | null; para: number | null; por_nome: string | null; em: string }[];
  fotos: { posicao: number; url: string | null; por: string | null; em: string }[];
  eventos: { acao: string; detalhe: string | null; por_nome: string | null; em: string }[];
}

export interface Acoes {
  poderes: Poderes;
  euId: string;
  abrirMaquina: (id: string) => void;
  registrar: (maquinaId?: string) => void;
  abrirFicha: (maquinaId: string) => void;
  renovar: (anuncioId: string) => void;
  pausar: (anuncioId: string) => void;
  reativar: (anuncioId: string) => void;
  remover: (anuncioId: string) => void;
  corrigirPreco: (anuncioId: string) => void;
  definirPreco: (maquinaId: string, valor: number | null) => void;
  copiar: (texto: string, oque: string) => void;
  carregarDetalhe: (maquinaId: string) => Promise<Detalhe | null>;
}

/** Pode mexer no anúncio? Aba do Marketing = todos; satélite "Anúncios" = só os dele. */
export const podeMexer = (a: Anuncio, acoes: Pick<Acoes, 'poderes' | 'euId'>) => acoes.poderes.todos || !a.donoId || a.donoId === acoes.euId;
const dataBR = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

export const COR_STATUS: Record<StatusAnuncio, string> = { ativo: 'verde', pausado: 'azul', expirado: 'amarelo', pendente_remocao: 'vermelho', removido: 'cinza' };
const COR_ALERTA: Record<AlertaAnuncio | AlertaMaquina, string> = {
  pendente_remocao: 'vermelho', sem_divulgacao: 'vermelho', renovar: 'amarelo', pausar_reserva: 'amarelo', reservada_longa: 'amarelo',
  falta_preco: 'amarelo', falta_ficha: 'amarelo', conta_saiu: 'vermelho', preco_diferente: 'amarelo', duplicado: 'amarelo', abaixo_meta: 'cinza',
};

export function Selo({ cor, children, pulsa, titulo }: { cor: string; children: ReactNode; pulsa?: boolean; titulo?: string }) {
  return <span className={`anu-selo ${cor}${pulsa ? ' anu-pulsa' : ''}`} title={titulo}>{children}</span>;
}

export function SeloAlerta({ a }: { a: AlertaAnuncio | AlertaMaquina }) {
  return <Selo cor={COR_ALERTA[a]} pulsa={a === 'pendente_remocao'}>{ROTULO_ALERTA[a]}</Selo>;
}

export function SeloMaquina({ m }: { m: Maquina }) {
  if (m.status === 'vendida') return <Selo cor="vermelho">Vendida{m.pedido ? ` · ${m.pedido}` : ''}</Selo>;
  if (m.qtd === 0 && m.aCaminho) return <Selo cor="azul" titulo="Saiu do estoque, mas há compra para o estoque a caminho: os anúncios continuam">Compra a caminho · {m.aCaminho}</Selo>;
  if (m.status === 'reservada') return <Selo cor="azul">Reservada {m.reservadaDias} d{m.pedido ? ` · ${m.pedido}` : ''}</Selo>;
  return <Selo cor="verde">{ROTULO_STATUS_MAQUINA[m.status]}</Selo>;
}

export function Foto({ src, alt, mini }: { src: string | null; alt: string; mini?: boolean }) {
  const [erro, setErro] = useState(false);
  if (!src || erro) return <ImageOff size={mini ? '1.25em' : '2em'} aria-label="sem foto" />;
  // eslint-disable-next-line @next/next/no-img-element -- foto do estoque (bucket público ou site do fabricante)
  return <img src={src} alt={alt} loading="lazy" onError={() => setErro(true)} />;
}

export function BarraCobertura({ pct }: { pct: number }) {
  return <div className={`anu-barra${pct < 40 ? ' baixo' : pct < 100 ? ' meio' : ''}`} role="img" aria-label={`cobertura da meta ${pct}%`}><span style={{ width: `${pct}%` }} /></div>;
}

/** Selos dos canais da máquina: os da meta (vazio tracejado = falta) + os outros onde está anunciada. */
export function CanaisDaMaquina({ m, ctx }: { m: Maquina; ctx: Contexto }) {
  const dela = ctx.anuncios.filter((a) => a.maquinaId === m.id);
  const cob = cobertura(m, ctx);
  const ids = [...new Set([...cob.meta, ...dela.map((a) => a.canalId), ...(m.postsMarketing ? ['marketing'] : [])])];
  return (
    <div className="anu-canais">
      {ids.map((id) => {
        const canal = ctx.canais.find((c) => c.id === id);
        const doCanal = dela.filter((a) => a.canalId === id);
        let estado = 'falta';
        if (id === 'marketing' && m.postsMarketing) estado = 'ativo';
        else if (doCanal.length) {
          const ss = doCanal.map((a) => (alertasDoAnuncio(a, ctx).includes('renovar') ? 'renovar' : statusEfetivo(a, m)));
          estado = ['pendente_remocao', 'renovar', 'ativo', 'expirado', 'pausado', 'removido'].find((s) => ss.includes(s as never)) || 'removido';
        }
        const nome = canal?.nome || id;
        return <span key={id} className={`anu-canal ${estado}`} title={`${canal?.nome || id}: ${estado === 'falta' ? 'sem anúncio (meta)' : estado.replace('_', ' ')}${doCanal.length > 1 ? ` · ${doCanal.length} anúncios` : ''}`}>{nome}{doCanal.length > 1 ? ` ×${doCanal.length}` : ''}</span>;
      })}
    </div>
  );
}

export function ComoLer({ chave, itens }: { chave: string; itens: ReactNode[] }) {
  const [aberto, setAberto] = useState(true);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lembra se a pessoa já fechou a explicação
    try { if (localStorage.getItem(`anu-comoler-${chave}`) === '0') setAberto(false); } catch { /* sem storage */ }
  }, [chave]);
  const mudar = (v: boolean) => { setAberto(v); try { localStorage.setItem(`anu-comoler-${chave}`, v ? '1' : '0'); } catch { /* ok */ } };
  return (
    <section className="anu-comoler">
      <button type="button" onClick={() => mudar(!aberto)} aria-expanded={aberto}>
        <Lightbulb size="1.1em" aria-hidden /> Como ler esta tela {aberto ? <ChevronUp size="1em" aria-hidden /> : <ChevronDown size="1em" aria-hidden />}
      </button>
      {aberto && <ul>{itens.map((t, i) => <li key={i}>{t}</li>)}</ul>}
    </section>
  );
}

export function Janela({ titulo, aoFechar, children, extra }: { titulo: ReactNode; aoFechar: () => void; children: ReactNode; extra?: ReactNode }) {
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') aoFechar(); };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [aoFechar]);
  return (
    <div className="anu-fundo" onClick={aoFechar} role="presentation">
      <div className="anu-janela" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="anu-janela-topo">
          <h2>{titulo}</h2>
          {extra}
          <button type="button" className="anu-btn peq" onClick={aoFechar} aria-label="Fechar"><X size="1.1em" /></button>
        </div>
        <div className="anu-janela-corpo">{children}</div>
      </div>
    </div>
  );
}

/** Ações de um anúncio (1 clique): copiar link, link do WhatsApp, Renovado hoje, pausar/reativar, removido. */
export function AcoesAnuncio({ a, m, acoes }: { a: Anuncio; m: Maquina | undefined; acoes: Acoes }) {
  const s = statusEfetivo(a, m);
  const meu = podeMexer(a, acoes);
  return (
    <div className="anu-acoes">
      {a.link && <a className="anu-btn peq" href={a.link} target="_blank" rel="noreferrer">Abrir</a>}
      {a.link && <button type="button" className="anu-btn peq" onClick={() => acoes.copiar(a.link, 'Link do anúncio copiado')}><Copy size="1em" /> Copiar link</button>}
      <button type="button" className="anu-btn peq" onClick={() => acoes.copiar(linkWhatsApp(a.codigo), `Link do WhatsApp (${a.codigo}) copiado`)}><MessageCircle size="1em" /> WhatsApp {a.codigo}</button>
      {meu && s === 'ativo' && <button type="button" className="anu-btn peq" onClick={() => acoes.renovar(a.id)}>Renovado hoje</button>}
      {meu && s === 'ativo' && <button type="button" className="anu-btn peq" onClick={() => acoes.pausar(a.id)}>Pausar</button>}
      {meu && (s === 'pausado' || s === 'expirado') && m?.status !== 'vendida' && <button type="button" className="anu-btn peq" onClick={() => acoes.reativar(a.id)}>Reativar</button>}
      {meu && s !== 'removido' && <button type="button" className={`anu-btn peq${s === 'pendente_remocao' ? ' prim' : ''}`} onClick={() => acoes.remover(a.id)}>{s === 'pendente_remocao' ? 'Já removi' : 'Marcar removido'}</button>}
    </div>
  );
}

export function JanelaMaquina({ m, ctx, acoes, aoFechar }: { m: Maquina; ctx: Contexto; acoes: Acoes; aoFechar: () => void }) {
  const dela = ctx.anuncios.filter((a) => a.maquinaId === m.id);
  const cob = cobertura(m, ctx);
  const pode = podeAnunciar(m);
  const [preco, setPreco] = useState(m.preco != null ? String(Math.round(m.preco)) : '');
  const [det, setDet] = useState<Detalhe | null>(null);
  const [verHist, setVerHist] = useState(false);
  useEffect(() => { let vivo = true; void acoes.carregarDetalhe(m.id).then((d) => { if (vivo) setDet(d); }); return () => { vivo = false; }; }, [m.id, acoes]);
  const alertas = alertasDaMaquina(m, ctx);
  return (
    <Janela titulo={m.nome} aoFechar={aoFechar}>
      <div className="anu-linha-topo">
        <SeloMaquina m={m} />
        <Selo cor="cinza">{ROTULO_TIPO[m.tipo]}</Selo>
        {m.empresas.map((e) => <Selo key={e} cor="cinza">{e}</Selo>)}
        <span className="anu-sub">{m.unidade === 'modelo' ? (m.qtd === 0 && m.aCaminho ? `sem unidade no estoque · ${m.aCaminho} a caminho` : `${m.qtd} un. · anúncio vale para o modelo`) : `Unidade ${m.codigos[0]}`} · {m.dias} dias {m.status === 'vendida' ? 'desde a venda' : 'no estoque'}</span>
      </div>
      {alertas.length > 0 && <div className="anu-alertas">{alertas.map((a) => <SeloAlerta key={a} a={a} />)}</div>}

      <div className="anu-campo">Preço anunciado (um para todos os canais)
        {acoes.poderes.preco && m.status !== 'vendida' ? (
          <div className="anu-acoes">
            <input inputMode="numeric" value={preco} onChange={(e) => setPreco(e.target.value.replace(/[^\d]/g, ''))} placeholder={m.valorOmie ? `Omie: ${moeda(m.valorOmie)}` : 'R$'} aria-label="Preço anunciado" style={{ flex: 1 }} />
            <button type="button" className="anu-btn" disabled={!preco || Number(preco) === m.preco} onClick={() => acoes.definirPreco(m.id, Number(preco))}>Salvar preço</button>
          </div>
        ) : (
          <span className="anu-preco">{m.preco != null ? moeda(m.preco) : <Selo cor="amarelo">Falta preço</Selo>}{!acoes.poderes.preco && <span className="anu-sub"> · só quem tem &quot;Definir preço&quot; muda</span>}</span>
        )}
        {m.valorOmie > 0 && <span className="anu-sub">Valor de venda na Omie: {moeda(m.valorOmie)} (só referência)</span>}
        {det && det.precos.length > 0 && (
          <span className="anu-sub">Histórico: {det.precos.slice(0, 4).map((p) => `${moeda(p.de)} → ${moeda(p.para)} (${p.por_nome || '—'}, ${dataBR(p.em)})`).join(' · ')}</span>
        )}
      </div>

      {m.tipo === 'usado' && (
        <div className={m.ficha?.completa ? 'anu-linha' : 'anu-aviso'}>
          <b>Ficha do usado: {m.ficha?.completa ? 'completa' : 'incompleta'}</b>
          <span>Fotos do roteiro: {m.ficha?.fotos ?? 0} de {ROTEIRO_FOTOS_USADO.length}. Ano, horímetro, estado e pneus são obrigatórios. Sem ficha e fotos, o usado não anuncia.</span>
          {det && det.fotos.length > 0 && (
            <div className="anu-fotos-mini">{det.fotos.filter((f) => f.url).map((f) => (
              // eslint-disable-next-line @next/next/no-img-element -- foto do usado (URL assinada do bucket privado)
              <img key={f.posicao} src={f.url!} alt={ROTEIRO_FOTOS_USADO[f.posicao] || 'foto'} title={ROTEIRO_FOTOS_USADO[f.posicao]} />
            ))}</div>
          )}
          {m.status !== 'vendida' && <button type="button" className="anu-btn" onClick={() => acoes.abrirFicha(m.id)}><ClipboardList size="1em" /> {m.ficha?.completa ? 'Ver / mudar a ficha e as fotos' : 'Preencher ficha e fotos'}</button>}
        </div>
      )}

      {m.status !== 'vendida' && (
        <div>
          <b>Meta do tipo: {cob.feitos.length} de {cob.meta.length} canais</b>
          <BarraCobertura pct={cob.pct} />
          {cob.faltam.length > 0 && <span className="anu-sub">Faltam: {cob.faltam.map((id) => ctx.canais.find((c) => c.id === id)?.nome || id).join(' · ')}</span>}
        </div>
      )}
      {m.postsMarketing > 0 && <div className="anu-linha"><b>Instagram/Facebook (Marketing)</b><span className="anu-sub">{m.postsMarketing} post(s) nos últimos 30 dias: conta como canal sozinho.</span></div>}
      {dela.length === 0 && <div className="anu-vazio">Nenhum anúncio registrado.</div>}
      {dela.map((a) => {
        const s = statusEfetivo(a, m);
        const canal = ctx.canais.find((c) => c.id === a.canalId);
        return (
          <div key={a.id} className="anu-linha">
            <div className="anu-linha-topo">
              <b>{canal?.nome || a.canalId}</b>
              <Selo cor={COR_STATUS[s]} pulsa={s === 'pendente_remocao'}>{ROTULO_STATUS[s]}</Selo>
              <Selo cor="cinza">{a.codigo}</Selo>
              {alertasDoAnuncio(a, ctx).filter((x) => x !== 'pendente_remocao').map((x) => <SeloAlerta key={x} a={x} />)}
            </div>
            <span className="anu-sub">{a.dono}{a.donoAtivo ? '' : ' (saiu da empresa)'} · {a.conta} · publicado {a.publicadoEm.split('-').reverse().join('/')} · {diasSemRenovar(a, ctx.hoje)} dias sem subir (prazo {canal?.renovarDias} d) · {moeda(a.preco)}{a.custo ? ` · pago ${moeda(a.custo)}` : ''}</span>
            {a.observacao && <span className="anu-sub">Obs.: {a.observacao}</span>}
            {a.conferencia && (
              <span className={`anu-sub anu-conf ${a.conferencia.situacao}`} title={a.conferencia.detalhe || undefined}>
                {ROTULO_SITUACAO_LINK[a.conferencia.situacao]} · conferido pelo robô em {dataBR(a.conferencia.em)}{a.conferencia.situacao !== 'no_ar' && a.conferencia.detalhe ? ` (${a.conferencia.detalhe})` : ''}
              </span>
            )}
            <AcoesAnuncio a={a} m={m} acoes={acoes} />
          </div>
        );
      })}
      <button type="button" className="anu-btn prim" disabled={!pode.ok} onClick={() => acoes.registrar(m.id)} title={pode.motivo}>
        {pode.ok ? 'Registrar anúncio' : `Não anuncia: ${pode.motivo}`}
      </button>
      {det && det.eventos.length > 0 && (
        <section className="anu-comoler" style={{ margin: 0 }}>
          <button type="button" onClick={() => setVerHist(!verHist)} aria-expanded={verHist}>Histórico ({det.eventos.length}) {verHist ? <ChevronUp size="1em" aria-hidden /> : <ChevronDown size="1em" aria-hidden />}</button>
          {verHist && <ul>{det.eventos.map((e, i) => <li key={i}><span className="anu-sub">{dataBR(e.em)} · {e.por_nome || '—'}</span> · {e.detalhe || e.acao}</li>)}</ul>}
        </section>
      )}
    </Janela>
  );
}
