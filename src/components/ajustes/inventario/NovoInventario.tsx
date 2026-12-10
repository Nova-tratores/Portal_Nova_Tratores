'use client';
// Janela "Novo inventário" / "Editar inventário": o que contar (famílias + produtos avulsos),
// quem conta, quem aprova (chefe → responsável pelo sistema), recorrência e prazo.
import { useEffect, useMemo, useRef, useState } from 'react';
import { X, Search, Tractor, Plus, Users } from 'lucide-react';
import { RECORRENCIAS, type Recorrencia } from '@/lib/ajustes/inventario-programado/regras';
import { api, apiMetodo, fmtBRL } from './comum';

export interface UsuarioOpcao { id: string; nome: string; avatar_url: string | null; funcao: string | null }
interface Familia { conta: 'NOVA' | 'CASTRO'; codigo: number; nome: string; maquina: boolean; produtos: number; comSaldo: number }
interface ProdutoSel { conta: 'NOVA' | 'CASTRO'; codigo_produto: number; codigo: string | null; descricao: string | null }
export interface ProgramaEdicao {
  id: string; nome: string; instrucoes: string | null; escopo: { familias?: { conta: 'NOVA' | 'CASTRO'; codigo: number; nome: string }[]; produtos?: ProdutoSel[]; so_com_saldo?: boolean; foto_plaqueta?: boolean; incluir_demos?: boolean; valor_minimo?: number | null;
    dupla?: boolean; cego?: boolean; limite_qtd?: number | null; limite_valor?: number | null };
  responsavel_id: string; aprovador1_id: string; aprovador2_id: string; recorrencia: Recorrencia; proxima_em: string | null; prazo_dias: number;
}

/** "5.000,50" / "5000.5" / "5000" → número; vazio ou 0 = null. */
function valorMinNum(t: string): number | null {
  const s = t.trim();
  if (!s) return null;
  const n = Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '') : s);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function hoje() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
}

export default function NovoInventario({ usuarios, sistemaPadrao, prazoPadrao, editando, onFechar, onSalvo }: {
  usuarios: UsuarioOpcao[]; sistemaPadrao: string | null; prazoPadrao: number; editando?: ProgramaEdicao | null;
  onFechar: () => void; onSalvo: (msg: string) => void;
}) {
  const [nome, setNome] = useState(editando?.nome || '');
  const [instrucoes, setInstrucoes] = useState(editando?.instrucoes || '');
  const [familias, setFamilias] = useState<Familia[] | null>(null);
  const [selFam, setSelFam] = useState<Set<string>>(new Set((editando?.escopo.familias || []).map((f) => `${f.conta}:${f.codigo}`)));
  const [contaFam, setContaFam] = useState<'NOVA' | 'CASTRO' | 'AMBAS'>('AMBAS');
  const [buscaFam, setBuscaFam] = useState('');
  const [produtos, setProdutos] = useState<ProdutoSel[]>(editando?.escopo.produtos || []);
  const [buscaProd, setBuscaProd] = useState('');
  const [achados, setAchados] = useState<(ProdutoSel & { estoque: number })[]>([]);
  const [soComSaldo, setSoComSaldo] = useState(editando?.escopo.so_com_saldo ?? true);
  const [fotoPlaqueta, setFotoPlaqueta] = useState(editando?.escopo.foto_plaqueta ?? true);
  const [incluirDemos, setIncluirDemos] = useState(editando?.escopo.incluir_demos ?? false);
  const [valorMin, setValorMin] = useState(editando?.escopo.valor_minimo ? String(editando.escopo.valor_minimo).replace('.', ',') : '');
  const [dupla, setDupla] = useState(editando?.escopo.dupla ?? false);
  const [cego, setCego] = useState(editando?.escopo.cego ?? true);
  const [limQtd, setLimQtd] = useState(String(editando?.escopo.limite_qtd ?? 2));
  const [limValor, setLimValor] = useState(String(editando?.escopo.limite_valor ?? 200).replace('.', ','));
  const [responsavel, setResponsavel] = useState(editando?.responsavel_id || '');
  const [chefe, setChefe] = useState(editando?.aprovador1_id || '');
  const [sistema, setSistema] = useState(editando?.aprovador2_id || sistemaPadrao || '');
  const [recorrencia, setRecorrencia] = useState<Recorrencia>(editando?.recorrencia || 'unica');
  const [inicio, setInicio] = useState(editando?.proxima_em || hoje());
  const [prazo, setPrazo] = useState(String(editando?.prazo_dias || prazoPadrao || 7));
  const [previa, setPrevia] = useState<{ produtos: number; comSaldo: number; valor: number; demos?: number } | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const chefeMexido = useRef(!!editando);

  useEffect(() => {
    api<{ familias: Familia[] }>('/api/ajustes/inventario/programas?familias=1')
      .then((j) => setFamilias(j.familias)).catch((e) => setErro(e.message));
  }, []);

  // sugere o chefe = gestor do responsável no organograma
  useEffect(() => {
    if (!responsavel || chefeMexido.current) return;
    api<{ chefe: string | null }>(`/api/ajustes/inventario/programas?chefe=${responsavel}`)
      .then((j) => { if (j.chefe && !chefeMexido.current) setChefe(j.chefe); }).catch(() => {});
  }, [responsavel]);

  const escopo = useMemo(() => ({
    familias: (familias || []).filter((f) => selFam.has(`${f.conta}:${f.codigo}`)).map((f) => ({ conta: f.conta, codigo: f.codigo, nome: f.nome })),
    produtos, so_com_saldo: soComSaldo, incluir_demos: incluirDemos,
    valor_minimo: valorMinNum(valorMin),
  }), [familias, selFam, produtos, soComSaldo, incluirDemos, valorMin]);
  const escopoSalvar = {
    ...escopo, foto_plaqueta: fotoPlaqueta, dupla, cego: dupla && cego,
    limite_qtd: limQtd.trim() !== '' && Number(limQtd.replace(',', '.')) >= 0 ? Number(limQtd.replace(',', '.')) : 2,
    limite_valor: valorMinNum(limValor) ?? 200,
  };

  /** Atalho: inventário anual de peças de UMA empresa, em dupla e às cegas. */
  function modeloAnual(conta: 'NOVA' | 'CASTRO' | 'AMBAS') {
    const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
    const pecas = (familias || []).filter((f) => (conta === 'AMBAS' || f.conta === conta) && semAcento(f.nome) === 'pecas');
    if (!pecas.length) { setErro(`Não achei a família "Peças"${conta === 'AMBAS' ? '' : ` da ${conta}`}.`); return; }
    setErro('');
    setSelFam(new Set(pecas.map((f) => `${f.conta}:${f.codigo}`)));
    setContaFam(conta);
    setProdutos([]); setIncluirDemos(false); setValorMin('');
    setSoComSaldo(true); setFotoPlaqueta(false);
    setDupla(true); setCego(true); setLimQtd('2'); setLimValor('200');
    setPrazo('15');
    if (nome.trim().length < 3) setNome(`Inventário anual de peças ${hoje().slice(0, 4)} — ${conta === 'AMBAS' ? 'NOVA e CASTRO' : conta}`);
    if (!instrucoes.trim()) setInstrucoes('Contagem em dupla: uma pessoa conta na prateleira e lê código e quantidade; a outra digita no notebook. Cada notebook tem a sua parte (a sua lista). Andem prateleira por prateleira e informem o local antes de começar cada uma. Peça fora da lista também entra. No fim, o responsável unifica as partes.');
  }

  // prévia do tamanho
  useEffect(() => {
    if (!escopo.familias.length && !escopo.produtos.length && !escopo.incluir_demos) { setPrevia(null); return; }
    const t = setTimeout(() => {
      api<{ previa: { produtos: number; comSaldo: number; valor: number; demos?: number } }>(`/api/ajustes/inventario/programas?previa=${encodeURIComponent(JSON.stringify(escopo))}`)
        .then((j) => setPrevia(j.previa)).catch(() => setPrevia(null));
    }, 500);
    return () => clearTimeout(t);
  }, [escopo]);

  // busca de produto avulso
  useEffect(() => {
    if (buscaProd.trim().length < 2) { setAchados([]); return; }
    const t = setTimeout(() => {
      api<{ produtos: { conta: 'NOVA' | 'CASTRO'; codigoProduto: number; codigo: string | null; descricao: string | null; estoque: number }[] }>(
        `/api/ajustes/inventario/programas?buscar=${encodeURIComponent(buscaProd.trim())}`,
      ).then((j) => setAchados(j.produtos.map((p) => ({ conta: p.conta, codigo_produto: p.codigoProduto, codigo: p.codigo, descricao: p.descricao, estoque: p.estoque }))))
        .catch(() => setAchados([]));
    }, 350);
    return () => clearTimeout(t);
  }, [buscaProd]);

  const famVisiveis = (familias || []).filter((f) => (contaFam === 'AMBAS' || f.conta === contaFam)
    && (!buscaFam.trim() || f.nome.toLowerCase().includes(buscaFam.trim().toLowerCase())))
    .sort((a, b) => contaFam === 'AMBAS' ? a.nome.localeCompare(b.nome, 'pt-BR') || a.conta.localeCompare(b.conta) : 0);
  const selPorConta = { NOVA: 0, CASTRO: 0 } as Record<'NOVA' | 'CASTRO', number>;
  for (const k of selFam) { const c = k.split(':')[0] as 'NOVA' | 'CASTRO'; if (c in selPorConta) selPorConta[c]++; }
  const alternar = (f: Familia) => setSelFam((s) => {
    const n = new Set(s); const k = `${f.conta}:${f.codigo}`;
    if (n.has(k)) n.delete(k); else n.add(k);
    return n;
  });
  const marcarMaquinas = () => setSelFam((s) => {
    const n = new Set(s);
    for (const f of familias || []) if ((contaFam === 'AMBAS' || f.conta === contaFam) && f.maquina) n.add(`${f.conta}:${f.codigo}`);
    return n;
  });

  async function salvar() {
    setErro('');
    if (nome.trim().length < 3) return setErro('Dê um nome ao inventário.');
    if (!escopo.familias.length && !escopo.produtos.length && !escopo.incluir_demos) return setErro('Escolha ao menos uma família, um produto ou as máquinas em demonstração.');
    if (!responsavel || !chefe || !sistema) return setErro('Escolha quem conta e os dois aprovadores.');
    setSalvando(true);
    const corpo = { nome, instrucoes, escopo: escopoSalvar, responsavel_id: responsavel, aprovador1_id: chefe, aprovador2_id: sistema, recorrencia, inicio, prazo_dias: Number(prazo) || 7 };
    try {
      if (editando) {
        await apiMetodo(`/api/ajustes/inventario/programas/${editando.id}`, 'PATCH', corpo);
        onSalvo('Inventário alterado. Vale para as próximas rodadas.');
      } else {
        const j = await api<{ rodada: { numero: number } | null }>('/api/ajustes/inventario/programas', corpo);
        onSalvo(j.rodada ? 'Inventário criado e a 1ª contagem já foi aberta.' : 'Inventário criado. A contagem abre na data de início.');
      }
    } catch (e) {
      setErro((e as Error).message);
    } finally { setSalvando(false); }
  }

  const selectPessoa = (valor: string, mudar: (v: string) => void, rotulo: string, ajuda: string, aoMudar?: () => void) => (
    <div className="nt-campo">
      <label>{rotulo}</label>
      <select className="nt-input" value={valor} onChange={(e) => { mudar(e.target.value); aoMudar?.(); }}>
        <option value="">Escolha…</option>
        {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}{u.funcao ? ` · ${u.funcao}` : ''}</option>)}
      </select>
      <span className="nt-ajuda">{ajuda}</span>
    </div>
  );

  return (
    <div className="inv-fundo" role="dialog" aria-modal="true" aria-label={editando ? 'Editar inventário' : 'Novo inventário'} onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="inv-janela">
        <div className="inv-janela__topo">
          <h2>{editando ? 'Editar inventário' : 'Novo inventário'}</h2>
          <button type="button" className="nt-btn nt-btn--fantasma" onClick={onFechar} aria-label="Fechar"><X size="1.2em" /></button>
        </div>
        <div className="inv-janela__corpo">
          <div className="nt-campo">
            <label htmlFor="inv-nome">Nome</label>
            <input id="inv-nome" className="nt-input" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Máquinas do pátio" maxLength={120} />
          </div>

          {!editando && (
            <div className="inv-aviso inv-aviso--ok" style={{ display: 'grid', gap: 'var(--sp-2)' }}>
              <span><Users size="1em" style={{ verticalAlign: '-0.15em' }} aria-hidden /> <b>Inventário anual de peças</b>: preenche tudo para a contagem em dupla (família Peças com saldo, pelo depósito, às cegas). Com as duas empresas num inventário só, cada notebook conta a sua parte e o relatório cruza NOVA × CASTRO.</span>
              <div className="inv-linha">
                <button type="button" className="nt-btn nt-btn--secundario nt-btn--sm" disabled={!familias} onClick={() => modeloAnual('NOVA')}>Anual de peças · NOVA</button>
                <button type="button" className="nt-btn nt-btn--secundario nt-btn--sm" disabled={!familias} onClick={() => modeloAnual('CASTRO')}>Anual de peças · CASTRO</button>
                <button type="button" className="nt-btn nt-btn--primario nt-btn--sm" disabled={!familias} onClick={() => modeloAnual('AMBAS')}>Anual de peças · NOVA + CASTRO</button>
              </div>
            </div>
          )}

          <section className="nt-campo">
            <span className="nt-rotulo">O que contar</span>
            <div className="inv-linha">
              {(['AMBAS', 'NOVA', 'CASTRO'] as const).map((c) => (
                <button key={c} type="button" className={`inv-chip${contaFam === c ? ' inv-chip--ativo' : ''}`} onClick={() => setContaFam(c)}>
                  {c === 'AMBAS' ? 'As duas empresas' : c}{c !== 'AMBAS' && selPorConta[c] ? ` (${selPorConta[c]})` : ''}
                </button>
              ))}
              <input className="nt-input" style={{ flex: '1 1 12rem' }} placeholder="Filtrar famílias…" value={buscaFam} onChange={(e) => setBuscaFam(e.target.value)} />
              <button type="button" className="nt-btn nt-btn--secundario nt-btn--sm" onClick={marcarMaquinas}><Tractor size="1em" /> {contaFam === 'AMBAS' ? 'Marcar as de máquina das duas' : `Marcar as de máquina da ${contaFam}`}</button>
            </div>
            <div className="inv-familias">
              {!familias && <span className="inv-muted">Carregando famílias…</span>}
              {familias && !famVisiveis.length && <span className="inv-muted">Nenhuma família com produto ativo.</span>}
              {famVisiveis.map((f) => (
                <label key={`${f.conta}:${f.codigo}`} className="inv-familia">
                  <input type="checkbox" checked={selFam.has(`${f.conta}:${f.codigo}`)} onChange={() => alternar(f)} />
                  <span>{contaFam === 'AMBAS' && <b className="inv-xs">{f.conta} · </b>}{f.nome} <span className="inv-xs">· {f.comSaldo} com saldo de {f.produtos}</span></span>
                </label>
              ))}
            </div>
            <label className="inv-familia">
              <input type="checkbox" checked={soComSaldo} onChange={(e) => setSoComSaldo(e.target.checked)} />
              <span>Das famílias, só os produtos com saldo na Omie (os produtos avulsos entram sempre)</span>
            </label>
            <label className="inv-familia" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
              <span>Das famílias, só os produtos de valor alto: custo unitário a partir de R$</span>
              <input className="nt-input" inputMode="decimal" style={{ width: '8rem', minHeight: '2.5rem' }} placeholder="todos"
                value={valorMin} onChange={(e) => setValorMin(e.target.value.replace(/[^\d.,]/g, ''))} aria-label="Custo unitário mínimo em reais" />
              <span className="inv-xs">(custo médio da Omie; vazio = todos. Ex.: 5.000 em Agricultura de Precisão deixa só GPS, pilotos e monitores)</span>
            </label>
            <label className="inv-familia">
              <input type="checkbox" checked={incluirDemos} onChange={(e) => setIncluirDemos(e.target.checked)} />
              <span><b>Incluir as máquinas em demonstração</b> (NOVA e CASTRO): quem conta confirma se cada uma está no cliente. Não corrige a Omie; a volta se registra em Demonstrações.</span>
            </label>
          </section>

          <section className="nt-campo">
            <span className="nt-rotulo">Produtos avulsos</span>
            <div style={{ position: 'relative' }}>
              <Search size="1em" style={{ position: 'absolute', left: '0.75rem', top: '0.85rem', color: 'var(--c-text-muted)' }} aria-hidden />
              <input className="nt-input" style={{ paddingLeft: '2.25rem', width: '100%' }} placeholder="Buscar por código ou descrição…" value={buscaProd} onChange={(e) => setBuscaProd(e.target.value)} />
            </div>
            {achados.length > 0 && (
              <div className="inv-sugestoes">
                {achados.map((p) => (
                  <button key={`${p.conta}:${p.codigo_produto}`} type="button" onClick={() => {
                    setProdutos((l) => l.some((x) => x.conta === p.conta && x.codigo_produto === p.codigo_produto) ? l : [...l, { conta: p.conta, codigo_produto: p.codigo_produto, codigo: p.codigo, descricao: p.descricao }]);
                    setBuscaProd(''); setAchados([]);
                  }}>
                    <Plus size="1em" style={{ verticalAlign: '-0.15em' }} /> <b>{p.conta}</b> · <span className="inv-mono">{p.codigo}</span> {p.descricao} <span className="inv-xs">· saldo {p.estoque}</span>
                  </button>
                ))}
              </div>
            )}
            {produtos.length > 0 && (
              <div className="inv-linha">
                {produtos.map((p) => (
                  <span key={`${p.conta}:${p.codigo_produto}`} className="inv-tag">
                    {p.conta} · <span className="inv-mono">{p.codigo}</span> {p.descricao?.slice(0, 40)}
                    <button type="button" aria-label="Tirar" onClick={() => setProdutos((l) => l.filter((x) => !(x.conta === p.conta && x.codigo_produto === p.codigo_produto)))}>×</button>
                  </span>
                ))}
              </div>
            )}
            <span className="inv-aviso inv-aviso--ok" aria-live="polite">
              {previa ? <>Vai contar <b>{previa.produtos}</b> produto(s) · {previa.comSaldo} com saldo · {fmtBRL(previa.valor)} em estoque{incluirDemos ? <> · <b>{previa.demos ?? 0}</b> em demonstração</> : null}</> : 'Escolha famílias ou produtos para ver o tamanho do inventário.'}
            </span>
          </section>

          <label className="inv-familia">
            <input type="checkbox" checked={dupla} onChange={(e) => setDupla(e.target.checked)} />
            <span><b>Contagem em dupla, pelo depósito</b>: uma pessoa conta e lê o código, a outra digita no notebook. Andam prateleira por prateleira, o local onde cada peça foi achada fica gravado (dá para corrigir a locação na Omie no fim) e peça fora da lista também entra. Aceita até 3.000 itens.</span>
          </label>
          {dupla && (
            <div className="nt-campo" style={{ paddingLeft: 'var(--sp-4)' }}>
              <label className="inv-familia">
                <input type="checkbox" checked={cego} onChange={(e) => setCego(e.target.checked)} />
                <span><b>Às cegas</b>: o saldo da Omie não aparece antes de digitar. Diferença pequena grava direto; diferença alta pede para contar de novo e só então mostra o saldo.</span>
              </label>
              {cego && (
                <div className="inv-linha" style={{ alignItems: 'center' }}>
                  <span>Diferença alta = mais de</span>
                  <input className="nt-input" inputMode="decimal" style={{ width: '5rem', minHeight: '2.5rem' }} value={limQtd} onChange={(e) => setLimQtd(e.target.value.replace(/[^\d.,]/g, ''))} aria-label="Limite em unidades" />
                  <span>unidade(s) ou mais de R$</span>
                  <input className="nt-input" inputMode="decimal" style={{ width: '7rem', minHeight: '2.5rem' }} value={limValor} onChange={(e) => setLimValor(e.target.value.replace(/[^\d.,]/g, ''))} aria-label="Limite em reais" />
                  <span className="inv-xs">(pelo custo médio)</span>
                </div>
              )}
            </div>
          )}

          <label className="inv-familia">
            <input type="checkbox" checked={fotoPlaqueta} onChange={(e) => setFotoPlaqueta(e.target.checked)} />
            <span><b>Obrigatório fotografar a plaqueta</b> de cada item contado (só envia para aprovação com a foto anexada ao item)</span>
          </label>

          <section className="inv-form2">
            {selectPessoa(responsavel, setResponsavel, 'Quem conta', 'Registra as quantidades, explica as diferenças e anexa documentos.')}
            {selectPessoa(chefe, setChefe, '1º aprovador: chefe do setor', 'Vem sugerido o gestor de quem conta (organograma).', () => { chefeMexido.current = true; })}
            {selectPessoa(sistema, setSistema, '2º aprovador: responsável pelo sistema', 'Aprova por último e corrige na Omie.')}
          </section>

          <section className="inv-form2">
            <div className="nt-campo">
              <label htmlFor="inv-rec">Repetir</label>
              <select id="inv-rec" className="nt-input" value={recorrencia} onChange={(e) => setRecorrencia(e.target.value as Recorrencia)}>
                {RECORRENCIAS.map((r) => <option key={r.valor} value={r.valor}>{r.rotulo}</option>)}
              </select>
            </div>
            <div className="nt-campo">
              <label htmlFor="inv-ini">{recorrencia === 'unica' ? 'Abrir a contagem em' : '1ª contagem em'}</label>
              <input id="inv-ini" type="date" className="nt-input" value={inicio} onChange={(e) => setInicio(e.target.value)} />
              <span className="nt-ajuda">Hoje ou antes = abre agora.</span>
            </div>
            <div className="nt-campo">
              <label htmlFor="inv-prazo">Prazo para contar (dias)</label>
              <input id="inv-prazo" type="number" min={1} max={90} className="nt-input" value={prazo} onChange={(e) => setPrazo(e.target.value)} />
            </div>
          </section>

          <div className="nt-campo">
            <label htmlFor="inv-inst">Instruções para quem conta (opcional)</label>
            <textarea id="inv-inst" className="nt-input" rows={3} value={instrucoes} onChange={(e) => setInstrucoes(e.target.value)} placeholder="Ex.: conferir o chassi de cada máquina e fotografar a plaqueta." />
          </div>
          {erro && <div className="inv-aviso inv-aviso--erro" role="alert">{erro}</div>}
        </div>
        <div className="inv-janela__rodape">
          <button type="button" className="nt-btn nt-btn--secundario" onClick={onFechar}>Cancelar</button>
          <button type="button" className="nt-btn nt-btn--primario" disabled={salvando} onClick={salvar}>
            {salvando ? 'Salvando…' : editando ? 'Salvar alterações' : 'Criar inventário'}
          </button>
        </div>
      </div>
    </div>
  );
}
