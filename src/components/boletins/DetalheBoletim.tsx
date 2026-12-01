'use client';
// Janela do boletim: o que diz, o que fazer, o PDF e — se é campanha de campo — os tratores.
// Quem publica (José Ortiz) confere os campos lidos do PDF e publica daqui.
import { useEffect, useState } from 'react';
import { FileText, Paperclip, X, Check, Archive, Pencil, Upload, Sparkles } from 'lucide-react';
import { fetchAuth } from '@/lib/auth/client';
import VisualizadorDocumento, { type DocumentoVisualizavel } from '@/components/comum/VisualizadorDocumento';
import { AREAS, dataBR, modelosDoTexto, nomeTipo, SERIES, temListaDeTratores, TIPOS_BOLETIM } from '@/lib/boletins/regras';
import TratoresCampanha from './TratoresCampanha';
import { corTipo, textoModelos, type Boletim } from './tipos';

type Props = {
  boletim: Boletim;
  fabricas: string[];
  podePublicar: boolean;
  podeCampanhas: boolean;
  abrirEdicao?: boolean;
  onFechar: () => void;
  onMudou: (b: Boletim | null) => void;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Form = Record<string, any>;

function paraForm(b: Boletim): Form {
  return {
    fabrica: b.fabrica, serie: b.serie, numero: b.numero || '', data_emissao: b.data_emissao || '', referencia: b.referencia,
    areas: b.areas, modelos_texto: b.modelos_texto || '', modelos: b.modelos.join(', '), tipo: b.tipo, exige_acao: b.exige_acao,
    acao: b.acao || '', resumo: b.resumo || '', validade_ate: b.validade_ate || '', chassi_corte: b.chassi_corte || '',
    chassi_afetados: b.chassi_afetados, chassi_inclusivo: b.chassi_inclusivo, pecas: b.pecas.join(', '),
  };
}

function corpoDoForm(f: Form) {
  const lista = (s: string) => String(s || '').split(/[,;\n]/).map((x) => x.trim()).filter(Boolean);
  const modelos = lista(f.modelos).map((m) => (/^todos$/i.test(m) ? '*' : m.toUpperCase()));
  return { ...f, modelos, pecas: lista(f.pecas).map((p) => p.toUpperCase()) };
}

export default function DetalheBoletim({ boletim, fabricas, podePublicar, podeCampanhas, abrirEdicao, onFechar, onMudou }: Props) {
  const [b, setB] = useState(boletim);
  const [editando, setEditando] = useState(!!abrirEdicao && podePublicar);
  const [form, setForm] = useState<Form>(() => paraForm(boletim));
  const [doc, setDoc] = useState<DocumentoVisualizavel | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const [resumindo, setResumindo] = useState(false);

  async function gerarResumo() {
    setResumindo(true); setErro('');
    try {
      const r = await fetchAuth(`/api/boletins/${b.id}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: 'resumir' }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Não foi possível gerar o resumo.');
      setForm((f) => ({ ...f, resumo: j.resumo, acao: j.acao }));
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setResumindo(false);
    }
  }

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !doc) onFechar(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [doc, onFechar]);

  const set = (k: string, v: unknown) => setForm((f) => ({ ...f, [k]: v }));

  async function salvar(status?: 'publicado' | 'arquivado' | 'rascunho') {
    if (status === 'arquivado' && !window.confirm('Arquivar este boletim? Ele sai da lista (dá para recuperar pelo banco).')) return;
    setSalvando(true); setErro('');
    try {
      const corpo = editando ? corpoDoForm(form) : {};
      const r = await fetchAuth(`/api/boletins/${b.id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...corpo, ...(status ? { status } : {}) }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Não foi possível salvar.');
      if (status === 'arquivado') { onMudou(null); onFechar(); return; }
      setB(j.boletim); setForm(paraForm(j.boletim)); setEditando(false); onMudou(j.boletim);
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setSalvando(false);
    }
  }

  async function anexar(arq: File | undefined) {
    if (!arq) return;
    setSalvando(true); setErro('');
    try {
      const fd = new FormData(); fd.append('arquivo', arq);
      const r = await fetchAuth(`/api/boletins/${b.id}/arquivo`, { method: 'POST', body: fd });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Não foi possível anexar.');
      const novo = { ...b, anexos: j.anexos }; setB(novo); onMudou(novo);
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setSalvando(false);
    }
  }

  const titulo = `${b.fabrica} ${b.numero || ''}`.trim();
  const ehPdf = (nome: string) => /\.pdf$/i.test(nome);

  return (
    <div className="bol-fundo" onMouseDown={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="bol-modal" role="dialog" aria-modal="true" aria-label={titulo}>
        <div className="bol-modal-cab">
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="bol-badges" style={{ marginBottom: 'var(--sp-1)' }}>
              <span className={`bol-badge bol-badge-${corTipo(b.tipo)}`}>{nomeTipo(b.tipo)}</span>
              {b.exige_acao && <span className="bol-badge bol-badge-danger">Exige ação</span>}
              {b.status === 'rascunho' && <span className="bol-badge bol-badge-warning">Rascunho — falta conferir</span>}
            </div>
            <h2>{titulo}</h2>
            <div className="bol-muted" style={{ fontSize: 'var(--fs-sm)' }}>{b.referencia}</div>
          </div>
          <button className="bol-btn bol-btn-fantasma" onClick={onFechar} aria-label="Fechar"><X size="1.25em" /></button>
        </div>

        <div className="bol-modal-corpo">
          {erro && <div className="bol-erro" role="alert">{erro}</div>}

          {editando ? (
            <div className="bol-secao">
              <h3>Conferir os dados lidos do PDF</h3>
              <div className="bol-form">
                <label>Fábrica
                  <select className="bol-campo" value={form.fabrica} onChange={(e) => set('fabrica', e.target.value)}>
                    {[...new Set([form.fabrica, ...fabricas])].map((f) => <option key={f}>{f}</option>)}
                  </select>
                </label>
                <label>Série
                  <select className="bol-campo" value={form.serie} onChange={(e) => set('serie', e.target.value)}>
                    {SERIES.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
                  </select>
                </label>
                <label>Número <span className="bol-dica">ex.: BPV 009/22</span>
                  <input className="bol-campo" value={form.numero} onChange={(e) => set('numero', e.target.value)} />
                </label>
                <label>Data do boletim
                  <input className="bol-campo" type="date" value={form.data_emissao} onChange={(e) => set('data_emissao', e.target.value)} />
                </label>
                <label className="bol-largo">Referência (assunto)
                  <input className="bol-campo" value={form.referencia} onChange={(e) => set('referencia', e.target.value)} />
                </label>
                <label>Tipo
                  <select className="bol-campo" value={form.tipo} onChange={(e) => set('tipo', e.target.value)}>
                    {TIPOS_BOLETIM.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
                  </select>
                  <span className="bol-dica">{TIPOS_BOLETIM.find((t) => t.id === form.tipo)?.frase}</span>
                </label>
                <label className="bol-check" style={{ flexDirection: 'row' }}>
                  <input type="checkbox" checked={!!form.exige_acao} onChange={(e) => set('exige_acao', e.target.checked)} />
                  Exige ação da Nova (campanha, serviço obrigatório)
                </label>
                <label className="bol-largo">Modelos <span className="bol-dica">separados por vírgula; &quot;Todos&quot; = todos os tratores. No boletim: {form.modelos_texto || '—'}</span>
                  <div style={{ display: 'flex', gap: 'var(--sp-2)' }}>
                    <input className="bol-campo" style={{ flex: 1 }} value={form.modelos} onChange={(e) => set('modelos', e.target.value)} />
                    <button type="button" className="bol-btn" onClick={() => set('modelos', modelosDoTexto(form.modelos_texto).map((m) => (m === '*' ? 'Todos' : m)).join(', '))}>Ler de novo</button>
                  </div>
                </label>
                <fieldset className="bol-largo" style={{ border: '1px solid var(--c-border)', borderRadius: 'var(--radius-md)', padding: 'var(--sp-3)' }}>
                  <legend className="bol-dica" style={{ fontSize: 'var(--fs-sm)' }}>Áreas afetadas</legend>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--sp-3)' }}>
                    {AREAS.map((a) => (
                      <label key={a} className="bol-check bol-check-normal" style={{ flexDirection: 'row' }}>
                        <input type="checkbox" checked={form.areas.includes(a)} onChange={(e) => set('areas', e.target.checked ? [...form.areas, a] : form.areas.filter((x: string) => x !== a))} />{a}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <label>Chassi de corte <span className="bol-dica">a partir de onde a fábrica mudou</span>
                  <input className="bol-campo" style={{ fontFamily: 'var(--font-mono)' }} value={form.chassi_corte} onChange={(e) => set('chassi_corte', e.target.value)} />
                </label>
                <label>Quais tratores entram
                  <select className="bol-campo" value={form.chassi_afetados} onChange={(e) => set('chassi_afetados', e.target.value)}>
                    <option value="antes">Os de ANTES do corte</option>
                    <option value="depois">Os de DEPOIS do corte</option>
                  </select>
                </label>
                <label className="bol-check" style={{ flexDirection: 'row' }}>
                  <input type="checkbox" checked={!!form.chassi_inclusivo} onChange={(e) => set('chassi_inclusivo', e.target.checked)} />
                  O chassi do corte também entra
                </label>
                {b.chassi_trecho && <div className="bol-largo bol-dica">No boletim: “…{b.chassi_trecho}…”</div>}
                <label>Validade (campanha comercial)
                  <input className="bol-campo" type="date" value={form.validade_ate} onChange={(e) => set('validade_ate', e.target.value)} />
                </label>
                <label className="bol-largo">Peças citadas <span className="bol-dica">códigos separados por vírgula</span>
                  <input className="bol-campo" style={{ fontFamily: 'var(--font-mono)' }} value={form.pecas} onChange={(e) => set('pecas', e.target.value)} />
                </label>
                <div className="bol-largo" style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
                  <button type="button" className="bol-btn" disabled={resumindo} onClick={() => void gerarResumo()}>
                    <Sparkles size="1em" aria-hidden /> {resumindo ? 'Lendo o boletim…' : 'Gerar resumo com IA'}
                  </button>
                  <span className="bol-dica">preenche o resumo e o que fazer; confira antes de salvar</span>
                </div>
                <label className="bol-largo">Resumo
                  <textarea className="bol-campo" value={form.resumo} onChange={(e) => set('resumo', e.target.value)} />
                </label>
                <label className="bol-largo">O que a Nova precisa fazer <span className="bol-dica">vazio = só informativo</span>
                  <textarea className="bol-campo" value={form.acao} onChange={(e) => set('acao', e.target.value)} />
                </label>
              </div>
            </div>
          ) : (
            <>
              {b.acao && <div className="bol-secao"><h3>O que fazer</h3><div className="bol-acao">{b.acao}</div></div>}
              {b.resumo && <div className="bol-secao"><h3>Resumo</h3><p className="bol-texto">{b.resumo}</p></div>}
              <div className="bol-secao bol-dados">
                <div className="bol-dado"><span>Data</span><b>{dataBR(b.data_emissao) || '—'}</b></div>
                <div className="bol-dado"><span>Modelos</span><b>{textoModelos(b.modelos)}</b></div>
                <div className="bol-dado"><span>Áreas</span><b>{b.areas.join(', ') || '—'}</b></div>
                {b.validade_ate && <div className="bol-dado"><span>Válido até</span><b>{dataBR(b.validade_ate)}</b></div>}
                {b.chassi_corte && <div className="bol-dado"><span>Chassi de corte</span><b className="bol-mono">{b.chassi_corte}</b> <span>{b.chassi_afetados === 'antes' ? 'entram os de antes' : 'entram os de depois'}{b.chassi_inclusivo ? ' (inclusive)' : ''}</span></div>}
                {b.pecas.length > 0 && <div className="bol-dado" style={{ gridColumn: '1 / -1' }}><span>Peças citadas</span><b className="bol-mono" style={{ whiteSpace: 'normal' }}>{b.pecas.join(' · ')}</b></div>}
                {b.publicado_em && <div className="bol-dado"><span>Publicado</span><b>{dataBR(b.publicado_em)} por {b.publicado_por_nome}</b></div>}
              </div>
            </>
          )}

          <div className="bol-secao">
            <h3>Arquivos</h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--sp-2)' }}>
              <button className="bol-btn" onClick={() => setDoc({ titulo, url: `/api/boletins/${b.id}/arquivo`, nome: titulo })}>
                <FileText size="1em" aria-hidden /> Abrir o boletim (PDF)
              </button>
              {b.anexos.map((a, i) => (
                ehPdf(a.nome)
                  ? <button key={a.path} className="bol-btn" onClick={() => setDoc({ titulo: a.nome, url: `/api/boletins/${b.id}/arquivo?anexo=${i}`, nome: a.nome })}><Paperclip size="1em" aria-hidden /> {a.nome}</button>
                  : <button key={a.path} className="bol-btn" onClick={() => void baixarAnexo(b.id, i, a.nome)}><Paperclip size="1em" aria-hidden /> {a.nome}</button>
              ))}
              {podePublicar && (
                <label className="bol-btn bol-btn-fantasma" style={{ cursor: 'pointer' }}>
                  <Upload size="1em" aria-hidden /> Juntar anexo
                  <input type="file" hidden onChange={(e) => void anexar(e.target.files?.[0])} />
                </label>
              )}
            </div>
          </div>

          {!editando && temListaDeTratores(b) && (
            <div className="bol-secao">
              <h3>Tratores da campanha</h3>
              <p className="bol-muted" style={{ marginTop: 0 }}>Tratores do Controle de Revisões com o modelo do boletim{b.chassi_corte ? ' e o chassi na faixa do corte' : ''}. Só lista: o cliente não é avisado.</p>
              <TratoresCampanha boletimId={b.id} podeMarcar={podeCampanhas && b.status === 'publicado'} numero={titulo} />
            </div>
          )}
        </div>

        {podePublicar && (
          <div className="bol-modal-rodape">
            {editando ? (
              <>
                <button className="bol-btn bol-btn-fantasma" disabled={salvando} onClick={() => { setForm(paraForm(b)); setEditando(false); }}>Cancelar</button>
                <button className={`bol-btn ${b.status === 'publicado' ? 'bol-btn-primario' : ''}`} disabled={salvando} onClick={() => void salvar()}>Salvar</button>
                {b.status !== 'publicado' && <button className="bol-btn bol-btn-primario" disabled={salvando} onClick={() => void salvar('publicado')}><Check size="1em" aria-hidden /> Salvar e publicar</button>}
              </>
            ) : (
              <>
                <button className="bol-btn bol-btn-perigo" disabled={salvando} onClick={() => void salvar('arquivado')}><Archive size="1em" aria-hidden /> Arquivar</button>
                <button className="bol-btn" disabled={salvando} onClick={() => setEditando(true)}><Pencil size="1em" aria-hidden /> Editar</button>
                {b.status !== 'publicado' && <button className="bol-btn bol-btn-primario" disabled={salvando} onClick={() => setEditando(true)}>Conferir e publicar</button>}
              </>
            )}
          </div>
        )}
      </div>
      {doc && <VisualizadorDocumento key={doc.url} doc={doc} onClose={() => setDoc(null)} />}
    </div>
  );
}

async function baixarAnexo(id: string, i: number, nome: string) {
  const r = await fetchAuth(`/api/boletins/${id}/arquivo?anexo=${i}`);
  if (!r.ok) return;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(await r.blob());
  a.download = nome;
  a.click();
  URL.revokeObjectURL(a.href);
}
