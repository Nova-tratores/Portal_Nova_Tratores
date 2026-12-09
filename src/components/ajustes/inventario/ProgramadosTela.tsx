'use client';
// /ajustes/inventario/programados — "Para você agora", os inventários (modelos) e as rodadas.
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Plus, Settings, Play, Pause, Pencil, CalendarClock, Trash2, Archive } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { usePermissoes } from '@/hooks/usePermissoes';
import {
  ETAPA_INFO, numeroRodada, papelDaVez, rotuloRecorrencia, type Etapa, type Recorrencia,
} from '@/lib/ajustes/inventario-programado/regras';
import { api, apiMetodo, ComoLer, fmtBRL, fmtData, fmtDataHora, InventarioAbas, Pessoa, SeloEtapa } from './comum';
import NovoInventario, { type ProgramaEdicao, type UsuarioOpcao } from './NovoInventario';

interface RodadaLista {
  id: string; numero: number; etapa: Etapa; nome: string; recorrencia: Recorrencia; prazo: string | null; aberta_em: string;
  responsavel_id: string; aprovador1_id: string; aprovador2_id: string; daVez: string | null;
  contagem: { total: number; contados: number; divergentes: number };
}
interface Programa extends ProgramaEdicao {
  ativo: boolean; ultima: { id: string; numero: number; etapa: Etapa } | null;
  excluido_em?: string | null; excluido_por_nome?: string | null; excluido_motivo?: string | null;
  pessoas: Record<string, { nome: string; avatar_url: string | null }>;
  escopo: ProgramaEdicao['escopo'];
}
type PessoasMapa = Record<string, { nome: string; avatar_url: string | null }>;

const ACAO_DA_VEZ: Record<string, string> = { responsavel: 'Contar', aprovador1: 'Aprovar (chefe)', aprovador2: 'Aprovar e corrigir na Omie' };

function CartaoRodada({ r, pessoas, eu }: { r: RodadaLista; pessoas: PessoasMapa; eu: string }) {
  const pct = r.contagem.total ? Math.round((r.contagem.contados / r.contagem.total) * 100) : 0;
  const papel = papelDaVez(r.etapa);
  const minhaVez = r.daVez === eu;
  const atrasada = r.etapa === 'contando' && r.prazo && r.prazo < new Date().toISOString().slice(0, 10);
  return (
    <Link href={`/ajustes/inventario/programados/${r.id}`} className="inv-card">
      <div className="inv-linha" style={{ justifyContent: 'space-between' }}>
        <span className="inv-mono inv-xs">{numeroRodada(r.numero)}</span>
        <SeloEtapa etapa={r.etapa} />
      </div>
      <span className="inv-card__nome">{r.nome}</span>
      <div className="inv-barra" aria-label={`${pct}% contado`}><i style={{ width: `${pct}%` }} /></div>
      <span className="inv-muted">
        {r.contagem.contados} de {r.contagem.total} contados · {r.contagem.divergentes} diferença(s)
        {r.prazo && <> · prazo {fmtData(r.prazo)}{atrasada && <b style={{ color: 'var(--c-danger)' }}> (atrasado)</b>}</>}
      </span>
      {r.daVez && (
        <span className="inv-linha">
          <span className="inv-xs">Com:</span>
          <Pessoa nome={pessoas[r.daVez]?.nome} foto={pessoas[r.daVez]?.avatar_url} />
          {minhaVez && papel && <span className="nt-badge nt-badge--info">Sua vez: {ACAO_DA_VEZ[papel]}</span>}
        </span>
      )}
    </Link>
  );
}

export default function ProgramadosTela() {
  const { userProfile } = useAuth();
  const { pode, isAdmin, loading: permLoading } = usePermissoes(userProfile?.id);
  const gestor = pode('ajustes', 'inventario-programado');
  const [minhas, setMinhas] = useState<RodadaLista[]>([]);
  const [pessoasMinhas, setPessoasMinhas] = useState<PessoasMapa>({});
  const [programas, setProgramas] = useState<Programa[]>([]);
  const [rodadas, setRodadas] = useState<RodadaLista[]>([]);
  const [pessoas, setPessoas] = useState<PessoasMapa>({});
  const [usuarios, setUsuarios] = useState<UsuarioOpcao[]>([]);
  const [config, setConfig] = useState<{ responsavel_sistema_id: string | null; prazo_padrao_dias: number }>({ responsavel_sistema_id: null, prazo_padrao_dias: 7 });
  const [filtro, setFiltro] = useState<'abertas' | 'todas' | Etapa>('abertas');
  const [janela, setJanela] = useState<'nova' | ProgramaEdicao | null>(null);
  const [verConfig, setVerConfig] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [migracao, setMigracao] = useState(false);
  const [msg, setMsg] = useState('');
  const [excluir, setExcluir] = useState<Programa | null>(null);
  const [verExcluidos, setVerExcluidos] = useState(false);
  const eu = userProfile?.id || '';

  const carregar = useCallback(async () => {
    setErro('');
    try {
      const m = await api<{ rodadas: RodadaLista[]; pessoas: PessoasMapa }>('/api/ajustes/inventario/rodadas?participo=1');
      setMinhas(m.rodadas); setPessoasMinhas(m.pessoas);
      if (gestor) {
        const [p, r] = await Promise.all([
          api<{ programas: Programa[]; usuarios: UsuarioOpcao[]; config: typeof config }>('/api/ajustes/inventario/programas'),
          api<{ rodadas: RodadaLista[]; pessoas: PessoasMapa }>('/api/ajustes/inventario/rodadas'),
        ]);
        setProgramas(p.programas); setUsuarios(p.usuarios); setConfig(p.config);
        setRodadas(r.rodadas); setPessoas(r.pessoas);
      }
    } catch (e) {
      const err = e as Error & { migracao?: boolean };
      if (err.migracao) setMigracao(true); else setErro(err.message);
    } finally { setCarregando(false); }
  }, [gestor]);

  useEffect(() => { if (!permLoading && eu) carregar(); }, [permLoading, eu, carregar]);
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(''), 5000); return () => clearTimeout(t); }, [msg]);

  async function acaoPrograma(p: Programa, acao: 'pausar' | 'retomar' | 'abrir_agora') {
    try {
      await apiMetodo(`/api/ajustes/inventario/programas/${p.id}`, 'PATCH', { acao });
      setMsg(acao === 'abrir_agora' ? 'Contagem aberta. Quem conta foi avisado no sino.' : acao === 'pausar' ? 'Inventário pausado.' : 'Inventário retomado.');
      carregar();
    } catch (e) { setErro((e as Error).message); }
  }

  async function confirmarExclusao(p: Programa, motivo: string) {
    try {
      const j = await apiMetodo<{ canceladas?: number }>(`/api/ajustes/inventario/programas/${p.id}`, 'PATCH', { acao: 'excluir', motivo });
      setExcluir(null);
      setMsg(`Inventário excluído${j.canceladas ? ` (${j.canceladas} contagem aberta cancelada)` : ''}. Tudo continua guardado em “Ver excluídos”.`);
      carregar();
    } catch (e) { setExcluir(null); setErro((e as Error).message); }
  }

  const programasAtivos = programas.filter((p) => !p.excluido_em);
  const programasExcluidos = programas.filter((p) => p.excluido_em);

  const ABERTAS = ['contando', 'com_chefe', 'com_sistema', 'aplicando', 'aplicada_parcial'];
  const minhaVez = minhas.filter((r) => r.daVez === eu);
  const acompanhando = minhas.filter((r) => r.daVez !== eu && ABERTAS.includes(r.etapa));
  const visiveis = rodadas.filter((r) => filtro === 'todas' ? true
    : filtro === 'abertas' ? ['contando', 'com_chefe', 'com_sistema', 'aplicando', 'aplicada_parcial'].includes(r.etapa)
      : r.etapa === filtro);

  return (
    <div>
      <InventarioAbas
        podeRotativo={pode('ajustes', 'inventario')}
        podeContagem={pode('ajustes', 'inventario-contagem')}
        acoes={gestor ? (
          <>
            {isAdmin && <button type="button" className="inv-faixa__btn" onClick={() => setVerConfig(true)}><Settings size="1em" /> Configurar</button>}
            <button type="button" className="inv-faixa__btn inv-faixa__btn--cheio" onClick={() => setJanela('nova')}><Plus size="1em" /> Novo inventário</button>
          </>
        ) : undefined}
      />
      <div className="inv-pagina">
        <ComoLer>
          <ol>
            <li><b>Inventário</b> é o modelo: o que contar (famílias e/ou produtos), quem conta e quem aprova. Pode ser de uma vez só ou repetir (toda semana, todo mês…).</li>
            <li>Cada vez que ele abre vira uma <b>rodada</b> (INV-0001…). Quem conta vê o saldo da Omie, digita o que achou, explica cada diferença e anexa prints, notas e fotos.</li>
            <li>Depois vai para o <b>chefe do setor</b>, que aprova, recusa ou devolve item por item; e então para o <b>responsável pelo sistema</b>, que confere e manda corrigir na Omie.</li>
            <li>A Omie recebe a <b>diferença contada</b> sobre o saldo do dia. Se algo foi vendido entre a contagem e a aprovação, a venda não se perde.</li>
            <li>O número na guia “Inventários” mostra quantas rodadas estão esperando por você.</li>
          </ol>
        </ComoLer>

        {msg && <div className="inv-aviso inv-aviso--ok" role="status">{msg}</div>}
        {erro && <div className="inv-aviso inv-aviso--erro" role="alert">{erro} <button type="button" className="nt-btn nt-btn--secundario nt-btn--sm" onClick={carregar}>Tentar de novo</button></div>}
        {migracao && <div className="inv-aviso inv-aviso--atencao">O banco dos inventários programados ainda não foi preparado: falta aplicar <b>sql/inventario-programado.sql</b> no Supabase.</div>}
        {carregando && <div className="nt-carregando">Carregando…</div>}

        {!carregando && !migracao && (
          <>
            <section className="inv-pagina" style={{ padding: 0 }}>
              <h2 className="inv-secao-titulo"><CalendarClock size="1em" /> Para você agora</h2>
              {minhaVez.length ? (
                <div className="inv-grade">{minhaVez.map((r) => <CartaoRodada key={r.id} r={r} pessoas={pessoasMinhas} eu={eu} />)}</div>
              ) : <div className="nt-vazio">Nenhum inventário esperando por você.</div>}
            </section>

            {acompanhando.length > 0 && (
              <section className="inv-pagina" style={{ padding: 0 }}>
                <h2 className="inv-secao-titulo">Acompanhando (com outra pessoa agora)</h2>
                <div className="inv-grade">{acompanhando.map((r) => <CartaoRodada key={r.id} r={r} pessoas={pessoasMinhas} eu={eu} />)}</div>
              </section>
            )}

            {gestor && (
              <>
                <section className="inv-pagina" style={{ padding: 0 }}>
                  <h2 className="inv-secao-titulo">Inventários</h2>
                  {!programasAtivos.length && <div className="nt-vazio">Nenhum inventário criado. Use “Novo inventário” para montar o primeiro (ex.: Máquinas do pátio, para o responsável do estoque contar).</div>}
                  <div className="inv-grade">
                    {programasAtivos.map((p) => {
                      const fams = p.escopo.familias || [];
                      const prods = p.escopo.produtos || [];
                      return (
                        <div key={p.id} className="inv-card" style={{ opacity: p.ativo ? 1 : 0.7 }}>
                          <div className="inv-linha" style={{ justifyContent: 'space-between' }}>
                            <span className="inv-card__nome">{p.nome}</span>
                            {!p.ativo && <span className="nt-badge nt-badge--neutro">Pausado</span>}
                          </div>
                          <span className="inv-muted">
                            {fams.length ? `${fams.length} família(s): ${fams.slice(0, 3).map((f) => f.nome).join(', ')}${fams.length > 3 ? '…' : ''}${p.escopo.valor_minimo ? ` (custo a partir de ${fmtBRL(p.escopo.valor_minimo)})` : ''}` : ''}
                            {fams.length && prods.length ? ' + ' : ''}
                            {prods.length ? `${prods.length} produto(s) avulso(s)` : ''}
                            {p.escopo.incluir_demos ? `${fams.length || prods.length ? ' + ' : ''}máquinas em demonstração` : ''}
                          </span>
                          <span className="inv-xs">{rotuloRecorrencia(p.recorrencia)}{p.proxima_em ? ` · próxima ${fmtData(p.proxima_em)}` : ''} · prazo {p.prazo_dias} dia(s)</span>
                          <div className="inv-linha">
                            <Pessoa nome={p.pessoas[p.responsavel_id]?.nome} foto={p.pessoas[p.responsavel_id]?.avatar_url} papel="Conta" />
                            <span className="inv-xs">→</span>
                            <Pessoa nome={p.pessoas[p.aprovador1_id]?.nome} foto={p.pessoas[p.aprovador1_id]?.avatar_url} papel="Chefe do setor" />
                            <span className="inv-xs">→</span>
                            <Pessoa nome={p.pessoas[p.aprovador2_id]?.nome} foto={p.pessoas[p.aprovador2_id]?.avatar_url} papel="Responsável pelo sistema" />
                          </div>
                          {p.ultima && (
                            <Link href={`/ajustes/inventario/programados/${p.ultima.id}`} className="inv-linha" style={{ color: 'var(--c-info)', fontSize: 'var(--fs-sm)' }}>
                              Última: {numeroRodada(p.ultima.numero)} · {ETAPA_INFO[p.ultima.etapa]?.rotulo}
                            </Link>
                          )}
                          <div className="inv-linha">
                            <button type="button" className="nt-btn nt-btn--secundario nt-btn--sm" onClick={() => acaoPrograma(p, 'abrir_agora')} title="Abre uma rodada agora (se não houver uma aberta)"><Play size="1em" /> Abrir contagem agora</button>
                            <button type="button" className="nt-btn nt-btn--fantasma nt-btn--sm" onClick={() => setJanela(p)}><Pencil size="1em" /> Editar</button>
                            <button type="button" className="nt-btn nt-btn--fantasma nt-btn--sm" onClick={() => acaoPrograma(p, p.ativo ? 'pausar' : 'retomar')}>
                              {p.ativo ? <><Pause size="1em" /> Pausar</> : <><Play size="1em" /> Retomar</>}
                            </button>
                            <button type="button" className="nt-btn nt-btn--fantasma nt-btn--sm" style={{ color: 'var(--c-danger)' }} onClick={() => setExcluir(p)}>
                              <Trash2 size="1em" /> Excluir
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {programasExcluidos.length > 0 && (
                    <div style={{ marginTop: 'var(--sp-3)' }}>
                      <button type="button" className="nt-btn nt-btn--fantasma nt-btn--sm" onClick={() => setVerExcluidos((v) => !v)} aria-expanded={verExcluidos}>
                        <Archive size="1em" /> {verExcluidos ? 'Esconder' : 'Ver'} excluídos ({programasExcluidos.length})
                      </button>
                      {verExcluidos && (
                        <div className="inv-grade" style={{ marginTop: 'var(--sp-2)' }}>
                          {programasExcluidos.map((p) => (
                            <div key={p.id} className="inv-card" style={{ opacity: 0.75 }}>
                              <div className="inv-linha" style={{ justifyContent: 'space-between' }}>
                                <span className="inv-card__nome">{p.nome}</span>
                                <span className="nt-badge nt-badge--neutro">Excluído</span>
                              </div>
                              <span className="inv-xs">Excluído em {fmtDataHora(p.excluido_em)}{p.excluido_por_nome ? ` por ${p.excluido_por_nome}` : ''}</span>
                              {p.excluido_motivo && <span className="inv-muted">Motivo: {p.excluido_motivo}</span>}
                              {p.ultima && (
                                <Link href={`/ajustes/inventario/programados/${p.ultima.id}`} className="inv-linha" style={{ color: 'var(--c-info)', fontSize: 'var(--fs-sm)' }}>
                                  Última contagem: {numeroRodada(p.ultima.numero)} · {ETAPA_INFO[p.ultima.etapa]?.rotulo}
                                </Link>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </section>

                <section className="inv-pagina" style={{ padding: 0 }}>
                  <div className="inv-linha" style={{ justifyContent: 'space-between' }}>
                    <h2 className="inv-secao-titulo">Rodadas</h2>
                    <div className="inv-filtros">
                      {([['abertas', 'Em andamento'], ['todas', 'Todas'], ['aplicada', 'Concluídas'], ['cancelada', 'Canceladas']] as const).map(([v, r]) => (
                        <button key={v} type="button" className={`inv-chip${filtro === v ? ' inv-chip--ativo' : ''}`} onClick={() => setFiltro(v)}>{r}</button>
                      ))}
                    </div>
                  </div>
                  {visiveis.length ? (
                    <div className="inv-grade">{visiveis.map((r) => <CartaoRodada key={r.id} r={r} pessoas={pessoas} eu={eu} />)}</div>
                  ) : <div className="nt-vazio">Nenhuma rodada neste filtro.</div>}
                </section>
              </>
            )}
          </>
        )}
      </div>

      {janela && (
        <NovoInventario
          usuarios={usuarios}
          sistemaPadrao={config.responsavel_sistema_id}
          prazoPadrao={config.prazo_padrao_dias}
          editando={janela === 'nova' ? null : janela}
          onFechar={() => setJanela(null)}
          onSalvo={(m) => { setJanela(null); setMsg(m); carregar(); }}
        />
      )}
      {excluir && <JanelaExcluir p={excluir} onFechar={() => setExcluir(null)} onConfirmar={(m) => confirmarExclusao(excluir, m)} />}
      {verConfig && (
        <ConfigJanela usuarios={usuarios} config={config} onFechar={() => setVerConfig(false)}
          onSalvo={(c) => { setConfig(c); setVerConfig(false); setMsg('Configuração salva.'); }} />
      )}
    </div>
  );
}

function ConfigJanela({ usuarios, config, onFechar, onSalvo }: {
  usuarios: UsuarioOpcao[]; config: { responsavel_sistema_id: string | null; prazo_padrao_dias: number };
  onFechar: () => void; onSalvo: (c: { responsavel_sistema_id: string | null; prazo_padrao_dias: number }) => void;
}) {
  const [resp, setResp] = useState(config.responsavel_sistema_id || '');
  const [prazo, setPrazo] = useState(String(config.prazo_padrao_dias));
  const [erro, setErro] = useState('');
  async function salvar() {
    try {
      const j = await apiMetodo<{ config: typeof config }>('/api/ajustes/inventario/config', 'PUT', { responsavel_sistema_id: resp || null, prazo_padrao_dias: Number(prazo) });
      onSalvo(j.config);
    } catch (e) { setErro((e as Error).message); }
  }
  return (
    <div className="inv-fundo" role="dialog" aria-modal="true" aria-label="Configurar inventários" onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="inv-janela" style={{ width: 'min(520px, 100%)' }}>
        <div className="inv-janela__topo"><h2>Configurar inventários</h2></div>
        <div className="inv-janela__corpo">
          <div className="nt-campo">
            <label htmlFor="cfg-resp">Responsável pelo sistema</label>
            <select id="cfg-resp" className="nt-input" value={resp} onChange={(e) => setResp(e.target.value)}>
              <option value="">Ninguém (escolher em cada inventário)</option>
              {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
            </select>
            <span className="nt-ajuda">Vem preenchido como 2º aprovador em todo inventário novo. É quem aprova por último e manda corrigir a Omie.</span>
          </div>
          <div className="nt-campo">
            <label htmlFor="cfg-prazo">Prazo padrão para contar (dias)</label>
            <input id="cfg-prazo" type="number" min={1} max={90} className="nt-input" value={prazo} onChange={(e) => setPrazo(e.target.value)} />
          </div>
          {erro && <div className="inv-aviso inv-aviso--erro">{erro}</div>}
        </div>
        <div className="inv-janela__rodape">
          <button type="button" className="nt-btn nt-btn--secundario" onClick={onFechar}>Cancelar</button>
          <button type="button" className="nt-btn nt-btn--primario" onClick={salvar}>Salvar</button>
        </div>
      </div>
    </div>
  );
}

function JanelaExcluir({ p, onFechar, onConfirmar }: { p: Programa; onFechar: () => void; onConfirmar: (motivo: string) => void }) {
  const [m, setM] = useState('');
  const [enviando, setEnviando] = useState(false);
  return (
    <div className="inv-fundo" role="dialog" aria-modal="true" aria-label="Excluir inventário" onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="inv-janela" style={{ width: 'min(500px, 100%)' }}>
        <div className="inv-janela__topo"><h2>Excluir “{p.nome}”?</h2></div>
        <div className="inv-janela__corpo">
          <div className="inv-aviso inv-aviso--atencao">
            Ele sai da lista e não abre mais contagens; a contagem que estiver aberta é cancelada e quem participa é avisado.
            <b> Nada é apagado:</b> contagens, fotos, decisões e correções já feitas na Omie ficam guardadas e aparecem em “Ver excluídos”.
          </div>
          <div className="nt-campo">
            <label htmlFor="inv-excluir-motivo">Motivo</label>
            <textarea id="inv-excluir-motivo" className="nt-input" rows={3} autoFocus value={m} onChange={(e) => setM(e.target.value)} placeholder="Ex.: criado errado, substituído por outro inventário…" />
          </div>
        </div>
        <div className="inv-janela__rodape">
          <button type="button" className="nt-btn nt-btn--secundario" onClick={onFechar}>Voltar</button>
          <button type="button" className="nt-btn nt-btn--perigo" disabled={m.trim().length < 3 || enviando} onClick={() => { setEnviando(true); onConfirmar(m.trim()); }}>
            <Trash2 size="1em" /> Excluir
          </button>
        </div>
      </div>
    </div>
  );
}
