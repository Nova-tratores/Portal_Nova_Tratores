'use client';
// Janelas de escrita dos Anúncios (Fase 1, 10/12/2026): registrar, carga inicial por links, ficha/fotos do usado, configuração.
import { useEffect, useMemo, useState } from 'react';
import { Camera } from 'lucide-react';
import {
  CAMPOS_FICHA, ESTADOS_USADO, ROTEIRO_FOTOS_USADO, ROTULO_TIPO, canalDoLink, duplicadoDe, faltasDaFicha, podeAnunciar, sugerirMaquina,
  type Canal, type Contexto, type Ficha, type TipoMaquina,
} from '@/lib/marketing/anuncios/regras';
import { Janela, Selo, type Detalhe } from './kit';

export interface NovoAnuncioTela { maquinaId: string; canalId: string; link: string; conta: string; motivo?: string; custo?: number | null }

const grupos = (canais: Canal[]) => canais.filter((c) => !c.automatico);

/** Canal do link: reconhecido pelo endereço; link de grupo do Facebook cai no grupo marcado (ou fica para escolher). */
function canalSugerido(link: string, canais: Canal[], marcados: string[]): string {
  const c = canalDoLink(link);
  if (c === 'fb-grupo') return marcados.find((id) => canais.find((x) => x.id === id)?.tipo === 'grupo' && /facebook|fb/i.test(canais.find((x) => x.id === id)?.nome || '')) || '';
  return c && canais.some((x) => x.id === c) ? c : '';
}

function NovoCanal({ aoIncluir }: { aoIncluir: (nome: string, tipo: Canal['tipo']) => Promise<void> }) {
  const [nome, setNome] = useState('');
  const [tipo, setTipo] = useState<Canal['tipo']>('grupo');
  const [indo, setIndo] = useState(false);
  const ir = async () => { if (nome.trim().length < 3) return; setIndo(true); try { await aoIncluir(nome.trim(), tipo); setNome(''); } finally { setIndo(false); } };
  return (
    <div className="anu-novo-canal">
      <input value={nome} onChange={(e) => setNome(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void ir(); } }}
        placeholder="Novo grupo ou canal (ex.: Grupo FB · Máquinas Agrícolas Avaré)" aria-label="Nome do novo grupo ou canal" />
      <select value={tipo} onChange={(e) => setTipo(e.target.value as Canal['tipo'])} aria-label="Tipo do canal">
        <option value="grupo">Grupo</option><option value="gratuito">Gratuito</option><option value="pago">Pago / destaque</option>
      </select>
      <button type="button" className="anu-btn" onClick={() => void ir()} disabled={indo || nome.trim().length < 3}>+ Incluir</button>
    </div>
  );
}

// ------------------------------------------------------------------ registrar (uma máquina, vários canais)

export function JanelaRegistrar({ ctx, maquinaId, euNome, aoFechar, aoSalvar, aoNovoCanal }: {
  ctx: Contexto; maquinaId?: string; euNome: string; aoFechar: () => void;
  aoSalvar: (novos: NovoAnuncioTela[]) => Promise<boolean>;
  aoNovoCanal: (nome: string, tipo: Canal['tipo']) => Promise<Canal | null>;
}) {
  const podem = ctx.maquinas.filter((m) => podeAnunciar(m).ok);
  const [mid, setMid] = useState(maquinaId || podem[0]?.id || '');
  const [marcados, setMarcados] = useState<string[]>([]);
  const [links, setLinks] = useState('');
  const [escolhaLink, setEscolhaLink] = useState<Record<string, string>>({});
  const [conta, setConta] = useState('Conta da Nova');
  const [custo, setCusto] = useState('');
  const [motivo, setMotivo] = useState('');
  const [salvando, setSalvando] = useState(false);
  const manuais = grupos(ctx.canais);

  const colados = links.split(/\s+/).map((l) => l.trim()).filter((l) => /^https?:\/\//.test(l))
    .map((l) => ({ link: l, canalId: escolhaLink[l] ?? canalSugerido(l, ctx.canais, marcados) }));
  const escolhidos = [...new Set([...marcados, ...colados.map((x) => x.canalId).filter(Boolean)])];
  const dups = escolhidos.map((c) => ({ c, d: duplicadoDe(mid, c, ctx) })).filter((x) => x.d);
  const faltaCanal = colados.some((x) => !x.canalId);
  const temPago = escolhidos.some((c) => ctx.canais.find((x) => x.id === c)?.tipo === 'pago');
  const ok = mid && escolhidos.length > 0 && !faltaCanal && (!dups.length || motivo.trim().length >= 5) && !salvando;

  return (
    <Janela titulo="Registrar anúncio" aoFechar={aoFechar}>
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
              <input type="checkbox" checked={marcados.includes(c.id)} onChange={(e) => setMarcados((v) => (e.target.checked ? [...v, c.id] : v.filter((x) => x !== c.id)))} />
              {c.nome}
            </label>
          ))}
        </div>
        <NovoCanal aoIncluir={async (nome, tipo) => { const c = await aoNovoCanal(nome, tipo); if (c) setMarcados((v) => [...v, c.id]); }} />
      </fieldset>
      <label className="anu-campo">Links dos anúncios (cole vários, um por linha)
        <textarea rows={4} value={links} onChange={(e) => setLinks(e.target.value)} placeholder={'https://sp.olx.com.br/...\nhttps://produto.mercadolivre.com.br/...'} />
      </label>
      {colados.map((x) => (
        <div key={x.link} className="anu-link-canal">
          <span className="anu-sub" title={x.link}>{x.link.replace(/^https?:\/\/(www\.)?/, '').slice(0, 60)}</span>
          <select className="anu-select" value={x.canalId} onChange={(e) => setEscolhaLink((v) => ({ ...v, [x.link]: e.target.value }))} aria-label="Canal deste link">
            <option value="">Escolha o canal…</option>
            {manuais.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </div>
      ))}
      {faltaCanal && <span className="anu-erro">Escolha o canal de cada link (grupo do Facebook: marque ou crie o grupo acima).</span>}
      <div className="anu-dois">
        <label className="anu-campo">Em qual conta
          <select value={conta} onChange={(e) => setConta(e.target.value)}>
            <option value="Conta da Nova">Conta da Nova</option>
            <option value={`Perfil pessoal de ${euNome}`}>Meu perfil pessoal</option>
          </select>
        </label>
        {temPago && (
          <label className="anu-campo">Valor pago (destaque / anúncio pago)
            <input inputMode="decimal" value={custo} onChange={(e) => setCusto(e.target.value.replace(/[^\d,]/g, ''))} placeholder="R$" />
          </label>
        )}
      </div>
      {dups.length > 0 && (
        <div className="anu-aviso">
          {dups.map(({ c, d }) => <div key={c}>Já anunciada em <b>{ctx.canais.find((x) => x.id === c)?.nome}</b> por {d!.dono}{d!.link ? <> (<a href={d!.link} target="_blank" rel="noreferrer">ver</a>)</> : null}.</div>)}
          <label className="anu-campo" style={{ marginTop: 'var(--sp-2)' }}>Por que anunciar de novo?
            <input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="ex.: outra conta / anúncio antigo sem foto" />
          </label>
        </div>
      )}
      <button type="button" className="anu-btn prim" disabled={!ok} onClick={async () => {
        setSalvando(true);
        const porCanal = new Map(colados.filter((x) => x.canalId).map((x) => [x.canalId, x.link]));
        const valorPago = custo ? Number(custo.replace(',', '.')) : null;
        const feito = await aoSalvar(escolhidos.map((c) => ({
          maquinaId: mid, canalId: c, link: porCanal.get(c) || '', conta, motivo: dups.length ? motivo : undefined,
          custo: ctx.canais.find((x) => x.id === c)?.tipo === 'pago' ? valorPago : null,
        })));
        setSalvando(false);
        if (feito) aoFechar();
      }}>{salvando ? 'Salvando…' : `Salvar ${escolhidos.length || ''} anúncio${escolhidos.length === 1 ? '' : 's'}`}</button>
    </Janela>
  );
}

// ------------------------------------------------------------------ carga inicial (vários links, várias máquinas)

export function JanelaCarga({ ctx, aoFechar, aoSalvar, lerTitulos }: {
  ctx: Contexto; aoFechar: () => void;
  aoSalvar: (novos: NovoAnuncioTela[]) => Promise<boolean>;
  lerTitulos: (links: string[]) => Promise<{ link: string; titulo: string | null }[]>;
}) {
  const [texto, setTexto] = useState('');
  const [linhas, setLinhas] = useState<{ link: string; titulo: string | null; canalId: string; maquinaId: string }[]>([]);
  const [lendo, setLendo] = useState(false);
  const [conta, setConta] = useState('Conta da Nova');
  const [motivo, setMotivo] = useState('');
  const [salvando, setSalvando] = useState(false);
  const podem = ctx.maquinas.filter((m) => podeAnunciar(m).ok);
  const manuais = grupos(ctx.canais);

  const ler = async () => {
    const links = [...new Set(texto.split(/\s+/).map((l) => l.trim()).filter((l) => /^https?:\/\//.test(l)))].slice(0, 30);
    if (!links.length) return;
    setLendo(true);
    const t = await lerTitulos(links);
    setLinhas(links.map((link) => {
      const titulo = t.find((x) => x.link === link)?.titulo || null;
      return { link, titulo, canalId: canalSugerido(link, ctx.canais, []), maquinaId: titulo ? sugerirMaquina(titulo, podem) || '' : '' };
    }));
    setLendo(false);
  };
  const mudar = (i: number, p: Partial<(typeof linhas)[number]>) => setLinhas((l) => l.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const prontas = linhas.filter((l) => l.canalId && l.maquinaId);
  const temDup = prontas.some((l) => duplicadoDe(l.maquinaId, l.canalId, ctx));

  return (
    <Janela titulo="Carga inicial: colar links" aoFechar={aoFechar}>
      <p className="anu-sub" style={{ margin: 0 }}>Cole os links dos anúncios que já estão no ar (até 30 de uma vez). O portal reconhece o canal pelo endereço e, na OLX e no Mercado Livre, sugere a máquina pelo título. Confira cada linha antes de salvar.</p>
      <label className="anu-campo">Links
        <textarea rows={5} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={'https://sp.olx.com.br/...\nhttps://www.facebook.com/marketplace/item/...'} />
      </label>
      <button type="button" className="anu-btn" onClick={() => void ler()} disabled={lendo || !texto.trim()}>{lendo ? 'Lendo os links…' : 'Ler os links'}</button>
      {linhas.map((l, i) => (
        <div key={l.link} className="anu-linha">
          <a href={l.link} target="_blank" rel="noreferrer" className="anu-sub">{l.link.replace(/^https?:\/\/(www\.)?/, '').slice(0, 80)}</a>
          {l.titulo ? <b>{l.titulo}</b> : <span className="anu-sub">Título não lido (Facebook/WhatsApp pedem login): escolha a máquina.</span>}
          <div className="anu-dois">
            <select className="anu-select" value={l.canalId} onChange={(e) => mudar(i, { canalId: e.target.value })} aria-label="Canal">
              <option value="">Canal…</option>
              {manuais.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
            <select className="anu-select" value={l.maquinaId} onChange={(e) => mudar(i, { maquinaId: e.target.value })} aria-label="Máquina">
              <option value="">Máquina…</option>
              {podem.map((m) => <option key={m.id} value={m.id}>{m.nome}{m.unidade === 'unidade' ? ` · ${m.codigos[0]}` : ''}</option>)}
            </select>
          </div>
          {l.maquinaId && l.canalId && duplicadoDe(l.maquinaId, l.canalId, ctx) && <Selo cor="amarelo">Já anunciada nesse canal</Selo>}
        </div>
      ))}
      {linhas.length > 0 && (
        <>
          <label className="anu-campo">Em qual conta estão
            <select value={conta} onChange={(e) => setConta(e.target.value)}>
              <option value="Conta da Nova">Conta da Nova</option>
              <option value="Perfil pessoal">Perfil pessoal de quem anunciou</option>
            </select>
          </label>
          {temDup && (
            <label className="anu-campo">Tem anúncio repetido: por que registrar de novo?
              <input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="ex.: são duas contas diferentes" />
            </label>
          )}
          <button type="button" className="anu-btn prim" disabled={!prontas.length || salvando || (temDup && motivo.trim().length < 5)} onClick={async () => {
            setSalvando(true);
            const feito = await aoSalvar(prontas.map((l) => ({ maquinaId: l.maquinaId, canalId: l.canalId, link: l.link, conta, motivo: temDup ? motivo : undefined })));
            setSalvando(false);
            if (feito) aoFechar();
          }}>{salvando ? 'Salvando…' : `Registrar ${prontas.length} de ${linhas.length}`}</button>
        </>
      )}
    </Janela>
  );
}

// ------------------------------------------------------------------ ficha e fotos do usado

export function JanelaFicha({ nome, maquinaId, carregar, aoSalvarFicha, aoFoto, aoFechar }: {
  nome: string; maquinaId: string; aoFechar: () => void;
  carregar: (id: string) => Promise<Detalhe | null>;
  aoSalvarFicha: (ficha: Ficha) => Promise<boolean>;
  aoFoto: (posicao: number, arquivo: File) => Promise<boolean>;
}) {
  const [det, setDet] = useState<Detalhe | null>(null);
  const [ficha, setFicha] = useState<Ficha>({});
  const [enviando, setEnviando] = useState<number | null>(null);
  const [salvando, setSalvando] = useState(false);
  const recarregar = async () => { const d = await carregar(maquinaId); setDet(d); return d; };
  useEffect(() => { let vivo = true; void carregar(maquinaId).then((d) => { if (vivo) { setDet(d); setFicha(d?.ficha || {}); } }); return () => { vivo = false; }; }, [maquinaId, carregar]);
  const fotos = useMemo(() => new Map((det?.fotos || []).map((f) => [f.posicao, f])), [det]);
  const faltas = faltasDaFicha(ficha, [...fotos.keys()]);

  return (
    <Janela titulo={`Ficha do usado · ${nome}`} aoFechar={aoFechar}>
      {faltas.length ? <div className="anu-aviso">Falta: {faltas.join(' · ')}</div> : <div className="anu-linha"><Selo cor="verde">Ficha completa</Selo> Pode anunciar.</div>}
      <div className="anu-dois">
        {CAMPOS_FICHA.filter((c) => c.id !== 'observacoes' && c.id !== 'opcionais').map((c) => (
          <label key={c.id} className="anu-campo">{c.rotulo}{c.obrigatorio ? ' *' : ''}
            {c.id === 'estado' ? (
              <select value={ficha.estado || ''} onChange={(e) => setFicha((f) => ({ ...f, estado: e.target.value }))}>
                <option value="">Escolha…</option>
                {ESTADOS_USADO.map((e) => <option key={e}>{e}</option>)}
              </select>
            ) : (
              <input value={ficha[c.id] || ''} inputMode={c.id === 'ano' || c.id === 'horimetro' ? 'numeric' : undefined}
                placeholder={c.id === 'pneus' ? 'ex.: 70% dianteiro, 50% traseiro' : ''} onChange={(e) => setFicha((f) => ({ ...f, [c.id]: e.target.value }))} />
            )}
          </label>
        ))}
      </div>
      <label className="anu-campo">Opcionais
        <textarea rows={2} value={ficha.opcionais || ''} onChange={(e) => setFicha((f) => ({ ...f, opcionais: e.target.value }))} placeholder="ex.: cabine, ar-condicionado, carregadeira" />
      </label>
      <label className="anu-campo">Observações
        <textarea rows={2} value={ficha.observacoes || ''} onChange={(e) => setFicha((f) => ({ ...f, observacoes: e.target.value }))} />
      </label>
      <button type="button" className="anu-btn prim" disabled={salvando} onClick={async () => { setSalvando(true); await aoSalvarFicha(ficha); setSalvando(false); }}>{salvando ? 'Salvando…' : 'Salvar a ficha'}</button>

      <b>Fotos do roteiro (tire pelo celular, na ordem)</b>
      <div className="anu-roteiro">
        {ROTEIRO_FOTOS_USADO.map((r, i) => {
          const f = fotos.get(i);
          return (
            <label key={r} className={`anu-slot${f ? ' feito' : ''}`}>
              {f?.url
                // eslint-disable-next-line @next/next/no-img-element -- foto do usado (URL assinada)
                ? <img src={f.url} alt={r} />
                : <Camera size="1.6em" aria-hidden />}
              <span>{i + 1}. {r}{enviando === i ? ' · enviando…' : ''}</span>
              <input type="file" accept="image/*" capture="environment" hidden disabled={enviando !== null} onChange={async (e) => {
                const arq = e.target.files?.[0];
                e.target.value = '';
                if (!arq) return;
                setEnviando(i);
                if (await aoFoto(i, arq)) await recarregar();
                setEnviando(null);
              }} />
            </label>
          );
        })}
      </div>
      <span className="anu-sub">Só fotos reais da máquina, tiradas pela equipe. Foto da internet não vale para usado.</span>
    </Janela>
  );
}

// ------------------------------------------------------------------ configuração

export interface ConfigTela {
  canais: (Canal & { ativo: boolean; ordem: number })[];
  meta: Record<TipoMaquina, string[]>;
  diasSemDivulgacao: number; diasReservaLonga: number; diasEscalarRemocao: number;
  avisarRemocao: string[]; responsavelUsadoId: string | null;
  /** resumo da manhã: tarefas gerais (anunciar, preço, meta) */
  resumoPara: string[];
}

export function JanelaConfig({ inicial, usuarios, aoFechar, aoSalvar, aoNovoCanal }: {
  inicial: ConfigTela; usuarios: { id: string; nome: string }[]; aoFechar: () => void;
  aoSalvar: (c: ConfigTela) => Promise<boolean>;
  aoNovoCanal: (nome: string, tipo: Canal['tipo']) => Promise<Canal | null>;
}) {
  const [c, setC] = useState<ConfigTela>(inicial);
  const [aba, setAba] = useState<'canais' | 'meta' | 'prazos' | 'pessoas'>('canais');
  const [salvando, setSalvando] = useState(false);
  const manuais = c.canais.filter((x) => !x.automatico || x.id === 'marketing');
  const mudarCanal = (id: string, p: Partial<ConfigTela['canais'][number]>) => setC((v) => ({ ...v, canais: v.canais.map((x) => (x.id === id ? { ...x, ...p } : x)) }));
  const marcarMeta = (t: TipoMaquina, id: string, on: boolean) => setC((v) => ({ ...v, meta: { ...v.meta, [t]: on ? [...v.meta[t], id] : v.meta[t].filter((x) => x !== id) } }));
  const num = (v: string) => Math.max(1, Number(v.replace(/\D/g, '')) || 1);

  return (
    <Janela titulo="Configurar os anúncios" aoFechar={aoFechar}>
      <div className="anu-opcoes" role="tablist">
        {([['canais', 'Canais'], ['meta', 'Meta por tipo'], ['prazos', 'Prazos'], ['pessoas', 'Pessoas']] as const).map(([k, r]) => (
          <button key={k} type="button" role="tab" className="anu-opcao" aria-selected={aba === k} aria-pressed={undefined} data-on={aba === k} onClick={() => setAba(k)}>{r}</button>
        ))}
      </div>
      {aba === 'canais' && (
        <>
          <span className="anu-sub">Renovar em = depois de quantos dias sem subir o anúncio pede &quot;Renovar&quot;. Desligar esconde o canal (os anúncios antigos continuam).</span>
          {c.canais.map((x) => (
            <div key={x.id} className="anu-canal-cfg">
              <input value={x.nome} disabled={x.automatico} onChange={(e) => mudarCanal(x.id, { nome: e.target.value })} aria-label="Nome do canal" />
              <select value={x.tipo} disabled={x.automatico} onChange={(e) => mudarCanal(x.id, { tipo: e.target.value as Canal['tipo'] })} aria-label="Tipo">
                <option value="gratuito">Gratuito</option><option value="pago">Pago</option><option value="grupo">Grupo</option>
              </select>
              <label className="anu-sub">Renovar em <input inputMode="numeric" value={x.renovarDias} onChange={(e) => mudarCanal(x.id, { renovarDias: num(e.target.value) })} style={{ width: '4rem' }} /> dias</label>
              <label className="anu-sub"><input type="checkbox" checked={x.ativo} disabled={x.automatico} onChange={(e) => mudarCanal(x.id, { ativo: e.target.checked })} /> ligado</label>
            </div>
          ))}
          <NovoCanal aoIncluir={async (nome, tipo) => { const n = await aoNovoCanal(nome, tipo); if (n) setC((v) => ({ ...v, canais: [...v.canais, { ...n, ativo: true, ordem: 100 }] })); }} />
        </>
      )}
      {aba === 'meta' && (
        <>
          <span className="anu-sub">Em quais canais cada tipo de máquina precisa estar. A barra de cobertura e o &quot;faltam N canais&quot; vêm daqui.</span>
          <div className="anu-meta">
            <span />
            {(['trator', 'implemento', 'usado'] as TipoMaquina[]).map((t) => <b key={t}>{ROTULO_TIPO[t]}</b>)}
            {manuais.filter((x) => x.ativo).map((x) => (
              <div key={x.id} style={{ display: 'contents' }}>
                <span>{x.nome}</span>
                {(['trator', 'implemento', 'usado'] as TipoMaquina[]).map((t) => (
                  <input key={t} type="checkbox" aria-label={`${x.nome} na meta de ${ROTULO_TIPO[t]}`} checked={c.meta[t].includes(x.id)} onChange={(e) => marcarMeta(t, x.id, e.target.checked)} />
                ))}
              </div>
            ))}
          </div>
        </>
      )}
      {aba === 'prazos' && (
        <div className="anu-dois">
          <label className="anu-campo">&quot;Sem divulgação&quot; depois de (dias no estoque sem anúncio)
            <input inputMode="numeric" value={c.diasSemDivulgacao} onChange={(e) => setC((v) => ({ ...v, diasSemDivulgacao: num(e.target.value) }))} />
          </label>
          <label className="anu-campo">Reservada há mais de (dias) → pausar os anúncios
            <input inputMode="numeric" value={c.diasReservaLonga} onChange={(e) => setC((v) => ({ ...v, diasReservaLonga: num(e.target.value) }))} />
          </label>
          <label className="anu-campo">Remoção parada há mais de (dias) → avisa as pessoas
            <input inputMode="numeric" value={c.diasEscalarRemocao} onChange={(e) => setC((v) => ({ ...v, diasEscalarRemocao: num(e.target.value) }))} />
          </label>
        </div>
      )}
      {aba === 'pessoas' && (
        <>
          <span className="anu-sub">Quem recebe no sino o anúncio de máquina vendida que ficou no ar (até 2 pessoas).</span>
          {[0, 1].map((i) => (
            <select key={i} className="anu-select" value={c.avisarRemocao[i] || ''} aria-label={`Pessoa ${i + 1} do aviso de remoção`}
              onChange={(e) => setC((v) => { const l = [...v.avisarRemocao]; l[i] = e.target.value; return { ...v, avisarRemocao: l.filter(Boolean) }; })}>
              <option value="">{i ? '(ninguém)' : 'Escolha…'}</option>
              {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
            </select>
          ))}
          <span className="anu-sub">Resumo da manhã (07:15): cada dono recebe as tarefas dele. As gerais (anunciar, definir preço, meta) vão para estas pessoas (até 3; vazio = as do aviso de remoção).</span>
          {[0, 1, 2].map((i) => (
            <select key={`r${i}`} className="anu-select" value={c.resumoPara[i] || ''} aria-label={`Pessoa ${i + 1} do resumo da manhã`}
              onChange={(e) => setC((v) => { const l = [...v.resumoPara]; l[i] = e.target.value; return { ...v, resumoPara: l.filter(Boolean) }; })}>
              <option value="">{i ? '(ninguém)' : 'Escolha…'}</option>
              {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
            </select>
          ))}
          <label className="anu-campo">Quem faz a ficha e as fotos do usado (recebe o aviso quando entra um usado no estoque)
            <select value={c.responsavelUsadoId || ''} onChange={(e) => setC((v) => ({ ...v, responsavelUsadoId: e.target.value || null }))}>
              <option value="">(ninguém)</option>
              {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
            </select>
          </label>
        </>
      )}
      <button type="button" className="anu-btn prim" disabled={salvando} onClick={async () => { setSalvando(true); const ok = await aoSalvar(c); setSalvando(false); if (ok) aoFechar(); }}>{salvando ? 'Salvando…' : 'Salvar a configuração'}</button>
    </Janela>
  );
}
