'use client';
// =============================================================================
// /marketing/parceiros — empresas do Portal de Parceiros (08/12/2026, passo 0.6).
//
// SÓ ADMIN (a rota /api/parceiros/* também exige admin). Cadastra a empresa
// (CNPJ preenche pelo cadastro de clientes do Omie), convida pessoas (e-mail
// pelo SMTP do portal), suspende/reativa e desativa usuários.
// O app dos parceiros é outro projeto: Projetos/portal-parceiros.
// =============================================================================
import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { usePermissoes } from '@/hooks/usePermissoes';
import SemPermissao from '@/components/SemPermissao';
import MidiasNova from './MidiasNova';
import { fetchAuth } from '@/lib/auth/client';
import { ATENCAO, BOM, BORDA, FUNDO, MARCA, SUP2, T1, T2, Campo, EstiloNP, Quadradinho, bt, campoNP, cartaoNP, grade, ic } from '@/components/marketing/redes/np';

type Empresa = {
  id: string; cnpj: string; razao_social: string; nome_fantasia: string | null; nome: string;
  segmento: string | null; empresa_atendente: 'NOVA' | 'CASTRO'; omie_codigo_cliente: string | null;
  status: 'ativa' | 'suspensa' | 'encerrada'; modulos: string[]; limite_usuarios: number;
  usuarios_ativos: number; convites_pendentes: number;
};
type Usuario = {
  id: string; email: string; nome: string | null; papel: 'parceiro_admin' | 'parceiro_comprador';
  ativo: boolean; tem_senha: boolean; ultimo_acesso: string | null; convite_vence: string | null;
};
type ClienteOmie = { omie_codigo_cliente: string; conta: string; razao_social: string; nome_fantasia: string | null; cidade: string | null; estado: string | null };

const SEGMENTOS: [string, string][] = [['oficina', 'Oficina'], ['revenda', 'Revenda'], ['frotista', 'Frotista'], ['prefeitura', 'Prefeitura'], ['usina', 'Usina'], ['outro', 'Outro']];
const MODULOS: [string, string][] = [['pecas', 'Peças'], ['kits', 'Kits de revisão'], ['midias', 'Mídias'], ['catalogo', 'Catálogo 3D']];
const cnpjBonito = (c: string) => c.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
const dataBR = (s: string | null) => (s ? new Date(s).toLocaleDateString('pt-BR') : '');

async function api<T>(url: string, corpo?: unknown): Promise<T> {
  const r = await fetchAuth(url, corpo === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.ok === false) throw new Error(j.erro || `Erro ${r.status}`);
  return j as T;
}

const vazio = { cnpj: '', razao_social: '', nome_fantasia: '', segmento: 'oficina', empresa_atendente: 'NOVA', omie_codigo_cliente: '', limite_usuarios: 5, modulos: ['pecas', 'kits', 'midias', 'catalogo'] };

export default function PaginaParceiros() {
  const { userProfile } = useAuth();
  const { isAdmin, loading } = usePermissoes(userProfile?.id);
  const [empresas, setEmpresas] = useState<Empresa[] | null>(null);
  const [erro, setErro] = useState('');
  const [form, setForm] = useState<typeof vazio | null>(null);
  const [aberta, setAberta] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    // nada de setState antes do await (lint set-state-in-effect)
    try {
      const r = await api<{ empresas: Empresa[] }>('/api/parceiros/empresas');
      setEmpresas(r.empresas);
      setErro('');
    } catch (e) { setErro((e as Error).message); }
  }, []);

  // carregar ao abrir (o setState só acontece depois do await) — mesmo padrão de frota/page.tsx
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (isAdmin) void carregar(); }, [isAdmin, carregar]);

  if (loading) return null;
  if (!isAdmin) return <SemPermissao />;

  const ativas = empresas?.filter((e) => e.status === 'ativa').length ?? 0;
  const usuarios = empresas?.reduce((s, e) => s + e.usuarios_ativos, 0) ?? 0;
  const pendentes = empresas?.reduce((s, e) => s + e.convites_pendentes, 0) ?? 0;

  return (
    <div style={{ padding: 'clamp(14px, 2.5vw, 28px)', maxWidth: 1100, margin: '0 auto', color: T1 }}>
      <EstiloNP />
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
        <Quadradinho icone="fa-handshake" cor={MARCA} />
        <div style={{ flex: 1, minWidth: 220 }}>
          <h1 style={{ margin: 0, fontSize: 22 }}>Empresas parceiras</h1>
          <p style={{ margin: 0, color: T2 }}>Quem entra no Portal de Parceiros: peças sem preço, kits de revisão e mídias.</p>
        </div>
        <a href="/parceiros-equipe" target="_blank" rel="noopener" style={{ ...bt(T1), textDecoration: 'none' }}>{ic('fa-eye')} Ver como parceiro</a>
        <button style={bt(MARCA, true)} onClick={() => setForm({ ...vazio })}>{ic('fa-plus')} Nova empresa</button>
      </div>

      <div style={{ ...grade(170), marginBottom: 18 }}>
        <Numero valor={ativas} rotulo="empresas ativas" cor={BOM} />
        <Numero valor={usuarios} rotulo="pessoas com acesso" cor={T1} />
        <Numero valor={pendentes} rotulo="convites esperando a senha" cor={ATENCAO} />
      </div>

      {erro && <p role="alert" style={{ color: MARCA, fontWeight: 600 }}>{erro}</p>}
      {form && <FormEmpresa inicial={form} onFechar={() => setForm(null)} onSalvo={async () => { setForm(null); await carregar(); }} />}

      {empresas === null && !erro && <p style={{ color: T2 }}>Carregando…</p>}
      {empresas?.length === 0 && !form && (
        <div style={{ ...cartaoNP, textAlign: 'center', padding: 28 }}>
          <p style={{ margin: '0 0 12px' }}>Nenhuma empresa parceira ainda.</p>
          <button style={bt(MARCA, true)} onClick={() => setForm({ ...vazio })}>Cadastrar a primeira</button>
        </div>
      )}

      <div style={{ display: 'grid', gap: 12 }}>
        {empresas?.map((e) => (
          <CartaoEmpresa key={e.id} e={e} aberta={aberta === e.id} onAbrir={() => setAberta(aberta === e.id ? null : e.id)} onMudou={carregar}
            onEditar={() => setForm({ cnpj: e.cnpj, razao_social: e.razao_social, nome_fantasia: e.nome_fantasia ?? '', segmento: e.segmento ?? 'outro', empresa_atendente: e.empresa_atendente, omie_codigo_cliente: e.omie_codigo_cliente ?? '', limite_usuarios: e.limite_usuarios, modulos: e.modulos, id: e.id } as typeof vazio)} />
        ))}
      </div>

      <MidiasNova />
    </div>
  );
}

function Numero({ valor, rotulo, cor }: { valor: number; rotulo: string; cor: string }) {
  return (
    <div style={cartaoNP}>
      <div style={{ fontSize: 30, fontWeight: 600, color: cor, lineHeight: 1.1 }}>{valor}</div>
      <div style={{ color: T2 }}>{rotulo}</div>
    </div>
  );
}

function Selo({ texto, cor }: { texto: string; cor: string }) {
  return <span style={{ fontSize: 13, padding: '2px 10px', borderRadius: 999, background: `color-mix(in srgb, ${cor} 12%, transparent)`, color: cor, fontWeight: 600, whiteSpace: 'nowrap' }}>{texto}</span>;
}

function FormEmpresa({ inicial, onFechar, onSalvo }: { inicial: typeof vazio & { id?: string }; onFechar: () => void; onSalvo: () => void }) {
  const [f, setF] = useState(inicial);
  const [achados, setAchados] = useState<ClienteOmie[] | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const editando = !!inicial.id;
  const muda = (k: string, v: unknown) => setF((x) => ({ ...x, [k]: v }));

  async function procurarCnpj(cnpj: string) {
    if (cnpj.replace(/\D/g, '').length !== 14) return;
    try {
      const r = await api<{ clientes: ClienteOmie[] }>(`/api/parceiros/cnpj?cnpj=${encodeURIComponent(cnpj)}`);
      setAchados(r.clientes);
      const c = r.clientes[0];
      if (c && !f.razao_social) {
        setF((x) => ({ ...x, razao_social: c.razao_social, nome_fantasia: c.nome_fantasia ?? '', omie_codigo_cliente: c.omie_codigo_cliente, empresa_atendente: /castro/i.test(c.conta) ? 'CASTRO' : 'NOVA' }));
      }
    } catch { setAchados([]); }
  }

  async function salvar() {
    setSalvando(true); setErro('');
    try { await api('/api/parceiros/empresas', f); onSalvo(); }
    catch (e) { setErro((e as Error).message); }
    finally { setSalvando(false); }
  }

  const campo: CSSProperties = { ...campoNP, width: '100%' };
  return (
    <div style={{ ...cartaoNP, marginBottom: 16, borderColor: MARCA }}>
      <h2 style={{ margin: '0 0 12px', fontSize: 18 }}>{editando ? 'Editar empresa' : 'Nova empresa parceira'}</h2>
      <div style={grade(240)}>
        <Campo rotulo="CNPJ" ajuda={achados === null ? 'Ao sair do campo, procuramos no cadastro de clientes.' : achados.length ? `Achado no Omie (${achados[0].conta}${achados[0].cidade ? ` · ${achados[0].cidade}/${achados[0].estado}` : ''})` : 'Não achado no cadastro de clientes: preencha à mão.'}>
          <input style={campo} value={f.cnpj} inputMode="numeric" disabled={editando} onChange={(e) => muda('cnpj', e.target.value)} onBlur={(e) => procurarCnpj(e.target.value)} placeholder="00.000.000/0000-00" />
        </Campo>
        <Campo rotulo="Razão social"><input style={campo} value={f.razao_social} onChange={(e) => muda('razao_social', e.target.value)} /></Campo>
        <Campo rotulo="Nome fantasia"><input style={campo} value={f.nome_fantasia} onChange={(e) => muda('nome_fantasia', e.target.value)} /></Campo>
        <Campo rotulo="Código do cliente no Omie" ajuda="O atendente usa para fechar o pedido."><input style={campo} value={f.omie_codigo_cliente} onChange={(e) => muda('omie_codigo_cliente', e.target.value)} /></Campo>
        <Campo rotulo="Atendida por">
          <select style={campo} value={f.empresa_atendente} onChange={(e) => muda('empresa_atendente', e.target.value)}>
            <option value="NOVA">Nova Tratores</option><option value="CASTRO">Castro Peças</option>
          </select>
        </Campo>
        <Campo rotulo="Tipo">
          <select style={campo} value={f.segmento} onChange={(e) => muda('segmento', e.target.value)}>
            {SEGMENTOS.map(([v, r]) => <option key={v} value={v}>{r}</option>)}
          </select>
        </Campo>
        <Campo rotulo="Limite de pessoas"><input style={campo} type="number" min={1} max={100} value={f.limite_usuarios} onChange={(e) => muda('limite_usuarios', Number(e.target.value))} /></Campo>
      </div>
      <div style={{ margin: '12px 0' }}>
        <div style={{ fontWeight: 600, marginBottom: 6 }}>O que a empresa pode ver</div>
        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
          {MODULOS.map(([v, r]) => (
            <label key={v} style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
              <input type="checkbox" checked={f.modulos.includes(v)} onChange={(e) => muda('modulos', e.target.checked ? [...f.modulos, v] : f.modulos.filter((m) => m !== v))} /> {r}
            </label>
          ))}
        </div>
      </div>
      {erro && <p role="alert" style={{ color: MARCA, fontWeight: 600 }}>{erro}</p>}
      <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
        <button style={bt(T2)} onClick={onFechar}>Cancelar</button>
        <button style={bt(MARCA, true)} disabled={salvando} onClick={salvar}>{salvando ? 'Salvando…' : 'Salvar'}</button>
      </div>
    </div>
  );
}

function CartaoEmpresa({ e, aberta, onAbrir, onEditar, onMudou }: { e: Empresa; aberta: boolean; onAbrir: () => void; onEditar: () => void; onMudou: () => Promise<void> }) {
  const [usuarios, setUsuarios] = useState<Usuario[] | null>(null);
  const [conv, setConv] = useState({ email: '', nome: '', papel: 'parceiro_admin' });
  const [msg, setMsg] = useState<{ ok: boolean; texto: string; link?: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const carregarUsuarios = useCallback(async () => {
    try { setUsuarios((await api<{ usuarios: Usuario[] }>(`/api/parceiros/empresas/${e.id}`)).usuarios); }
    catch (x) { setMsg({ ok: false, texto: (x as Error).message }); }
  }, [e.id]);

  useEffect(() => { if (aberta) void carregarUsuarios(); }, [aberta, carregarUsuarios]);

  async function acao(fn: () => Promise<unknown>, texto?: string) {
    setOcupado(true); setMsg(null);
    try { await fn(); if (texto) setMsg({ ok: true, texto }); await carregarUsuarios(); await onMudou(); }
    catch (x) { setMsg({ ok: false, texto: (x as Error).message }); }
    finally { setOcupado(false); }
  }

  async function convidar(email: string, nome: string, papel: string) {
    setOcupado(true); setMsg(null);
    try {
      const r = await api<{ emailEnviado: boolean; link?: string; motivoEmail?: string }>('/api/parceiros/convites', { empresaId: e.id, email, nome, papel });
      setMsg(r.emailEnviado
        ? { ok: true, texto: `Convite enviado para ${email}. Avise a pessoa por WhatsApp (e para olhar o spam).` }
        : { ok: false, texto: `O e-mail não saiu (${r.motivoEmail}). Mande este link por WhatsApp — vale 7 dias, uso único:`, link: r.link });
      setConv({ email: '', nome: '', papel: 'parceiro_comprador' });
      await carregarUsuarios(); await onMudou();
    } catch (x) { setMsg({ ok: false, texto: (x as Error).message }); }
    finally { setOcupado(false); }
  }

  const corStatus = e.status === 'ativa' ? BOM : e.status === 'suspensa' ? ATENCAO : T2;
  return (
    <div style={{ ...cartaoNP, background: FUNDO }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', cursor: 'pointer' }} onClick={onAbrir}>
        <div style={{ flex: 1, minWidth: 200 }}>
          <div style={{ fontSize: 17, fontWeight: 600 }}>{e.nome}</div>
          <div style={{ color: T2, fontSize: 14 }}>{cnpjBonito(e.cnpj)} · {e.empresa_atendente === 'NOVA' ? 'Nova Tratores' : 'Castro Peças'}{e.omie_codigo_cliente ? ` · Omie ${e.omie_codigo_cliente}` : ' · sem código Omie'}</div>
        </div>
        <Selo texto={e.status} cor={corStatus} />
        <span style={{ color: T2, fontSize: 14 }}>{e.usuarios_ativos}/{e.limite_usuarios} pessoas</span>
        <span style={{ color: T2 }}>{ic(aberta ? 'fa-chevron-up' : 'fa-chevron-down')}</span>
      </div>

      {aberta && (
        <div style={{ marginTop: 14, borderTop: `1px solid ${BORDA}`, paddingTop: 14 }}>
          {msg && (
            <div role="status" style={{ padding: '10px 12px', borderRadius: 10, marginBottom: 12, background: msg.ok ? `color-mix(in srgb, ${BOM} 10%, transparent)` : `color-mix(in srgb, ${ATENCAO} 12%, transparent)` }}>
              {msg.texto}
              {msg.link && <div style={{ marginTop: 6, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <code style={{ fontSize: 12, wordBreak: 'break-all', background: SUP2, padding: '4px 8px', borderRadius: 8 }}>{msg.link}</code>
                <button style={bt(T1)} onClick={() => navigator.clipboard.writeText(msg.link!)}>{ic('fa-copy')} Copiar</button>
              </div>}
            </div>
          )}

          <div style={{ fontWeight: 600, marginBottom: 8 }}>Pessoas</div>
          {usuarios === null ? <p style={{ color: T2 }}>Carregando…</p> : usuarios.length === 0 ? <p style={{ color: T2 }}>Ninguém ainda. Convide o responsável da empresa abaixo.</p> : (
            <div style={{ display: 'grid', gap: 8, marginBottom: 14 }}>
              {usuarios.map((u) => (
                <div key={u.id} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', padding: '8px 10px', borderRadius: 10, background: SUP2, opacity: u.ativo ? 1 : 0.6 }}>
                  <div style={{ flex: 1, minWidth: 200 }}>
                    <div style={{ fontWeight: 600 }}>{u.nome || u.email}</div>
                    <div style={{ color: T2, fontSize: 13 }}>{u.email} · {u.papel === 'parceiro_admin' ? 'administra a empresa' : 'comprador'}{u.ultimo_acesso ? ` · último acesso ${dataBR(u.ultimo_acesso)}` : ''}</div>
                  </div>
                  {!u.ativo ? <Selo texto="desativado" cor={T2} /> : u.tem_senha ? <Selo texto="com acesso" cor={BOM} /> : <Selo texto={u.convite_vence ? `convite até ${dataBR(u.convite_vence)}` : 'convite vencido'} cor={ATENCAO} />}
                  {u.ativo && !u.tem_senha && <button style={bt(T1)} disabled={ocupado} onClick={() => convidar(u.email, u.nome ?? '', u.papel)}>Reenviar convite</button>}
                  <button style={bt(u.ativo ? MARCA : BOM)} disabled={ocupado}
                    onClick={() => (u.ativo ? confirm(`Desativar ${u.email}? O acesso cai na hora.`) : true) && acao(() => api(`/api/parceiros/usuarios/${u.id}`, { ativo: !u.ativo }), u.ativo ? 'Usuário desativado.' : 'Usuário reativado.')}>
                    {u.ativo ? 'Desativar' : 'Reativar'}
                  </button>
                </div>
              ))}
            </div>
          )}

          {e.status === 'ativa' && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: 14 }}>
              <input style={{ ...campoNP, flex: '2 1 220px' }} placeholder="e-mail da pessoa" type="email" value={conv.email} onChange={(x) => setConv({ ...conv, email: x.target.value })} />
              <input style={{ ...campoNP, flex: '1 1 160px' }} placeholder="nome (opcional)" value={conv.nome} onChange={(x) => setConv({ ...conv, nome: x.target.value })} />
              <select style={{ ...campoNP, flex: '1 1 160px' }} value={conv.papel} onChange={(x) => setConv({ ...conv, papel: x.target.value })}>
                <option value="parceiro_admin">Administra a empresa</option><option value="parceiro_comprador">Comprador</option>
              </select>
              <button style={bt(MARCA, true)} disabled={ocupado || !conv.email} onClick={() => convidar(conv.email, conv.nome, conv.papel)}>{ic('fa-paper-plane')} Convidar</button>
            </div>
          )}

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            <button style={bt(T1)} onClick={onEditar}>{ic('fa-pen')} Editar</button>
            {e.status === 'ativa'
              ? <button style={bt(ATENCAO)} disabled={ocupado} onClick={() => confirm(`Suspender ${e.nome}? Todos da empresa perdem o acesso na hora.`) && acao(() => api(`/api/parceiros/empresas/${e.id}`, { status: 'suspensa' }), 'Empresa suspensa.')}>Suspender</button>
              : <button style={bt(BOM)} disabled={ocupado} onClick={() => acao(() => api(`/api/parceiros/empresas/${e.id}`, { status: 'ativa' }), 'Empresa reativada.')}>Reativar</button>}
          </div>
        </div>
      )}
    </div>
  );
}
