'use client';
// Digitação em DUPLA (inventário anual de peças): uma pessoa conta na prateleira e lê
// código + quantidade; a outra digita aqui no notebook, só com o teclado.
//   Local → (Enter) código → (Enter) quantidade → (Enter) grava e volta para o código.
// Contagem às cegas: o saldo não aparece; diferença alta pede para contarem de novo e,
// depois da 2ª contagem, mostra o saldo e pede a explicação.
import { useEffect, useMemo, useRef, useState } from 'react';
import { MapPin, Undo2, RotateCcw, CornerDownLeft, Eye } from 'lucide-react';
import { textoLocal, locacaoValida, type LocalAchado, type LocalPos } from '@/lib/ajustes/inventario-programado/regras';
import { api, fmtNum, fmtBRL } from './comum';

export interface ItemDupla {
  id: string; conta: string; codigo: string | null; descricao: string | null;
  qtd_contada: number | null; saldo_na_contagem: number | null; cmc?: number | null; observacao?: string | null;
  locais_achados?: LocalAchado[] | null; locacao_cadastro?: Partial<LocalPos> | null; incluido_na_contagem?: boolean; origem?: string | null;
}
interface Leitura { item: ItemDupla; qtd: number; local: string; indice: number; revelado: boolean; quando: number }
type Opcoes = Record<string, { prat: string[]; andar: string[]; caixa: string[] }>;

const vazio: LocalPos = { prat: '', andar: '', caixa: '' };

export default function DigitacaoDupla({ rodadaId, cego, itens, onItem, onRemovido }: {
  rodadaId: string; cego: boolean; itens: ItemDupla[];
  onItem: (i: ItemDupla) => void; onRemovido: (id: string) => void;
}) {
  const chaveLocal = `inv-dupla-local-${rodadaId}`;
  const [local, setLocal] = useState<LocalPos>(() => {
    try { const l = JSON.parse(localStorage.getItem(chaveLocal) || 'null'); return l ? { ...vazio, ...l } : vazio; } catch { return vazio; }
  });
  const [codigo, setCodigo] = useState('');
  const [qtd, setQtd] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [recontar, setRecontar] = useState<{ item: { id: string; codigo: string | null; descricao: string | null }; qtd1: string } | null>(null);
  const [qtd2, setQtd2] = useState('');
  const [escolher, setEscolher] = useState<{ id: string; conta: string; codigo: string | null; descricao: string | null }[] | null>(null);
  const [revelado, setRevelado] = useState<ItemDupla | null>(null);
  const [obs, setObs] = useState('');
  const [leituras, setLeituras] = useState<Leitura[]>([]);
  const [opcoes, setOpcoes] = useState<Opcoes>({});
  const refCodigo = useRef<HTMLInputElement>(null);
  const refQtd = useRef<HTMLInputElement>(null);
  const refQtd2 = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api<{ porEmpresa: Opcoes }>(`/api/ajustes/inventario/rodadas/${rodadaId}`, { acao: 'opcoes_locacao' })
      .then((j) => setOpcoes(j.porEmpresa || {})).catch(() => setOpcoes({}));
  }, [rodadaId, chaveLocal]);
  useEffect(() => { try { localStorage.setItem(chaveLocal, JSON.stringify(local)); } catch { /* cheio */ } }, [local, chaveLocal]);

  const listas = useMemo(() => {
    const u = (k: keyof LocalPos) => [...new Set(Object.values(opcoes).flatMap((o) => o[k] || []))].sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }));
    return { prat: u('prat'), andar: u('andar'), caixa: u('caixa') };
  }, [opcoes]);

  const contados = itens.filter((i) => i.qtd_contada != null).length;
  const daPrateleira = useMemo(() => {
    const p = local.prat.trim().toUpperCase();
    if (!p) return null;
    const lista = itens.filter((i) => locacaoValida(i.locacao_cadastro).prat.toUpperCase() === p && i.origem !== 'demo');
    return { total: lista.length, faltam: lista.filter((i) => i.qtd_contada == null).length };
  }, [itens, local.prat]);

  function focarCodigo() { setTimeout(() => refCodigo.current?.focus(), 0); }

  async function gravar(extra: Record<string, unknown>, qtdTexto: string) {
    setOcupado(true); setErro('');
    try {
      const j = await api<{ item?: ItemDupla; recontar?: boolean; escolher?: typeof escolher; revelar?: boolean; removido?: boolean }>(
        `/api/ajustes/inventario/rodadas/${rodadaId}`,
        { acao: 'contar_dupla', codigo, qtd: qtdTexto, local, ...extra },
      );
      if (j.escolher?.length) { setEscolher(j.escolher); return; }
      if (j.recontar && j.item) {
        setRecontar({ item: j.item, qtd1: qtdTexto }); setQtd2('');
        setTimeout(() => refQtd2.current?.focus(), 0);
        return;
      }
      const it = j.item!;
      onItem(it);
      const locais = it.locais_achados || [];
      setLeituras((l) => [{ item: it, qtd: Number(locais[locais.length - 1]?.qtd ?? 0), local: textoLocal(local), indice: locais.length - 1, revelado: !!j.revelar, quando: Date.now() }, ...l].slice(0, 15));
      setRecontar(null); setEscolher(null); setCodigo(''); setQtd('');
      if (j.revelar && cego) { setRevelado(it); setObs(it.observacao || ''); }
      else focarCodigo();
    } catch (e) {
      setErro((e as Error).message);
      focarCodigo();
    } finally { setOcupado(false); }
  }

  function enviarPrincipal() {
    if (!textoLocal(local)) { setErro('Informe o local (prateleira, andar ou caixa) onde vocês estão contando.'); return; }
    if (!codigo.trim()) { refCodigo.current?.focus(); return; }
    if (!qtd.trim()) { refQtd.current?.focus(); return; }
    gravar({}, qtd);
  }

  async function desfazer(l: Leitura) {
    setErro('');
    try {
      const j = await api<{ item?: ItemDupla; removido?: boolean }>(`/api/ajustes/inventario/rodadas/${rodadaId}`, { acao: 'desfazer_local', itemId: l.item.id, indice: l.indice });
      if (j.removido) onRemovido(l.item.id); else if (j.item) onItem(j.item);
      setLeituras((x) => x.filter((y) => y !== l));
    } catch (e) { setErro((e as Error).message); }
    focarCodigo();
  }

  async function salvarObs() {
    if (!revelado) return;
    try {
      const j = await api<{ item: ItemDupla }>(`/api/ajustes/inventario/rodadas/${rodadaId}`, { acao: 'contar', itemId: revelado.id, observacao: obs });
      onItem(j.item);
      setRevelado(null); setObs('');
      focarCodigo();
    } catch (e) { setErro((e as Error).message); }
  }

  const campoLocal = (k: keyof LocalPos, rotulo: string) => (
    <label className="nt-campo inv-dupla__local">
      <span className="nt-rotulo">{rotulo}</span>
      <input className="nt-input" list={`inv-dupla-${k}`} value={local[k]} autoComplete="off"
        onChange={(e) => setLocal((l) => ({ ...l, [k]: e.target.value.toUpperCase() }))}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); refCodigo.current?.focus(); } }} />
      <datalist id={`inv-dupla-${k}`}>{listas[k].map((v) => <option key={v} value={v} />)}</datalist>
    </label>
  );

  const dif = revelado ? Number(revelado.qtd_contada) - Number(revelado.saldo_na_contagem || 0) : 0;

  return (
    <section className="nt-card inv-dupla" aria-label="Digitação em dupla">
      <div className="inv-linha" style={{ justifyContent: 'space-between' }}>
        <h2 className="inv-secao-titulo" style={{ fontSize: 'var(--fs-md)', margin: 0 }}><MapPin size="1em" aria-hidden /> Digitação em dupla{cego ? ' · às cegas' : ''}</h2>
        <span className="inv-xs">
          {contados} de {itens.length} contados
          {daPrateleira ? ` · prateleira ${local.prat}: faltam ${daPrateleira.faltam} de ${daPrateleira.total} da lista` : ''}
        </span>
      </div>

      <div className="inv-dupla__linha">
        {campoLocal('prat', 'Prateleira')}
        {campoLocal('andar', 'Andar')}
        {campoLocal('caixa', 'Caixa')}
        <label className="nt-campo inv-dupla__codigo">
          <span className="nt-rotulo">Código da peça</span>
          <input ref={refCodigo} className="nt-input inv-dupla__grande" value={codigo} autoComplete="off" autoFocus disabled={!!recontar || !!revelado}
            onChange={(e) => setCodigo(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (codigo.trim()) refQtd.current?.focus(); } }} />
        </label>
        <label className="nt-campo inv-dupla__qtd">
          <span className="nt-rotulo">Quantidade</span>
          <input ref={refQtd} className="nt-input inv-dupla__grande" inputMode="decimal" value={qtd} autoComplete="off" disabled={!!recontar || !!revelado}
            onChange={(e) => setQtd(e.target.value.replace(/[^\d.,]/g, ''))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); enviarPrincipal(); }
              if (e.key === 'Escape') { e.preventDefault(); refCodigo.current?.focus(); }
            }} />
        </label>
        <button type="button" className="nt-btn nt-btn--primario inv-dupla__ok" disabled={ocupado || !!recontar || !!revelado} onClick={enviarPrincipal}>
          <CornerDownLeft size="1em" /> {ocupado ? 'Gravando…' : 'Gravar'}
        </button>
      </div>
      <span className="inv-xs">
        Local → Enter → código → Enter → quantidade → Enter. Esc volta ao código. A mesma peça em dois lugares: digite nos dois, as quantidades somam.
        {!textoLocal(local) && <b> Informe o local antes de começar a prateleira.</b>}
      </span>

      {erro && <div className="inv-aviso inv-aviso--erro" role="alert">{erro}</div>}

      {escolher && (
        <div className="inv-aviso inv-aviso--atencao" role="alert">
          <span>Este código existe nas duas empresas. Qual é?</span>
          <div className="inv-linha">
            {escolher.map((o) => (
              <button key={o.id} type="button" className="nt-btn nt-btn--secundario nt-btn--sm" onClick={() => gravar({ itemId: o.id }, qtd)}>{o.conta} · {o.codigo} {o.descricao?.slice(0, 40)}</button>
            ))}
            <button type="button" className="nt-btn nt-btn--fantasma nt-btn--sm" onClick={() => { setEscolher(null); focarCodigo(); }}>Cancelar</button>
          </div>
        </div>
      )}

      {recontar && (
        <div className="inv-aviso inv-aviso--atencao inv-dupla__recontar" role="alert">
          <span><RotateCcw size="1em" style={{ verticalAlign: '-0.15em' }} aria-hidden /> <b>Diferença alta em {recontar.item.codigo}</b> ({recontar.item.descricao}). Peça para contarem de novo neste local e digite a 2ª contagem.</span>
          <div className="inv-linha">
            <input ref={refQtd2} className="nt-input inv-dupla__grande" style={{ width: '9rem' }} inputMode="decimal" aria-label="Segunda contagem" value={qtd2}
              onChange={(e) => setQtd2(e.target.value.replace(/[^\d.,]/g, ''))}
              onKeyDown={(e) => { if (e.key === 'Enter' && qtd2.trim()) { e.preventDefault(); gravar({ itemId: recontar.item.id, recontagem: recontar.qtd1 }, qtd2); } }} />
            <button type="button" className="nt-btn nt-btn--primario" disabled={ocupado || !qtd2.trim()} onClick={() => gravar({ itemId: recontar.item.id, recontagem: recontar.qtd1 }, qtd2)}>Gravar 2ª contagem</button>
            <button type="button" className="nt-btn nt-btn--secundario" disabled={ocupado} title="A peça também está em outro local: grava esta quantidade e confere quando o último local entrar"
              onClick={() => gravar({ itemId: recontar.item.id, maisEmOutroLocal: true }, recontar.qtd1)}>Tem mais em outro lugar</button>
            <button type="button" className="nt-btn nt-btn--fantasma" onClick={() => { setRecontar(null); focarCodigo(); }}>Cancelar</button>
          </div>
        </div>
      )}

      {revelado && (
        <div className={`inv-aviso ${dif === 0 ? 'inv-aviso--ok' : 'inv-aviso--erro'}`} role="alert" style={{ display: 'grid', gap: 'var(--sp-2)' }}>
          <span><Eye size="1em" style={{ verticalAlign: '-0.15em' }} aria-hidden /> <b>{revelado.codigo}</b> · saldo na Omie <b>{fmtNum(revelado.saldo_na_contagem)}</b> · achado <b>{fmtNum(revelado.qtd_contada)}</b>
            {dif !== 0 && <> · diferença <b>{dif > 0 ? '+' : ''}{fmtNum(dif)}</b> ({fmtBRL(dif * Number(revelado.cmc || 0))})</>}</span>
          {dif !== 0 && (
            <input className="nt-input" autoFocus placeholder="Explique a diferença (ex.: peça em outro setor, venda sem baixa) e tecle Enter" value={obs}
              onChange={(e) => setObs(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); salvarObs(); } }} />
          )}
          <div className="inv-linha">
            <button type="button" className="nt-btn nt-btn--primario nt-btn--sm" onClick={salvarObs}>{dif !== 0 ? 'Salvar e continuar' : 'Continuar'}</button>
            {dif !== 0 && <button type="button" className="nt-btn nt-btn--fantasma nt-btn--sm" onClick={() => { setRevelado(null); focarCodigo(); }}>Explicar depois</button>}
          </div>
        </div>
      )}

      {leituras.length > 0 && (
        <div className="nt-tabela-rolagem">
          <table className="nt-tabela">
            <thead><tr><th>Código</th><th>Descrição</th><th>Local</th><th className="nt-num">Qtd</th><th className="nt-num">Total da peça</th>{!cego && <th className="nt-num">Saldo Omie</th>}<th /></tr></thead>
            <tbody>
              {leituras.map((l) => (
                <tr key={`${l.item.id}-${l.quando}`}>
                  <td className="inv-mono">{l.item.codigo}{l.item.incluido_na_contagem && <span className="nt-badge nt-badge--info" style={{ marginLeft: 'var(--sp-1)' }}>Fora da lista</span>}</td>
                  <td style={{ overflowWrap: 'anywhere' }}>{l.item.descricao}</td>
                  <td className="inv-xs">{l.local || '—'}</td>
                  <td className="nt-num">{fmtNum(l.qtd)}</td>
                  <td className="nt-num">{fmtNum(l.item.qtd_contada)}</td>
                  {!cego && <td className="nt-num">{fmtNum(l.item.saldo_na_contagem)}</td>}
                  <td><button type="button" className="nt-btn nt-btn--fantasma nt-btn--sm" onClick={() => desfazer(l)} title="Tirar esta leitura"><Undo2 size="1em" /> Desfazer</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
