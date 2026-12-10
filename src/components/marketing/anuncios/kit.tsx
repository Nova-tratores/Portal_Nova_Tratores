'use client';
// Peças comuns da tela de Anúncios (página de teste, 10/12/2026): selos, janela da máquina e registro rápido.
import { useEffect, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronUp, Copy, ImageOff, Lightbulb, MessageCircle, X } from 'lucide-react';
import {
  ROTEIRO_FOTOS_USADO, ROTULO_ALERTA, ROTULO_STATUS, ROTULO_STATUS_MAQUINA, ROTULO_TIPO, alertasDaMaquina, alertasDoAnuncio, canalDoLink,
  cobertura, diasSemRenovar, duplicadoDe, linkWhatsApp, moeda, podeAnunciar, statusEfetivo,
  type AlertaAnuncio, type AlertaMaquina, type Anuncio, type Canal, type Contexto, type Maquina, type StatusAnuncio,
} from '@/lib/marketing/anuncios/regras';

export interface Acoes {
  abrirMaquina: (id: string) => void;
  registrar: (maquinaId?: string) => void;
  renovar: (anuncioId: string) => void;
  pausar: (anuncioId: string) => void;
  reativar: (anuncioId: string) => void;
  remover: (anuncioId: string) => void;
  corrigirPreco: (anuncioId: string) => void;
  definirPreco: (maquinaId: string, valor: number) => void;
  copiar: (texto: string, oque: string) => void;
}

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
        const nome = canal?.nome.replace(/^Grupo FB · /, 'Grupo: ') || id;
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

function Janela({ titulo, aoFechar, children, extra }: { titulo: ReactNode; aoFechar: () => void; children: ReactNode; extra?: ReactNode }) {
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
  return (
    <div className="anu-acoes">
      {a.link && <button type="button" className="anu-btn peq" onClick={() => acoes.copiar(a.link, 'Link do anúncio copiado')}><Copy size="1em" /> Copiar link</button>}
      <button type="button" className="anu-btn peq" onClick={() => acoes.copiar(linkWhatsApp(a.codigo), `Link do WhatsApp (${a.codigo}) copiado`)}><MessageCircle size="1em" /> WhatsApp {a.codigo}</button>
      {s === 'ativo' && <button type="button" className="anu-btn peq" onClick={() => acoes.renovar(a.id)}>Renovado hoje</button>}
      {s === 'ativo' && <button type="button" className="anu-btn peq" onClick={() => acoes.pausar(a.id)}>Pausar</button>}
      {(s === 'pausado' || s === 'expirado') && m?.status !== 'vendida' && <button type="button" className="anu-btn peq" onClick={() => acoes.reativar(a.id)}>Reativar</button>}
      {s !== 'removido' && <button type="button" className={`anu-btn peq${s === 'pendente_remocao' ? ' prim' : ''}`} onClick={() => acoes.remover(a.id)}>{s === 'pendente_remocao' ? 'Já removi' : 'Marcar removido'}</button>}
    </div>
  );
}

export function JanelaMaquina({ m, ctx, acoes, aoFechar }: { m: Maquina; ctx: Contexto; acoes: Acoes; aoFechar: () => void }) {
  const dela = ctx.anuncios.filter((a) => a.maquinaId === m.id);
  const cob = cobertura(m, ctx);
  const pode = podeAnunciar(m);
  const [preco, setPreco] = useState(m.preco != null ? String(m.preco) : '');
  return (
    <Janela titulo={m.nome} aoFechar={aoFechar} extra={<Selo cor="exemplo">EXEMPLO</Selo>}>
      <div className="anu-linha-topo">
        <SeloMaquina m={m} />
        <Selo cor="cinza">{ROTULO_TIPO[m.tipo]}</Selo>
        {m.empresas.map((e) => <Selo key={e} cor="cinza">{e}</Selo>)}
        <span className="anu-sub">{m.unidade === 'modelo' ? `${m.qtd} un. · anúncio vale para o modelo` : `Unidade ${m.codigos[0]}`} · {m.dias} dias no estoque</span>
      </div>
      {alertasDaMaquina(m, ctx).length > 0 && <div className="anu-alertas">{alertasDaMaquina(m, ctx).map((a) => <SeloAlerta key={a} a={a} />)}</div>}
      <label className="anu-campo">Preço anunciado (um para todos os canais)
        <div className="anu-acoes">
          <input inputMode="numeric" value={preco} onChange={(e) => setPreco(e.target.value.replace(/[^\d]/g, ''))} placeholder={m.valorOmie ? `Omie: ${moeda(m.valorOmie)}` : 'R$'} aria-label="Preço anunciado" style={{ flex: 1 }} />
          <button type="button" className="anu-btn" disabled={!preco} onClick={() => acoes.definirPreco(m.id, Number(preco))}>Salvar preço</button>
        </div>
        <span className="anu-sub">Só quem tem a permissão &quot;Definir preço&quot;. O histórico guarda quem mudou e de quanto para quanto.</span>
      </label>
      {m.tipo === 'usado' && (
        <div className={m.ficha?.completa ? 'anu-linha' : 'anu-aviso'}>
          <b>Ficha do usado: {m.ficha?.completa ? 'completa' : 'incompleta'}</b>
          <span>Fotos do roteiro: {m.ficha?.fotos ?? 0} de {ROTEIRO_FOTOS_USADO.length} ({ROTEIRO_FOTOS_USADO.join(' · ')}). Ano, horímetro, estado, pneus e opcionais. Na Fase 1 o responsável preenche pelo celular.</span>
        </div>
      )}
      <div>
        <b>Meta do tipo: {cob.feitos.length} de {cob.meta.length} canais</b>
        <BarraCobertura pct={cob.pct} />
        {cob.faltam.length > 0 && <span className="anu-sub">Faltam: {cob.faltam.map((id) => ctx.canais.find((c) => c.id === id)?.nome || id).join(' · ')}</span>}
      </div>
      {m.postsMarketing > 0 && <div className="anu-linha"><b>Instagram/Facebook (Marketing)</b><span className="anu-sub">{m.postsMarketing} post(s) nos últimos 30 dias: conta como canal sozinho (dado real).</span></div>}
      {dela.length === 0 && <div className="anu-vazio">Nenhum anúncio registrado.</div>}
      {dela.map((a) => {
        const s = statusEfetivo(a, m);
        const canal = ctx.canais.find((c) => c.id === a.canalId);
        return (
          <div key={a.id} className="anu-linha">
            <div className="anu-linha-topo">
              <b>{canal?.nome || a.canalId}</b>
              <Selo cor={COR_STATUS[s]} pulsa={s === 'pendente_remocao'}>{ROTULO_STATUS[s]}</Selo>
              {alertasDoAnuncio(a, ctx).filter((x) => x !== 'pendente_remocao').map((x) => <SeloAlerta key={x} a={x} />)}
            </div>
            <span className="anu-sub">{a.dono} · {a.conta} · publicado {a.publicadoEm.split('-').reverse().join('/')} · {diasSemRenovar(a, ctx.hoje)} dias sem subir (prazo {canal?.renovarDias} d) · {moeda(a.preco)}{a.custo ? ` · pago ${moeda(a.custo)}` : ''}</span>
            <AcoesAnuncio a={a} m={m} acoes={acoes} />
          </div>
        );
      })}
      <button type="button" className="anu-btn prim" disabled={!pode.ok} onClick={() => acoes.registrar(m.id)} title={pode.motivo}>
        {pode.ok ? 'Registrar anúncio' : `Não anuncia: ${pode.motivo}`}
      </button>
    </Janela>
  );
}

/** Registro rápido: máquina + vários canais + links colados de uma vez. Duplicado pede motivo. */
export function JanelaRegistrar({ ctx, maquinaId, aoFechar, aoSalvar, aoNovoCanal }: {
  ctx: Contexto; maquinaId?: string; aoFechar: () => void; aoNovoCanal: (c: Canal) => void;
  aoSalvar: (novos: { maquinaId: string; canalId: string; link: string; conta: string; motivo?: string }[]) => void;
}) {
  const podem = ctx.maquinas.filter((m) => podeAnunciar(m).ok);
  const [mid, setMid] = useState(maquinaId || podem[0]?.id || '');
  const [canais, setCanais] = useState<string[]>([]);
  const [links, setLinks] = useState('');
  const [conta, setConta] = useState('Conta da Nova');
  const [motivo, setMotivo] = useState('');
  const [novoNome, setNovoNome] = useState('');
  const [novoTipo, setNovoTipo] = useState<Canal['tipo']>('grupo');
  const incluirCanal = () => {
    const nome = novoNome.trim();
    if (nome.length < 3) return;
    if (ctx.canais.some((c) => c.nome.toLowerCase() === nome.toLowerCase())) { setNovoNome(''); return; }
    const id = `novo-${Date.now().toString(36)}`;
    aoNovoCanal({ id, nome, tipo: novoTipo, renovarDias: novoTipo === 'pago' ? 30 : 7, confereLink: false });
    setCanais((v) => [...v, id]); setNovoNome('');
  };
  const manuais = ctx.canais.filter((c) => !c.automatico);
  // links colados: cada um vira um anúncio no canal reconhecido pelo endereço (grupo do FB cai no 1º grupo marcado)
  const colados = links.split(/\s+/).map((l) => l.trim()).filter((l) => /^https?:\/\//.test(l)).map((l) => {
    const c = canalDoLink(l);
    const canalId = c === 'fb-grupo' ? (canais.find((x) => x.startsWith('fb-grupo')) || 'fb-grupo-1') : c;
    return { link: l, canalId };
  });
  const escolhidos = [...new Set([...canais, ...colados.map((x) => x.canalId).filter(Boolean) as string[]])];
  const dups = escolhidos.map((c) => ({ c, d: duplicadoDe(mid, c, ctx) })).filter((x) => x.d);
  const faltaCanal = colados.some((x) => !x.canalId);
  const ok = mid && escolhidos.length > 0 && !faltaCanal && (!dups.length || motivo.trim().length >= 5);
  return (
    <Janela titulo="Registrar anúncio" aoFechar={aoFechar} extra={<Selo cor="exemplo">TESTE</Selo>}>
      <label className="anu-campo">Máquina
        <select value={mid} onChange={(e) => setMid(e.target.value)}>
          {podem.map((m) => <option key={m.id} value={m.id}>{m.nome}{m.unidade === 'unidade' ? ` · ${m.codigos[0]}` : ` · ${m.qtd} un.`}</option>)}
        </select>
        <span className="anu-sub">Usado sem ficha e fotos não aparece aqui.</span>
      </label>
      <fieldset className="anu-campo" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend>Canais (marque vários de uma vez)</legend>
        <div className="anu-checks">
          {manuais.map((c) => (
            <label key={c.id} className="anu-check">
              <input type="checkbox" checked={canais.includes(c.id)} onChange={(e) => setCanais((v) => (e.target.checked ? [...v, c.id] : v.filter((x) => x !== c.id)))} />
              {c.nome}
            </label>
          ))}
        </div>
        <div className="anu-novo-canal">
          <input value={novoNome} onChange={(e) => setNovoNome(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); incluirCanal(); } }}
            placeholder="Novo grupo ou canal (ex.: Grupo FB · Máquinas Agrícolas Avaré)" aria-label="Nome do novo grupo ou canal" />
          <select value={novoTipo} onChange={(e) => setNovoTipo(e.target.value as Canal['tipo'])} aria-label="Tipo do canal">
            <option value="grupo">Grupo</option><option value="gratuito">Gratuito</option><option value="pago">Pago / destaque</option>
          </select>
          <button type="button" className="anu-btn" onClick={incluirCanal} disabled={novoNome.trim().length < 3}>+ Incluir</button>
        </div>
      </fieldset>
      <label className="anu-campo">Links dos anúncios (cole vários, um por linha)
        <textarea rows={4} value={links} onChange={(e) => setLinks(e.target.value)} placeholder="https://sp.olx.com.br/...&#10;https://produto.mercadolivre.com.br/..." />
        {colados.length > 0 && <span className="anu-sub">{colados.map((x) => `${ctx.canais.find((c) => c.id === x.canalId)?.nome || 'canal não reconhecido'}`).join(' · ')}</span>}
        {faltaCanal && <span className="anu-erro">Tem link que eu não reconheci. Na Fase 1 você escolhe o canal dele.</span>}
      </label>
      <label className="anu-campo">Em qual conta
        <select value={conta} onChange={(e) => setConta(e.target.value)}>
          <option>Conta da Nova</option>
          <option>Meu perfil pessoal</option>
        </select>
      </label>
      {dups.length > 0 && (
        <div className="anu-aviso">
          {dups.map(({ c, d }) => <div key={c}>Já anunciada em <b>{ctx.canais.find((x) => x.id === c)?.nome}</b> por {d!.dono}{d!.link ? <> (<a href={d!.link} target="_blank" rel="noreferrer">ver</a>)</> : null}.</div>)}
          <label className="anu-campo" style={{ marginTop: 'var(--sp-2)' }}>Por que anunciar de novo?
            <input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="ex.: outro grupo / conta da Nova" />
          </label>
        </div>
      )}
      <button type="button" className="anu-btn prim" disabled={!ok} onClick={() => {
        const porCanal = new Map(colados.filter((x) => x.canalId).map((x) => [x.canalId as string, x.link]));
        aoSalvar(escolhidos.map((c) => ({ maquinaId: mid, canalId: c, link: porCanal.get(c) || '', conta, motivo: dups.length ? motivo : undefined })));
      }}>Salvar {escolhidos.length || ''} anúncio{escolhidos.length === 1 ? '' : 's'}</button>
    </Janela>
  );
}
