// Faturar a OS (NFS-e) pelo portal — SERVIDOR (banco + Omie).
// Molde: faturamento do PPV (src/lib/ppv/omie.ts). Plano: docs/pos-faturar-os-plano.md
//
// Pontos que não podem ser "simplificados":
//  - Conta FIXA Nova Tratores (a OS só existe nela).
//  - A OS é achada por nCodOS / código de integração e CONFERIDA (cNumOS) antes
//    de qualquer escrita — o envio antigo reaproveitava "<Id_Ordem>-<timestamp>"
//    sem guardar, e consultar pelo Id_Ordem achava a OS antiga.
//  - Trava no banco (UPDATE condicional em faturando_desde) antes do Omie.
//  - Escritas no Omie SEM reenvio automático; sem resposta = "desconhecido" e a
//    reconciliação confere no Omie antes de qualquer nova tentativa.
//  - Sem as colunas da migration sql/pos-faturamento.sql → 503 (nunca fatura sem trava).
import { supabase } from './supabase';
import { avisarTI } from '@/lib/faturamento/alerta-ti';
import { TBL_OS, TBL_PEDIDOS, TBL_LOGS_PPO } from './constants';
import { contaOmie } from '@/lib/omie/contas';
import { omie as omiePorta, OmieBloqueioError, comRobosPausados, medirOmie, textoMedida } from '@/lib/omie/porta';
import { aplicarMudancaFase } from './fase';
import { logAndNotify } from '@/lib/server/audit-notify';
import { filtrarDestinatarios } from '@/lib/notif/prefs';
import { resolverNfseDaOS } from '@/lib/clientes/nfse-omie';
import { hojeSaoPaulo, parcelasDoPagamento } from '@/lib/pagamento/parcelas';
import { avaliarTravas, bloqueioTravas, type Trava } from './travas-faturar';
import { localizacoesDoDocumento } from './localizacao-cliente-server';
import { normalizarPagamento, OPCOES_PAGAMENTO } from './cobranca';
import { alertaCepGeral } from '@/lib/clientes/novo-cliente';
import { conferirCep, detalheCep } from '@/lib/clientes/viacep';
import { CONTA_INTERNO, EMAIL_INTERNO } from './omie-espelho';
import {
  bloqueioFaturar, conferirIdentidade, estadoNoOmie, faturamentoFantasma, situacaoNfse, statusPendente, travaAtiva,
  chaveNum, motivoPPVFora, valorMudou, valorLiquido, TRAVA_MINUTOS,
  type OSParaFaturar, type PPVDaOS, type RpsNfse, type StatusFaturamento,
} from './faturamento-regras';
import { executarFaturamento, leitorDaOS, ErroOmie, type OSNoOmie } from './faturamento-fluxo';
import type { Autenticado } from '@/lib/auth/server';
import { permite } from '@/lib/permissoes/explicitas';
import {
  validarCampos, diferencasDoModelo, valoresAtuais, montarItemAlteracao,
  type CamposFiscais, type ItemServicoOmie,
} from './modelo-fiscal';
import {
  listarModelos, listarVinculos, lerModelo, modeloDoCliente, vincularCliente, ModelosFiscaisFaltando,
} from './modelos-fiscais-db';

const EMPRESA = 'Nova Tratores';
const conta = () => contaOmie(EMPRESA);

export class MigracaoFaltando extends Error {
  constructor() { super('Falta aplicar a migration sql/pos-faturamento.sql no banco — o faturamento pelo portal fica desligado até lá.'); this.name = 'MigracaoFaltando'; }
}

// ---------------------------------------------------------------- interruptor
// POS_FATURAR=on (todos com a permissão) | dev (só Dev) | off/ausente (desligado)
export function faturamentoHabilitado(auth: Pick<Autenticado, 'isDev'>): boolean {
  const modo = String(process.env.POS_FATURAR || 'off').toLowerCase();
  if (modo === 'on') return true;
  if (modo === 'dev') return auth.isDev;
  return false;
}
export function podeFaturarOS(auth: Autenticado): boolean {
  return permite(auth.modulos, auth.isAdmin, 'pos', 'faturar', auth.isDev);
}
/** Cancelar NFS-e/NF-e pelo portal (só Dev ou quem um Dev marcou). */
export function podeCancelarFaturamento(auth: Autenticado): boolean {
  return permite(auth.modulos, auth.isAdmin, 'pos', 'cancelar_faturamento', auth.isDev);
}
/** Substituir a OS/pedido do Omie (cancela o antigo): só Dev ou quem um Dev marcou. */
export function podeSubstituirOmie(auth: Autenticado): boolean {
  return permite(auth.modulos, auth.isAdmin, 'pos', 'substituir_omie', auth.isDev);
}
export function podeFaturarPPV(auth: Autenticado): boolean {
  return permite(auth.modulos, auth.isAdmin, 'ppv', 'faturar');
}
/** Criar/editar modelos fiscais e o vínculo com clientes (ação explícita). */
export function podeGerenciarModelos(auth: Autenticado): boolean {
  // Dev sempre (José, 16/11/2026)
  return !!auth.isDev || permite(auth.modulos, auth.isAdmin, 'pos', 'modelos_fiscais', auth.isDev);
}

// ---------------------------------------------------------------- Omie
type Param = Record<string, unknown>;

/**
 * Chamada ao Omie, pela PORTA ÚNICA (src/lib/omie/porta.ts). `escrita`: SEM reenvio;
 * recusa explícita → ErroOmie; timeout/rede/resposta estranha/"consumo redundante"
 * → Error comum (= "pode ter feito"). Leitura: até 2 reenvios em "consumo
 * redundante"/429, esperando o que a Omie pedir (máx. 20 s).
 */
async function omie<T>(endpoint: string, call: string, param: Param, opts: { escrita?: boolean; timeoutMs?: number; rapido?: boolean } = {}): Promise<T> {
  const acc = conta();
  if (!acc.key || !acc.secret) throw new ErroOmie('Credenciais do Omie (conta Nova) não configuradas.');
  let data: Record<string, unknown>;
  try {
    data = await omiePorta<Record<string, unknown>>(
      { appKey: acc.key, appSecret: acc.secret, rotulo: EMPRESA }, endpoint, call, param,
      {
        gravacao: !!opts.escrita,
        // leitura repetida ("consumo redundante") espera o que a Omie pede; a rápida (travas) não espera
        tentativas: opts.escrita || opts.rapido ? 0 : 4,
        maxEsperaMs: opts.rapido ? 0 : 65_000,
        timeoutMs: opts.timeoutMs ?? (opts.escrita ? 60_000 : opts.rapido ? 8_000 : 30_000),
        lancarFault: false,
      },
    );
  } catch (e) {
    // Bloqueio/chave recusada: a porta nem chamou ou a Omie recusou → recusa limpa.
    if (e instanceof OmieBloqueioError) throw new ErroOmie(`Omie bloqueou a chamada — aguarde alguns minutos. (${e.message})`);
    // HTTP 429 numa escrita sem reenvio: recusado antes de processar → recusa limpa.
    if ((e as { recusa429?: boolean })?.recusa429) throw new ErroOmie('Omie bloqueou a chamada (HTTP 429) — aguarde alguns minutos.');
    throw e; // OmieIncertoError e falhas de rede/timeout = "pode ter feito"
  }
  const fault = typeof data.faultstring === 'string' ? String(data.faultstring) : '';
  if (fault) {
    // "consumo redundante" numa ESCRITA quer dizer que uma chamada igual acabou
    // de chegar — pode ter sido processada: não é recusa limpa. (A porta já trata
    // assim; a checagem fica por segurança.)
    if (opts.escrita && /redundant|aguarde\s+\d+\s+segundo/i.test(fault)) throw new Error(`Omie: ${fault}`);
    throw new ErroOmie(fault);
  }
  return data as T;
}

// ---------------------------------------------------------------- banco
const COLS = 'Id_Ordem, Os_Cliente, Cnpj_Cliente, Status, Ordem_Omie, Servico_Interno, Tipo_Servico, ID_PPV, Valor_Total, '
  + 'forma_pagamento, omie_ncodos, omie_ccodint, faturando_desde, faturamento_status, faturamento_erro, faturamento_pecas, '
  + 'faturado_omie_em, faturado_por, nfse_numero, nfse_link, Previsao_Faturamento, Projeto, Servico_Oficina';

export interface PecaFaturada {
  id: string; pedidoOmie?: string; ok: boolean; erro?: string | null; nf?: string | null;
  /** sendo faturado agora, depois da resposta da OS (30/11/2026) — `desde` = quando começou */
  emAndamento?: boolean; desde?: string;
}

interface LinhaOS {
  Id_Ordem: string; Os_Cliente: string | null; Cnpj_Cliente: string | null; Status: string | null; Ordem_Omie: string | null;
  Servico_Interno: boolean | null; Tipo_Servico: string | null; ID_PPV: string | null; Valor_Total: number | string | null;
  forma_pagamento: string | null; omie_ncodos: number | null; omie_ccodint: string | null; faturando_desde: string | null;
  faturamento_status: StatusFaturamento | null; faturamento_erro: string | null; faturamento_pecas: PecaFaturada[] | null;
  faturado_omie_em: string | null; faturado_por: string | null; nfse_numero: string | null; nfse_link: string | null;
  Previsao_Faturamento: string | null; Projeto: string | null; Servico_Oficina?: boolean | null;
}

function ehColunaFaltando(err: { code?: string; message?: string } | null): boolean {
  return !!err && (err.code === '42703' || err.code === 'PGRST204' || /column .* does not exist|Could not find the .* column/i.test(err.message || ''));
}

async function lerOS(id: string): Promise<LinhaOS | null> {
  const { data, error } = await supabase.from(TBL_OS).select(COLS).eq('Id_Ordem', id).limit(1);
  if (ehColunaFaltando(error)) throw new MigracaoFaltando();
  if (error) throw new Error(error.message);
  return (data?.[0] as unknown as LinhaOS) || null;
}

/** Travas antes de faturar (previsão = hoje, projeto, localização do cliente confirmada) — lib/pos/travas-faturar.ts
 *  `clienteFresco`: relê o cadastro do cliente (a tela acabou de corrigir o CEP). */
export async function travasDaOS(id: string, opts: { clienteFresco?: boolean } = {}): Promise<{ travas: Trava[]; semTabelaLocalizacao: boolean } | null> {
  const os = await lerOS(id);
  return os ? travasDe(os, opts) : null;
}

async function travasDe(os: LinhaOS, opts: { clienteFresco?: boolean } = {}): Promise<{ travas: Trava[]; semTabelaLocalizacao: boolean }> {
  // OS-0871 (13/11/2026): a conferência do CEP esperava a Omie ("consumo redundante") e o clique em
  // Faturar ficava ~25 s sem resposta. Agora em paralelo, leitura rápida e teto de 12 s (passou = não trava).
  const tetoCep = new Promise<{ ok: boolean; detalhe: string }>((r) => setTimeout(() => r({ ok: true, detalhe: 'a Omie demorou para responder — confira o CEP do cliente antes de faturar' }), 12_000));
  const [{ lista, semTabela }, cep] = await Promise.all([
    localizacoesDoDocumento(String(os.Cnpj_Cliente || '')),
    os.Servico_Interno ? Promise.resolve(null) : Promise.race([cepParaTravas(os, opts.clienteFresco), tetoCep]),
  ]);
  const travas = avaliarTravas({
    hoje: hojeSaoPaulo(), previsaoFaturamento: os.Previsao_Faturamento, projeto: os.Projeto,
    documentoCliente: os.Cnpj_Cliente, localizacaoConfirmada: lista.length > 0 || semTabela, localizacoes: lista.map((l) => l.nome),
    servicoOficina: !!os.Servico_Oficina,
    // NFS-e: o CEP do cadastro do cliente no Omie vai como endereço do tomador (OS interna sai com recibo)
    cep,
  });
  if (semTabela) { const t = travas.find((x) => x.chave === 'localizacao'); if (t) t.detalhe = 'falta rodar o SQL sql/clientes-localizacoes.sql — por enquanto não trava'; }
  return { travas, semTabelaLocalizacao: semTabela };
}

/**
 * CEP do cliente DESTA OS no Omie (o que vai na NFS-e), conferido nos Correios.
 * Não deu para ler o cadastro ou os Correios fora do ar = não trava (avisa no texto).
 */
async function cepParaTravas(os: LinhaOS, clienteFresco = false): Promise<{ ok: boolean; detalhe: string; nCodCli?: number } | null> {
  if (!os.Ordem_Omie) return null; // ainda não foi ao Omie: a trava de envio cuida
  let nCodCli = 0;
  let cli: ClienteOmie = {};
  try {
    // só leitura de conferência: vale a dos últimos 60 s (abrir a OS / prévia já leram)
    const r = await resolverOSNoOmie(os, { rapido: true, cache: true });
    nCodCli = Number((r.dados.Cabecalho as { nCodCli?: number } | undefined)?.nCodCli || 0);
    if (nCodCli) cli = await lerCliente(nCodCli, { rapido: true, fresco: clienteFresco });
  } catch {
    return { ok: true, detalhe: 'não deu para ler o cadastro do cliente no Omie agora — confira o CEP antes de faturar' };
  }
  if (!nCodCli) return null;
  const v = await conferirCep(cli.cep, cli.cidade, cli.estado);
  return { ok: v.valido !== false, detalhe: detalheCep(v, cli.cidade), nCodCli };
}

async function gravarOS(id: string, campos: Record<string, unknown>) {
  const { error } = await supabase.from(TBL_OS).update(campos).eq('Id_Ordem', id);
  if (ehColunaFaltando(error)) throw new MigracaoFaltando();
  if (error) throw new Error(error.message);
  // faturou (ou desfez): o Centro do Pós-Vendas atualiza na hora e avisa as telas abertas (José, 21/10/2026)
  if ('faturado_omie_em' in campos) import('@/lib/mecanicos/ao-vivo-server').then((m) => m.atualizarPosVendasDepois(`OS ${id} ${campos.faturado_omie_em ? 'faturada' : 'desfaturada'}`)).catch(() => {});
}

async function logOS(id: string, acao: string, userName: string, status: string) {
  const agora = new Date();
  await supabase.from(TBL_LOGS_PPO).insert({
    Id_ppo: id,
    Data_Acao: new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' }).format(agora),
    Hora_Acao: agora.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo' }),
    UsuEmail: userName || 'Sistema', acao: acao.slice(0, 900),
    Status_Anterior: status, Status_Atual: status, Dias_Na_Fase: 0, Total_Dias_Aberto: 0,
  });
}

/** Mesma regra do envio (criarOSNoOmie): Tipo_Servico 'Garantia' OU garantia vinculada; e se já tem montadora. */
type InfoGarantia = { eh: boolean; semMontadora: boolean };
async function ehGarantia(os: LinhaOS): Promise<InfoGarantia> {
  const { data } = await supabase.from('garantias').select('montadora_id')
    .eq('id_ordem', os.Id_Ordem).order('created_at', { ascending: false }).limit(1);
  const linha = (data?.[0] as { montadora_id?: string | null } | undefined) || null;
  const eh = String(os.Tipo_Servico || '').toLowerCase().trim() === 'garantia' || !!linha;
  return { eh, semMontadora: eh && !linha?.montadora_id };
}

function paraRegras(os: LinhaOS, garantia: InfoGarantia): OSParaFaturar {
  return {
    idOrdem: os.Id_Ordem, ordemOmie: String(os.Ordem_Omie || ''), status: String(os.Status || ''),
    servicoInterno: !!os.Servico_Interno, ehGarantia: garantia.eh, garantiaSemMontadora: garantia.semMontadora, faturadoEm: os.faturado_omie_em,
    faturamentoStatus: os.faturamento_status, faturandoDesde: os.faturando_desde,
  };
}

// ---------------------------------------------------------------- OS no Omie
interface OSConsultada extends OSNoOmie {
  ServicosPrestados?: Array<ItemServicoOmie & { nQtde?: number; nValUnit?: number }>;
}

// ---------------------------------------------------------------- leituras recentes (30/11/2026)
// Um faturamento perguntava ao Omie a MESMA coisa várias vezes em segundos: ConsultarOS 5× (abrir a OS,
// travas, prévia, travas de novo, achar a OS) e ConsultarCliente 3×. A Omie recusa a pergunta repetida
// ("consumo redundante — aguarde N s") e a porta ficava parada até 65 s em cada uma.
//  - as telas de CONFERÊNCIA (travas, prévia) reaproveitam a leitura dos últimos 60 s;
//  - o faturamento em si lê de novo (é a base do valor antes de emitir), mas pela chave que NÃO foi
//    usada há pouco (nCodOS → código de integração → nº da OS), para não cair no "redundante".
const LEITURA_MS = 60_000;
type OSResolvida = { nCodOS: number; dados: OSConsultada; chave: Param };
const osLida = new Map<string, { em: number; r: OSResolvida }>();
const chaveUsadaEm = new Map<string, number>();
interface ClienteOmie { cep?: string; cidade?: string; estado?: string }
const clienteLido = new Map<number, { em: number; c: ClienteOmie }>();

/** a memória não cresce para sempre: passou de 300, joga fora o que tem mais de 5 min */
function podar<K, V>(m: Map<K, V>) {
  if (m.size < 300) return;
  const limite = Date.now() - 5 * 60_000;
  for (const [k, v] of m) if ((typeof v === 'number' ? v : (v as { em: number }).em) < limite) m.delete(k);
}
function marcarChave(id: string, p: Param) { podar(chaveUsadaEm); chaveUsadaEm.set(`${id}|${JSON.stringify(p)}`, Date.now()); }
function usadaEm(id: string, p: Param): number { return chaveUsadaEm.get(`${id}|${JSON.stringify(p)}`) || 0; }
/** Depois de uma escrita na OS (impostos, parcelas, faturar) a leitura guardada não vale mais. */
function esquecerLeituraOS(id: string) { osLida.delete(id); }

/** Chaves que acham ESTA OS no Omie, da usada há mais tempo para a mais recente. */
function chavesDaOS(os: LinhaOS): Param[] {
  const boas: Param[] = [];
  if (os.omie_ncodos) boas.push({ nCodOS: Number(os.omie_ncodos) });
  if (os.omie_ccodint) boas.push({ cCodIntOS: os.omie_ccodint });
  // nº da OS só junto de uma chave gravada (a identidade é conferida em toda resposta)
  const num = chaveNum(os.Ordem_Omie);
  if (num && boas.length) boas.push({ cNumOS: num });
  const ordenadas = boas.map((p, i) => ({ p, i, em: usadaEm(os.Id_Ordem, p) }))
    .sort((a, b) => a.em - b.em || a.i - b.i).map((x) => x.p);
  if (os.omie_ccodint !== os.Id_Ordem) ordenadas.push({ cCodIntOS: os.Id_Ordem }); // OS antiga, sem chave gravada
  return ordenadas;
}

/** ConsultarCliente com a leitura dos últimos 60 s (`fresco`: depois de corrigir o cadastro). */
async function lerCliente(nCodCli: number, opts: { rapido?: boolean; fresco?: boolean } = {}): Promise<ClienteOmie> {
  const c = clienteLido.get(nCodCli);
  if (!opts.fresco && c && Date.now() - c.em < LEITURA_MS) return c.c;
  const r = await omie<ClienteOmie>('/geral/clientes/', 'ConsultarCliente', { codigo_cliente_omie: nCodCli }, { rapido: opts.rapido });
  podar(clienteLido);
  clienteLido.set(nCodCli, { em: Date.now(), c: r });
  return r;
}

/**
 * Acha a OS no Omie e confere que é ESTA. Grava omie_ncodos/omie_ccodint se faltarem.
 * `cache`: aceita a leitura dos últimos 60 s (só para conferências/prévias — nunca antes de escrever).
 */
async function resolverOSNoOmie(os: LinhaOS, opts: { rapido?: boolean; cache?: boolean } = {}): Promise<OSResolvida> {
  if (opts.cache) {
    const c = osLida.get(os.Id_Ordem);
    if (c && Date.now() - c.em < LEITURA_MS) return c.r;
  }
  let ultimoErro = 'OS não encontrada no Omie.';
  for (const p of chavesDaOS(os)) {
    let dados: OSConsultada;
    marcarChave(os.Id_Ordem, p);
    try { dados = await omie<OSConsultada>('/servicos/os/', 'ConsultarOS', p, { rapido: opts.rapido }); }
    catch (e) { ultimoErro = e instanceof Error ? e.message : String(e); continue; }
    const dif = conferirIdentidade({ idOrdem: os.Id_Ordem, ordemOmie: String(os.Ordem_Omie || ''), ccodintGravado: os.omie_ccodint }, dados.Cabecalho);
    if (dif) { ultimoErro = dif; continue; }
    const nCodOS = Number(dados.Cabecalho!.nCodOS);
    if (!os.omie_ncodos || !os.omie_ccodint) {
      await gravarOS(os.Id_Ordem, { omie_ncodos: nCodOS, omie_ccodint: os.omie_ccodint || dados.Cabecalho?.cCodIntOS || null }).catch(() => {});
    }
    const r = { nCodOS, dados, chave: p };
    osLida.set(os.Id_Ordem, { em: Date.now(), r });
    return r;
  }
  throw new ErroOmie(ultimoErro);
}

/** Relê a OS já achada (depois de uma escrita) pela chave usada há mais tempo; confere que é a mesma OS. */
async function relerOS(os: LinhaOS, nCodOS: number): Promise<OSNoOmie> {
  const p = chavesDaOS({ ...os, omie_ncodos: os.omie_ncodos || nCodOS })[0];
  marcarChave(os.Id_Ordem, p);
  const d = await omie<OSNoOmie>('/servicos/os/', 'ConsultarOS', p);
  const veio = Number(d?.Cabecalho?.nCodOS || 0);
  if (veio && veio !== nCodOS) throw new ErroOmie(`O Omie devolveu outra OS (código ${veio}) ao conferir — nada foi feito.`);
  return d;
}

// ---------------------------------------------------------------- PPVs da OS
/** peça do pedido para a prévia: saldo (saídas − devoluções) por código */
export interface ItemPeca { codigo: string; descricao: string; quantidade: number; valorUnitario: number; total: number }
async function itensDoPPV(id: string): Promise<ItemPeca[]> {
  const { data } = await supabase.from('movimentacoes').select('CodProduto, Descricao, Qtde, Preco, TipoMovimento').eq('Id_PPV', id);
  const m = new Map<string, ItemPeca>();
  for (const r of (data || []) as Record<string, unknown>[]) {
    const cod = String(r.CodProduto || '').trim();
    if (!cod) continue;
    const q = (parseFloat(String(r.Qtde ?? 0).replace(',', '.')) || 0) * (/devolu/i.test(String(r.TipoMovimento || '')) ? -1 : 1);
    const x = m.get(cod) || { codigo: cod, descricao: String(r.Descricao || ''), quantidade: 0, valorUnitario: Number(r.Preco) || 0, total: 0 };
    x.quantidade += q;
    if (Number(r.Preco) > 0) x.valorUnitario = Number(r.Preco);
    m.set(cod, x);
  }
  return Array.from(m.values()).filter((x) => x.quantidade > 0.0005)
    .map((x) => ({ ...x, quantidade: Math.round(x.quantidade * 1000) / 1000, total: Math.round(x.quantidade * x.valorUnitario * 100) / 100 }));
}

async function ppvsDaOS(os: LinhaOS): Promise<PPVDaOS[]> {
  const ids = String(os.ID_PPV || '').split(',').map((s) => s.trim()).filter(Boolean);
  const filtro = `Id_Os.eq.${os.Id_Ordem}${ids.length ? `,id_pedido.in.(${ids.map((x) => `"${x}"`).join(',')})` : ''}`;
  const { data } = await supabase.from(TBL_PEDIDOS)
    .select('id_pedido, pedido_omie, Tipo_Pedido, status, omie_empresa, faturado_omie_em, valor_total')
    .or(filtro);
  const lista = (data || []) as Record<string, unknown>[];
  const { contarSemCobrancaAtivos } = await import('@/lib/ppv/sem-cobranca');
  const semCob = await contarSemCobrancaAtivos(lista.map((p) => String(p.id_pedido))).catch(() => ({} as Record<string, number>));
  return lista.map((p) => ({
    id: String(p.id_pedido), pedidoOmie: String(p.pedido_omie || ''), tipo: String(p.Tipo_Pedido || 'Pedido'),
    status: String(p.status || ''), empresa: String(p.omie_empresa || ''), faturadoEm: (p.faturado_omie_em as string) || null,
    valor: Number(p.valor_total || 0), semCobranca: semCob[String(p.id_pedido)] || 0,
  }));
}

/**
 * Pedidos de peças que PRECISAM de nota para a OS ser concluída: estão no Omie,
 * não são remessa e não estão cancelados. (Pedido que nunca foi ao Omie não trava.)
 */
function ehConcluidaOuCancelada(status: string | null | undefined): boolean {
  return /^conclu|cancel/i.test(String(status || ''));
}

function pedidoQueConta(p: PPVDaOS): boolean {
  return !!p.pedidoOmie && !/cancel/i.test(p.status) && !/remessa/i.test(p.tipo);
}

/**
 * Regra do José (13/10/2026): a OS só vai para Concluída quando a OS E todos os
 * pedidos de peças dela estiverem faturados. Quem faturou só um, conclui quando
 * o outro for faturado (por aqui ou direto no Omie, na próxima conferência).
 */
async function concluirSeTudoFaturado(id: string, userName: string, motivo: string): Promise<boolean> {
  const os = await lerOS(id);
  if (!os?.faturado_omie_em) return false;
  if (ehConcluidaOuCancelada(os.Status)) return false;
  const faltam = (await ppvsDaOS(os)).filter((p) => pedidoQueConta(p) && !p.faturadoEm);
  if (faltam.length) return false;
  try {
    const f = await aplicarMudancaFase(id, 'Concluída', userName, { acaoLog: `Concluída — ${motivo}` });
    if (f.success) {
      const { registrarAlimentacaoOS } = await import('./alimentacao-os');
      await registrarAlimentacaoOS(id).catch(() => {});
      return true;
    }
  } catch (e) { console.error(`[faturar OS] ${id}: concluir falhou`, e); }
  return false;
}

/**
 * O pedido de peças foi faturado por OUTRO caminho (direto no Omie, tela do PPV, vigia): a OS ainda guardava
 * o erro da 1ª tentativa em faturamento_pecas e mostrava "Falta o pedido de peças" (OS-0949/PPV-0618,
 * 11/12/2026). Troca a linha por "faturado" e conclui a OS se era só isso que faltava.
 */
export async function marcarPecaFaturadaNaOS(osId: string, ppvId: string, info: { pedidoOmie?: string; nf?: string | null } = {}): Promise<void> {
  const os = await lerOS(osId);
  if (!os) return;
  const lista: PecaFaturada[] = Array.isArray(os.faturamento_pecas) ? os.faturamento_pecas : [];
  const i = lista.findIndex((p) => p.id === ppvId);
  if (i >= 0 && !lista[i].ok) {
    lista[i] = { id: ppvId, pedidoOmie: lista[i].pedidoOmie || info.pedidoOmie, ok: true, erro: null, nf: info.nf ?? null };
    await gravarOS(osId, { faturamento_pecas: lista });
  }
  if (os.faturado_omie_em && !ehConcluidaOuCancelada(os.Status) && os.faturado_por !== 'Omie (faturada direto lá)') {
    await concluirSeTudoFaturado(osId, os.faturado_por || 'Sistema', 'pedido de peças faturado depois da OS');
  }
}

/** Notificação no sino para QUEM faturou (achado pelo e-mail gravado em faturado_por). */
async function notificarQuemFaturou(quem: string | null | undefined, titulo: string, descricao: string, link: string) {
  const email = String(quem || '').trim();
  if (!email.includes('@')) return; // "Sistema" / "Omie (faturada direto lá)"
  try {
    const { data: u } = await supabase.from('financeiro_usu').select('id').ilike('email', email).limit(1);
    const userId = (u?.[0] as { id?: string } | undefined)?.id;
    if (!userId) return;
    const { data: pref } = await supabase.from('portal_permissoes').select('user_id, categoria, notif_silenciado').eq('user_id', userId).maybeSingle();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if (pref && filtrarDestinatarios('pos', [pref as any]).length === 0) return;
    await supabase.from('portal_notificacoes').insert({ user_id: userId, tipo: 'pos', titulo, descricao, link });
  } catch { /* notificação não derruba nada */ }
}

// ---------------------------------------------------------------- estado p/ a tela
export interface EstadoFaturamentoOS {
  habilitado: boolean;
  /** pode "Cancelar nota e refazer" (pos:cancelar_faturamento) */
  podeCancelarNota?: boolean;
  /** notas canceladas desta OS (mais recente por último) */
  anteriores?: Array<{ nfse: string | null; ordemOmie: string; canceladaEm: string; motivo: string; nfseLink: string | null; chave: string | null; novaOmie: string | null; omieCancelada?: boolean }>;
  /** valor da OS no Omie (para explicar o título que sai ao cancelar) */
  valor?: number;
  podeFaturar: boolean;
  podeFaturarPecas: boolean;
  enviadaOmie: boolean;
  bloqueio: string | null;
  status: StatusFaturamento | null;
  erro: string | null;
  faturadoEm: string | null;
  faturadoPor: string | null;
  formaPagamento: string | null;
  nfseNumero: string | null;
  nfseLink: string | null;
  /** OS interna: fatura com recibo (sem NFS-e) */
  interna?: boolean;
  reciboNumero?: string | null;
  pecas: PecaFaturada[];
  /** pedidos de peças da OS que contam para concluir (no Omie, não remessa, não cancelados) */
  pedidos?: Array<{ id: string; pedidoOmie: string; faturado: boolean; nf?: string | null; ncCancelada?: { nf: string | null; pedido: string; motivo: string } | null }>;
  migracaoFaltando?: boolean;
}

export async function estadoFaturamento(id: string, auth: Autenticado): Promise<EstadoFaturamentoOS> {
  const base = { habilitado: faturamentoHabilitado(auth), podeFaturar: podeFaturarOS(auth), podeFaturarPecas: podeFaturarPPV(auth), podeCancelarNota: podeCancelarFaturamento(auth) };
  let os: LinhaOS | null;
  try { os = await lerOS(id); }
  catch (e) {
    if (e instanceof MigracaoFaltando) {
      return { ...base, habilitado: false, enviadaOmie: false, bloqueio: e.message, status: null, erro: null, faturadoEm: null, faturadoPor: null, formaPagamento: null, nfseNumero: null, nfseLink: null, pecas: [], migracaoFaltando: true };
    }
    throw e;
  }
  if (!os) throw new Error('OS não encontrada.');
  const garantia = await ehGarantia(os);
  const reciboNumero = await reciboDaOS(id);
  return {
    ...base,
    enviadaOmie: !!os.Ordem_Omie,
    bloqueio: bloqueioFaturar(paraRegras(os, garantia)),
    // tem nº de recibo e nenhuma NFS-e = faturada com recibo (mesmo se o banco ainda não aceitar a situação nova)
    status: reciboNumero && !os.nfse_numero ? 'recibo_emitido' : os.faturamento_status, erro: os.faturamento_erro,
    faturadoEm: os.faturado_omie_em, faturadoPor: os.faturado_por, formaPagamento: os.forma_pagamento,
    nfseNumero: os.nfse_numero, nfseLink: os.nfse_link,
    interna: !!os.Servico_Interno, reciboNumero,
    pecas: semPecaParada(Array.isArray(os.faturamento_pecas) ? os.faturamento_pecas : []),
    valor: Number(String(os.Valor_Total ?? 0).replace(',', '.')) || 0,
    anteriores: await (async () => {
      const { data } = await supabase.from(TBL_OS).select('faturamento_anterior').eq('Id_Ordem', id).limit(1);
      const l = (data?.[0] as { faturamento_anterior?: Record<string, unknown>[] } | undefined)?.faturamento_anterior;
      return Array.isArray(l) ? l.map((x) => ({
        nfse: (x.nfse as string) || null, ordemOmie: String(x.ordemOmie || ''), canceladaEm: String(x.canceladaEm || ''), motivo: String(x.motivo || ''),
        nfseLink: (x.nfseLink as string) || null, chave: (x.chave as string) || null, novaOmie: (x.novaOmie as string) || null,
        omieCancelada: x.omieCancelada === undefined ? undefined : !!x.omieCancelada,
      })) : [];
    })().catch(() => []),
    pedidos: await (async () => {
      const lista = (await ppvsDaOS(os)).filter(pedidoQueConta);
      // NF-e e nota cancelada aguardando "duplicar o pedido" (coluna faturamento_anterior pode não existir)
      const extra = new Map<string, { nf: string | null; anterior: Record<string, unknown>[] }>();
      if (lista.length) {
        const ids = lista.map((p) => p.id);
        const r1 = await supabase.from(TBL_PEDIDOS).select('id_pedido, nf_numero, faturamento_anterior').in('id_pedido', ids);
        const r = r1.error ? await supabase.from(TBL_PEDIDOS).select('id_pedido, nf_numero').in('id_pedido', ids) : r1;
        for (const x of (r.data || []) as Record<string, unknown>[]) extra.set(String(x.id_pedido), { nf: (x.nf_numero as string) || null, anterior: Array.isArray(x.faturamento_anterior) ? x.faturamento_anterior as Record<string, unknown>[] : [] });
      }
      return lista.map((p) => {
        const e = extra.get(p.id);
        const ult = e?.anterior.slice(-1)[0];
        return { id: p.id, pedidoOmie: p.pedidoOmie, faturado: !!p.faturadoEm, nf: e?.nf || null,
          ncCancelada: ult?.pendenteDuplicar ? { nf: (ult.nf as string) || null, pedido: String(ult.pedidoOmie || ''), motivo: String(ult.motivo || '') } : null };
      });
    })(),
  };
}

// ---------------------------------------------------------------- simular
// ValidarOS em cache por 3 min por OS: recusa fiscal conta como erro para o
// bloqueio 425 do Omie (10 erros / 30 min por chave) — abrir a janela várias
// vezes não pode estourar isso.
const cacheValidar = new Map<number, { em: number; ok: boolean; msg: string | null }>();

async function validarComCache(nCodOS: number): Promise<{ ok: boolean; msg: string | null }> {
  const c = cacheValidar.get(nCodOS);
  if (c && Date.now() - c.em < 3 * 60_000) return c;
  let r: { ok: boolean; msg: string | null };
  try { await omie('/servicos/osp/', 'ValidarOS', { nCodOS }); r = { ok: true, msg: null }; }
  catch (e) { r = { ok: false, msg: e instanceof Error ? e.message : String(e) }; }
  cacheValidar.set(nCodOS, { em: Date.now(), ...r });
  return r;
}

export interface SimulacaoFaturamentoOS {
  ok: boolean;
  erro?: string;
  os?: { id: string; cliente: string; numeroOmie: string; status: string };
  totalOmie?: number;
  valorPortal?: number;
  divergente?: boolean;
  servicos?: Array<{ descricao: string; detalhe?: string; quantidade: number; valorUnitario: number; desconto: number; total: number }>;
  /** total dos pedidos de peças da OS (o Valor_Total do portal soma serviço + peças) */
  pecasPortal?: number;
  formaPagamento?: string | null;
  opcoesPagamento?: readonly string[];
  hoje?: string;
  validacao?: { ok: boolean; msg: string | null };
  ppvs?: Array<PPVDaOS & { motivoFora: string | null; itens?: ItemPeca[] }>;
  podeFaturarPecas?: boolean;
  /** cadastro do cliente no Omie — CEP geral da cidade derruba a NFS-e (E0240) */
  cliente?: { nCodCli: number; cep: string; cidade: string; alertaCep: string | null };
  liquidoOmie?: number;
  retidoOmie?: number;
  impostos?: {
    disponivel: boolean;               // false = migration dos modelos ainda não aplicada
    modelo: { id: string; nome: string; origem: 'cliente' | 'padrao'; campos: CamposFiscais } | null;
    /** clientes: quem usa o modelo (ex.: "Piraju", "Iaras") — aparece no nome do modelo */
    modelos: Array<{ id: string; nome: string; padrao: boolean; campos: CamposFiscais; descricao?: string | null; clientes: string[] }>;
    /** nome do cliente parece órgão público (prefeitura, câmara, fundo municipal…) */
    orgaoPublico?: boolean;
    atuais: Record<string, string | number | null | 'varia'>;
    qtdItens: number;
    podeGerenciar: boolean;
    documento: string;
  };
}

export async function simularFaturamentoOS(id: string, auth: Autenticado): Promise<SimulacaoFaturamentoOS> {
  const os = await lerOS(id);
  if (!os) return { ok: false, erro: 'OS não encontrada.' };
  const garantia = await ehGarantia(os);
  const bloq = bloqueioFaturar(paraRegras(os, garantia));
  if (bloq) return { ok: false, erro: bloq };
  if (os.Servico_Interno) return { ok: false, erro: 'OS interna fatura com recibo (sem NFS-e).' };

  let r: { nCodOS: number; dados: OSConsultada };
  // prévia: vale a leitura das travas de segundos antes (o faturar relê antes de emitir e confere o valor)
  try { r = await resolverOSNoOmie(os, { cache: true }); } catch (e) { return { ok: false, erro: e instanceof Error ? e.message : String(e) }; }
  const est = estadoNoOmie(r.dados.Cabecalho, r.dados.InfoCadastro);
  if (est !== 'aberta') {
    // já faturada/cancelada direto no Omie: a reconciliação carimba
    void reconciliarFaturamentoOS(id).catch(() => {});
    return { ok: false, erro: est === 'cancelada' ? 'A OS está cancelada no Omie.' : 'A OS já está faturada (ou faturando) no Omie. O portal vai atualizar a situação sozinho.' };
  }
  const totalOmie = Number(r.dados.Cabecalho?.nValorTotal || 0);
  const valorPortal = Number(String(os.Valor_Total ?? 0).replace(',', '.')) || 0;
  const ppvs = await Promise.all((await ppvsDaOS(os)).map(async (p) => ({ ...p, motivoFora: motivoPPVFora(p), itens: await itensDoPPV(p.id).catch(() => []) })));
  // o Valor_Total da OS no portal = serviço + peças dos PPVs: a nota de serviço compara só o serviço
  const pecasPortal = Math.round(ppvs.filter((p) => !/cancel/i.test(String(p.status || ''))).reduce((t, p) => t + (Number(p.valor) || 0), 0) * 100) / 100;
  const servicoPortal = Math.max(0, Math.round((valorPortal - pecasPortal) * 100) / 100);
  const itens = r.dados.ServicosPrestados || [];
  let impostos: SimulacaoFaturamentoOS['impostos'];
  try {
    const [{ modelo, origem }, modelos, vinculos] = await Promise.all([modeloDoCliente(os.Cnpj_Cliente), listarModelos(), listarVinculos().catch(() => [])]);
    // "MUNICIPIO DE ESPIRITO SANTO DO TURVO" → "Espirito Santo Do Turvo"
    const curto = (nome: string | null) => String(nome || '').replace(/^(munic[ií]pio de|prefeitura municipal de|prefeitura de|c[aâ]mara municipal de)\s+/i, '').toLowerCase().replace(/(^|\s)\S/g, (x) => x.toUpperCase()).trim();
    impostos = {
      disponivel: true,
      modelo: modelo && origem ? { id: modelo.id, nome: modelo.nome, origem, campos: modelo.campos } : null,
      modelos: modelos.map((m) => ({ id: m.id, nome: m.nome, padrao: m.padrao, campos: m.campos, descricao: m.descricao, clientes: vinculos.filter((v) => v.modeloId === m.id).map((v) => curto(v.clienteNome)).filter(Boolean) })),
      orgaoPublico: /munic[ií]pi|prefeitura|c[aâ]mara municipal|fundo municipal|secretaria municipal|autarquia/i.test(String(os.Os_Cliente || '')),
      atuais: valoresAtuais(itens), qtdItens: itens.length, podeGerenciar: podeGerenciarModelos(auth),
      documento: String(os.Cnpj_Cliente || ''),
    };
  } catch (e) {
    if (!(e instanceof ModelosFiscaisFaltando)) throw e;
    impostos = { disponivel: false, modelo: null, modelos: [], atuais: valoresAtuais(itens), qtdItens: itens.length, podeGerenciar: false, documento: String(os.Cnpj_Cliente || '') };
  }
  return {
    liquidoOmie: valorLiquido(r.dados.Cabecalho),
    retidoOmie: Number(r.dados.Cabecalho?.nValorTotalImpRet || 0),
    impostos,
    ok: true,
    os: { id: os.Id_Ordem, cliente: String(os.Os_Cliente || ''), numeroOmie: chaveNum(os.Ordem_Omie), status: String(os.Status || '') },
    totalOmie, valorPortal: servicoPortal, pecasPortal, divergente: valorMudou(totalOmie, servicoPortal),
    servicos: (r.dados.ServicosPrestados || []).map((s) => {
      const it = s as Record<string, unknown>;
      const q = Number(it.nQtde || 0), u = Number(it.nValUnit || 0);
      const desconto = Number(it.nValorDesconto || 0) > 0 ? Number(it.nValorDesconto) : it.cTpDesconto === 'P' ? q * u * Number(it.nAliqDesconto || it.nPercDesconto || 0) / 100 : 0;
      const texto = String(it.cDescServ || '');
      const sol = String(it.cCodigo || '') === 'sol.aber.os' || u <= 0.01;
      const pedido = texto.match(/Solicita[çc][ãa]o do cliente:\s*([^|\n]*)/i)?.[1]?.trim();
      return {
        descricao: sol ? 'Solicitação de serviço' : (texto.split(/\n|\|/)[0].slice(0, 120) || 'Serviço'),
        detalhe: sol ? (pedido || texto.split(/\n|\|/).filter(Boolean).slice(0, 2).join(' · ')).slice(0, 140) : undefined,
        quantidade: q, valorUnitario: u, desconto: Math.round(desconto * 100) / 100,
        total: Math.max(0, Math.round((q * u - desconto) * 100) / 100),
      };
    }),
    formaPagamento: normalizarPagamento(os.forma_pagamento),
    opcoesPagamento: OPCOES_PAGAMENTO,
    hoje: hojeSaoPaulo(),
    validacao: await validarComCache(r.nCodOS),
    cliente: await cepDoCliente(Number((r.dados.Cabecalho as { nCodCli?: number } | undefined)?.nCodCli || 0)),
    ppvs,
    podeFaturarPecas: podeFaturarPPV(auth),
  };
}

async function cepDoCliente(nCodCli: number): Promise<SimulacaoFaturamentoOS['cliente']> {
  if (!nCodCli) return undefined;
  try {
    const c = await lerCliente(nCodCli);
    return { nCodCli, cep: String(c.cep || ''), cidade: String(c.cidade || ''), alertaCep: alertaCepGeral(c.cep) };
  } catch { return undefined; }
}

// ---------------------------------------------------------------- OS interna: recibo
// No Omie a OS sai com RECIBO (e não NFS-e) quando TODOS os serviços estão com
// "não gerar conta a receber" (cNaoGerarFinanceiro = S). Conferido em 15/10/2026 nas
// 163 OS faturadas mais recentes: 59 recibos, todos com S; 99 NFS-e, todas com N.
// O FaturarOS não tem opção "recibo" — quem decide é o item.

/** Nº do Contrato de Venda da OS (aba Informações adicionais) — obrigatório na interna */
async function contratoDaOS(id: string): Promise<string> {
  const { data } = await supabase.from(TBL_OS).select('Omie_Espelho').eq('Id_Ordem', id).limit(1);
  const esp = (data?.[0] as { Omie_Espelho?: { info?: { contrato?: string } } } | undefined)?.Omie_Espelho;
  return String(esp?.info?.contrato || '').trim();
}

/** nº do recibo gravado (coluna de sql/pos-recibo-interna.sql; sem ela, null) */
async function reciboDaOS(id: string): Promise<string | null> {
  const { data, error } = await supabase.from(TBL_OS).select('recibo_numero').eq('Id_Ordem', id).limit(1);
  if (error) return null;
  return ((data?.[0] as { recibo_numero?: string | null } | undefined)?.recibo_numero) || null;
}

/** Prévia da janela "Faturar com recibo": o que está no Omie agora. */
/** Problemas fiscais das remessas (ainda não faturadas) da OS — só leitura no Omie. */
async function pendenciasDasRemessas(ppvs: PPVDaOS[]): Promise<string[]> {
  const { pendenciasFiscaisRemessa } = await import('@/lib/ppv/omie');
  const out: string[] = [];
  for (const p of ppvs) {
    if (!/remessa/i.test(p.tipo) || /cancel/i.test(String(p.status || '')) || !p.pedidoOmie || p.faturadoEm) continue;
    out.push(...(await pendenciasFiscaisRemessa(p.id).catch(() => [] as string[])));
  }
  return out;
}

export async function previaRecibo(id: string): Promise<{ ok: boolean; erro?: string; numeroOmie?: string; pendencias?: string[]; cliente?: string; total?: number; contrato?: string; servicos?: Array<{ descricao: string; total: number; naoGeraFinanceiro: boolean }>; remessas?: Array<{ id: string; pedidoOmie: string; valor: number; faturada: boolean }> }> {
  const os = await lerOS(id);
  if (!os) return { ok: false, erro: 'OS não encontrada.' };
  if (!os.Servico_Interno) return { ok: false, erro: 'Só OS interna fatura com recibo.' };
  const bloq = bloqueioFaturar(paraRegras(os, await ehGarantia(os)));
  if (bloq) return { ok: false, erro: bloq };
  let r: { nCodOS: number; dados: OSConsultada };
  try { r = await resolverOSNoOmie(os, { cache: true }); } catch (e) { return { ok: false, erro: e instanceof Error ? e.message : String(e) }; }
  const est = estadoNoOmie(r.dados.Cabecalho, r.dados.InfoCadastro);
  if (est !== 'aberta') { void reconciliarFaturamentoOS(id).catch(() => {}); return { ok: false, erro: est === 'cancelada' ? 'A OS está cancelada no Omie.' : 'A OS já está faturada no Omie. O portal vai atualizar a situação sozinho.' }; }
  const ppvs = await ppvsDaOS(os).catch(() => [] as PPVDaOS[]);
  const contrato = await contratoDaOS(id);
  if (!contrato) return { ok: false, erro: 'OS interna: escolha o "Nº do Contrato de Venda" (código interno) na aba Informações adicionais e salve antes de faturar.' };
  const pendencias = await pendenciasDasRemessas(ppvs);
  return {
    ok: true, contrato, numeroOmie: chaveNum(os.Ordem_Omie), pendencias, cliente: String(os.Os_Cliente || ''), total: Number(r.dados.Cabecalho?.nValorTotal || 0),
    servicos: (r.dados.ServicosPrestados || []).map((s) => {
      const it = s as Record<string, unknown>;
      const q = Number(it.nQtde || 0), u = Number(it.nValUnit || 0);
      return { descricao: String(it.cCodigo || '') === 'sol.aber.os' ? 'Solicitação de serviço' : (String(it.cDescServ || '').split(/\n|\|/)[0].slice(0, 90) || 'Serviço'), total: Math.round(q * u * 100) / 100, naoGeraFinanceiro: it.cNaoGerarFinanceiro === 'S' };
    }),
    remessas: ppvs.filter((p) => !/cancel/i.test(String(p.status || ''))).map((p) => ({ id: p.id, pedidoOmie: chaveNum(p.pedidoOmie), valor: Number(p.valor) || 0, faturada: !!p.faturadoEm })),
  };
}

export interface ResultadoRecibo { ok: boolean; status: number; tipo: 'faturada' | 'erro' | 'desconhecido' | 'em_andamento' | 'nfse'; mensagem?: string; recibo?: string | null; concluida?: boolean;
  /** remessas das peças faturadas junto (NF-e de remessa) */
  remessas?: Array<{ id: string; ok: boolean; nf?: string | null; erro?: string }> }

async function faturarOSComReciboSemPausa(id: string, entrada: { totalConfirmado: number; faturarRemessas?: boolean }, auth: Autenticado): Promise<ResultadoRecibo> {
  const userName = auth.email || 'Sistema';
  const os = await lerOS(id);
  if (!os) return { ok: false, status: 404, tipo: 'erro', mensagem: 'OS não encontrada.' };
  if (!os.Servico_Interno) return { ok: false, status: 400, tipo: 'erro', mensagem: 'Só OS interna fatura com recibo.' };
  const contrato = await contratoDaOS(id);
  if (!contrato) return { ok: false, status: 400, tipo: 'erro', mensagem: 'OS interna: escolha o "Nº do Contrato de Venda" (código interno) antes de faturar.' };
  const garantia = await ehGarantia(os);
  const bloq = bloqueioFaturar(paraRegras(os, garantia));
  if (bloq) return { ok: false, status: 409, tipo: 'erro', mensagem: bloq };
  const travasRecibo = bloqueioTravas((await travasDe(os)).travas);
  if (travasRecibo) return { ok: false, status: 409, tipo: 'erro', mensagem: travasRecibo };

  // TRAVA (mesma do faturamento com nota)
  const limite = new Date(Date.now() - TRAVA_MINUTOS * 60_000).toISOString();
  const { data: travou, error: errTrava } = await supabase.from(TBL_OS)
    .update({ faturando_desde: new Date().toISOString(), faturamento_status: 'faturando', faturamento_erro: null, faturado_por: userName, faturamento_pecas: null })
    .eq('Id_Ordem', id).is('faturado_omie_em', null)
    .or(`faturando_desde.is.null,faturando_desde.lt.${limite}`).select('Id_Ordem');
  if (ehColunaFaltando(errTrava)) throw new MigracaoFaltando();
  if (errTrava) throw new Error(errTrava.message);
  if (!travou?.length) return { ok: false, status: 409, tipo: 'em_andamento', mensagem: 'Já existe um faturamento desta OS em andamento (ou ela acabou de ser faturada). Atualize a tela.' };
  const falhar = async (m: string, etapa: string) => {
    await gravarOS(id, { faturando_desde: null, faturamento_status: 'erro', faturamento_erro: m }).catch(() => {});
    await auditar(id, userName, auth.userId, 'faturar_erro', { etapa, erro: m, recibo: true });
    await logOS(id, `Faturamento com recibo NÃO realizado: ${m}`, userName, String(os.Status || ''));
    return { ok: false, status: 400, tipo: 'erro' as const, mensagem: m };
  };

  // 1) acha a OS (leitura nova, não a guardada) — e usa ESSA leitura para estado e valor: antes consultava
  //    de novo pelo mesmo nCodOS na sequência e levava "consumo redundante" (30/11/2026)
  let nCodOS: number;
  let os1: OSNoOmie;
  esquecerLeituraOS(id);
  try { const a = await resolverOSNoOmie(os); nCodOS = a.nCodOS; os1 = a.dados as unknown as OSNoOmie; }
  catch (e) { return falhar(e instanceof Error ? e.message : String(e), 'identidade'); }
  const est = estadoNoOmie(os1.Cabecalho, os1.InfoCadastro);
  if (est !== 'aberta') {
    await gravarOS(id, { faturando_desde: null, faturamento_status: null }).catch(() => {});
    void reconciliarFaturamentoOS(id, { forcar: true }).catch(() => {});
    return { ok: false, status: 409, tipo: 'erro', mensagem: est === 'cancelada' ? 'A OS está cancelada no Omie.' : 'A OS já está faturada (ou faturando) no Omie. O portal vai atualizar a situação sozinho.' };
  }
  const total = Number(os1.Cabecalho?.nValorTotal || 0);
  if (valorMudou(total, Number(entrada.totalConfirmado) || 0)) return falhar(`O valor da OS no Omie mudou (agora R$ ${total.toFixed(2)}). Abra a janela de novo.`, 'valor');

  // 2) todos os serviços com "não gerar conta a receber" = S (é isso que faz sair RECIBO)
  const itens = (os1.ServicosPrestados || []) as Array<ItemServicoOmie & { cNaoGerarFinanceiro?: string }>;
  if (!itens.length) return falhar('A OS não tem serviços no Omie.', 'itens');
  const marcar = itens.filter((i) => i.cNaoGerarFinanceiro !== 'S');
  if (marcar.length) {
    if (marcar.some((i) => !i.nIdItem)) return falhar('O Omie não devolveu o código de algum serviço — não dá para marcar "não gerar conta a receber".', 'itens');
    try {
      await omie('/servicos/os/', 'AlterarOS', {
        Cabecalho: { nCodOS },
        ServicosPrestados: marcar.map((i) => ({ ...(i.nSeqItem ? { nSeqItem: i.nSeqItem } : {}), nIdItem: i.nIdItem, cAcaoItem: 'A', cNaoGerarFinanceiro: 'S' })),
      }, { escrita: true });
    } catch (e) { return falhar(`O Omie recusou marcar os serviços como "não gerar conta a receber": ${e instanceof Error ? e.message : e}`, 'marcar'); }
    esquecerLeituraOS(id);
    let os2: OSNoOmie;
    try { os2 = await relerOS(os, nCodOS); } catch (e) { return falhar(`Não consegui conferir os serviços no Omie: ${e instanceof Error ? e.message : e}`, 'conferir'); }
    const ainda = ((os2.ServicosPrestados || []) as Array<{ cNaoGerarFinanceiro?: string }>).filter((i) => i.cNaoGerarFinanceiro !== 'S').length;
    if (ainda) return falhar(`${ainda} serviço(s) continuam gerando conta a receber no Omie — sairia NFS-e em vez de recibo. Nada foi faturado.`, 'conferir');
    if (valorMudou(Number(os2.Cabecalho?.nValorTotal || 0), total)) return falhar('O valor da OS mudou ao marcar os serviços. Nada foi faturado; confira no Omie.', 'conferir');
  }

  // 2b) conta INTERNO, contrato e "Enviar recibo em vez da NFS-e" (José, 15/10/2026)
  {
    const cab = os1 as OSNoOmie & { InformacoesAdicionais?: { nCodCC?: number; cNumContrato?: string }; Email?: { cEnvRecibo?: string; cEnviarPara?: string } };
    const precisa = Number(cab.InformacoesAdicionais?.nCodCC || 0) !== CONTA_INTERNO
      || String(cab.InformacoesAdicionais?.cNumContrato || '').trim() !== contrato.slice(0, 20)
      || cab.Email?.cEnvRecibo !== 'S'
      || String(cab.Email?.cEnviarPara || '').trim().toLowerCase() !== EMAIL_INTERNO;
    if (precisa) {
      try {
        await omie('/servicos/os/', 'AlterarOS', {
          Cabecalho: { nCodOS },
          InformacoesAdicionais: { nCodCC: CONTA_INTERNO, cNumContrato: contrato.slice(0, 20) },
          // nada para o cliente: o recibo vai para o pós-vendas
          Email: { cEnvRecibo: 'S', cEnvBoleto: 'N', cEnvLink: 'N', cEnviarPara: EMAIL_INTERNO },
        }, { escrita: true });
      } catch (e) { return falhar(`O Omie recusou ajustar conta INTERNO / contrato / recibo: ${e instanceof Error ? e.message : e}`, 'cabecalho'); }
    }
  }

  // 2c) remessas das peças iguais à OS (contrato, projeto, previsão, nº do pedido do cliente)
  {
    const { alinharRemessaDaOS } = await import('@/lib/ppv/omie');
    for (const p of await ppvsDaOS(os).catch(() => [] as PPVDaOS[])) {
      if (!/remessa/i.test(p.tipo) || /cancel/i.test(String(p.status || ''))) continue;
      const r = await alinharRemessaDaOS(p.id).catch((e) => ({ mudou: [] as string[], aviso: `${p.id}: ${e instanceof Error ? e.message : e}` }));
      if (r.mudou.length) await logOS(id, `Remessa ${p.id} ajustada igual à OS: ${r.mudou.join(', ')}.`, userName, String(os.Status || ''));
      if (r.aviso) await logOS(id, `Remessa: ${r.aviso}`, userName, String(os.Status || ''));
    }
  }

  // 2d) peças vão junto: confere ANTES do recibo o que faria a NF-e de remessa ser recusada
  //     (OS-0821, 19/10/2026: o recibo saiu e a remessa travou por falta do CST do ICMS)
  if (entrada.faturarRemessas !== false) {
    const pend = await pendenciasDasRemessas(await ppvsDaOS(os).catch(() => [] as PPVDaOS[]));
    if (pend.length) return falhar(`Nada foi faturado — corrija antes no Omie: ${pend.join(' ')}`, 'remessa');
  }

  // 3) ValidarOS + FaturarOS (uma chamada, sem repetir)
  try { await omie('/servicos/osp/', 'ValidarOS', { nCodOS }); cacheValidar.delete(nCodOS); }
  catch (e) { return falhar(`O Omie não validou a OS para faturar: ${e instanceof Error ? e.message : e}`, 'validar'); }
  let resposta = '';
  try {
    const r = await omie<{ cCodStatus?: string; cDescStatus?: string }>('/servicos/osp/', 'FaturarOS', { nCodOS }, { escrita: true, timeoutMs: 90_000 });
    resposta = `${r?.cCodStatus ?? ''} ${r?.cDescStatus ?? ''}`.trim();
  } catch (e) {
    if (e instanceof ErroOmie) return falhar(`O Omie recusou o faturamento: ${e.message}`, 'faturar');
    const m = `Sem resposta do Omie ao faturar (${e instanceof Error ? e.message : e}). O recibo PODE ter sido gerado — o portal confere antes de qualquer nova tentativa.`;
    await gravarOS(id, { faturamento_status: 'desconhecido', faturamento_erro: m }).catch(() => {});
    try { await reconciliarFaturamentoOS(id, { forcar: true }); } catch { /* agendador */ }
    return { ok: false, status: 202, tipo: 'desconhecido', mensagem: m };
  }

  esquecerLeituraOS(id);
  // 4) recibo (o nº aparece no StatusOS; se por algum motivo saiu NFS-e, segue o caminho da nota)
  //    A mesma pergunta a cada 3 s levava "consumo redundante" e a porta parava até 65 s em cada volta:
  //    agora alterna a forma da pergunta e não espera (a volta seguinte tenta de novo).
  let recibo: string | null = null;
  let virouNfse = false;
  const formasStatus: Param[] = [{ nCodOS }, { nCodOS, lMsg: true }, ...(os.omie_ccodint ? [{ cCodIntOS: os.omie_ccodint }] : [])];
  for (let i = 0; i < 4 && !recibo && !virouNfse; i++) {
    await new Promise((r) => setTimeout(r, i ? 3000 : 1500));
    try {
      const st = await omie<{ cNumRecibo?: string; cFaturada?: string; ListaRpsNfse?: unknown[] }>('/servicos/os/', 'StatusOS', formasStatus[i % formasStatus.length], { rapido: true });
      if (Number(st.cNumRecibo || 0) > 0) recibo = String(Number(st.cNumRecibo));
      else if ((st.ListaRpsNfse || []).length) virouNfse = true;
    } catch { /* tenta de novo */ }
  }

  const { concluida } = await posFaturamento(id, { userName, userId: auth.userId, nCodOS, forma: null, ppvIds: [], respostaCrua: resposta, porFora: false });
  if (virouNfse) {
    await logOS(id, 'ATENÇÃO: a OS interna foi faturada mas o Omie gerou NFS-e em vez de recibo. Confira no Omie.', userName, String(os.Status || ''));
    return { ok: true, status: 200, tipo: 'nfse', mensagem: 'O Omie faturou, mas gerou NFS-e em vez de recibo. Confira no Omie.', concluida };
  }
  await gravarOS(id, { faturamento_status: 'recibo_emitido', faturamento_erro: null }).catch(() => {});
  if (recibo) await supabase.from(TBL_OS).update({ recibo_numero: recibo }).eq('Id_Ordem', id).then(() => {}, () => {});
  await logOS(id, `OS interna faturada com recibo${recibo ? ` nº ${recibo}` : ''} (sem NFS-e, sem conta a receber).`, userName, String(os.Status || ''));

  // peças: fatura as remessas da OS junto (NF-e de remessa)
  const remessas: NonNullable<ResultadoRecibo['remessas']> = [];
  if (entrada.faturarRemessas !== false) {
    const { faturarRemessaPPV } = await import('@/lib/ppv/omie');
    for (const p of await ppvsDaOS(os).catch(() => [] as PPVDaOS[])) {
      if (!/remessa/i.test(p.tipo) || /cancel/i.test(String(p.status || '')) || p.faturadoEm) continue;
      // remessa que ainda não foi pro Omie: antes ficava de fora EM SILÊNCIO — agora aparece no resultado e no log
      if (!p.pedidoOmie) {
        const erro = 'ainda não foi enviada ao Omie — envie a remessa pelo PPV e fature por lá.';
        remessas.push({ id: p.id, ok: false, nf: null, erro });
        await logOS(id, `Remessa ${p.id} NÃO faturada: ${erro}`, userName, String(os.Status || ''));
        continue;
      }
      const r = await faturarRemessaPPV(p.id, userName).catch((e) => ({ ok: false, erro: e instanceof Error ? e.message : String(e), nf: null }));
      remessas.push({ id: p.id, ok: r.ok, nf: r.nf ?? null, erro: r.erro });
      await logOS(id, r.ok ? `Remessa ${p.id} faturada${r.nf ? ` — NF-e ${r.nf}` : ''}.` : `Remessa ${p.id} NÃO faturada: ${r.erro}`, userName, String(os.Status || ''));
    }
  }
  return { ok: true, status: 200, tipo: 'faturada', recibo, concluida, remessas, mensagem: recibo ? `Recibo nº ${recibo} gerado no Omie.` : 'Faturada. O nº do recibo aparece no Omie em instantes.' };
}

// ---------------------------------------------------------------- reenviar a NFS-e
/**
 * NFS-e rejeitada (ex.: E0240 CEP do tomador): depois de corrigir o cadastro, manda
 * o RPS de novo pelo Omie (ReenviarOS) e volta a esperar a nota.
 */
export async function reenviarNfseOS(id: string, auth: Autenticado): Promise<{ ok: boolean; mensagem: string }> {
  const os = await lerOS(id);
  if (!os) return { ok: false, mensagem: 'OS não encontrada.' };
  if (!os.faturado_omie_em) return { ok: false, mensagem: 'A OS não está faturada.' };
  if (os.faturamento_status !== 'nfse_rejeitada') return { ok: false, mensagem: 'Só dá para reenviar uma NFS-e rejeitada.' };
  const nCodOS = Number(os.omie_ncodos || 0) || (await resolverOSNoOmie(os)).nCodOS;
  let r: { cCodStatus?: string; cDescStatus?: string };
  try { r = await omie('/servicos/osp/', 'ReenviarOS', { nCodOS }, { escrita: true }); }
  catch (e) { return { ok: false, mensagem: `O Omie não reenviou: ${e instanceof Error ? e.message : e}` }; }
  if (r.cCodStatus && r.cCodStatus !== '0') return { ok: false, mensagem: `O Omie não reenviou: ${r.cDescStatus || r.cCodStatus}` };
  await gravarOS(id, { faturamento_status: 'nfse_aguardando', faturamento_erro: null });
  await logOS(id, `NFS-e reenviada ao sistema nacional pelo Omie (${r.cDescStatus || 'ok'})`, auth.email || 'Portal', String(os.Status || ''));
  return { ok: true, mensagem: r.cDescStatus || 'Reenviada. Aguardando o sistema nacional.' };
}

// ---------------------------------------------------------------- faturar
export interface ResultadoFaturarOS {
  ok: boolean;
  status: number;           // HTTP sugerido pra rota
  tipo?: 'faturada' | 'ja_faturada' | 'desconhecido' | 'erro' | 'em_andamento' | 'pendente_omie';
  mensagem?: string;
  nfseNumero?: string | null;
  pecas?: PecaFaturada[];
  /** a OS foi para Concluída (só quando a OS e os pedidos de peças estão faturados) */
  concluida?: boolean;
}

async function faturarOSNoOmieSemPausa(
  id: string,
  entrada: {
    forma: string | null; ppvIds: string[]; totalConfirmado: number;
    impostos?: { modeloId?: string | null; campos?: unknown; salvarParaCliente?: boolean } | null;
  },
  auth: Autenticado,
): Promise<ResultadoFaturarOS> {
  const userName = auth.email || 'Sistema';
  const os = await lerOS(id);
  if (!os) return { ok: false, status: 404, tipo: 'erro', mensagem: 'OS não encontrada.' };
  const garantia = await ehGarantia(os);
  const bloq = bloqueioFaturar(paraRegras(os, garantia));
  if (bloq) return { ok: false, status: 409, tipo: 'erro', mensagem: bloq };
  if (os.Servico_Interno) return { ok: false, status: 400, tipo: 'erro', mensagem: 'OS interna fatura com recibo — use "Faturar com recibo".' };
  const travasNfse = bloqueioTravas((await travasDe(os)).travas);
  if (travasNfse) return { ok: false, status: 409, tipo: 'erro', mensagem: travasNfse };

  const forma = normalizarPagamento(entrada.forma);
  if (!forma) return { ok: false, status: 400, tipo: 'erro', mensagem: 'Escolha a forma de pagamento.' };

  // PPVs pedidos precisam ser DESTA OS, elegíveis e quem fatura precisa poder faturar PPV
  const todos = await ppvsDaOS(os);
  const pedidos = Array.from(new Set(entrada.ppvIds.map(String)));
  for (const pid of pedidos) {
    const p = todos.find((x) => x.id === pid);
    if (!p) return { ok: false, status: 400, tipo: 'erro', mensagem: `O pedido ${pid} não é desta OS.` };
    const fora = motivoPPVFora(p);
    if (fora) return { ok: false, status: 400, tipo: 'erro', mensagem: `O pedido ${pid} não pode ser faturado junto (${fora}).` };
  }
  if (pedidos.length && !podeFaturarPPV(auth)) {
    return { ok: false, status: 403, tipo: 'erro', mensagem: 'Você não tem permissão para faturar pedidos de peças (PPV). Desmarque as peças ou peça a permissão.' };
  }

  // Impostos dos itens (modelo fiscal + ajustes desta OS)
  const { campos: camposImpostos, erros: errosImpostos } = validarCampos(entrada.impostos?.campos);
  if (errosImpostos.length) return { ok: false, status: 400, tipo: 'erro', mensagem: `Impostos: ${errosImpostos.join(' ')}` };
  let registroImpostos: Record<string, unknown> | null = null;
  if (Object.keys(camposImpostos).length) {
    const modeloId = entrada.impostos?.modeloId || null;
    const modelo = modeloId ? await lerModelo(modeloId) : null;
    if (modeloId && !modelo) return { ok: false, status: 400, tipo: 'erro', mensagem: 'O modelo fiscal escolhido não existe mais. Abra a janela de novo.' };
    registroImpostos = {
      modeloId: modelo?.id || null, modeloNome: modelo?.nome || null, campos: camposImpostos,
      ajustes: diferencasDoModelo(modelo?.campos, camposImpostos), por: userName, em: new Date().toISOString(),
    };
  }
  if (entrada.impostos?.salvarParaCliente) {
    if (!podeGerenciarModelos(auth)) return { ok: false, status: 403, tipo: 'erro', mensagem: 'Você não tem a permissão "Modelos fiscais" para vincular o modelo ao cliente.' };
    if (!entrada.impostos.modeloId) return { ok: false, status: 400, tipo: 'erro', mensagem: 'Escolha um modelo para vincular ao cliente.' };
  }

  // TRAVA atômica: só um faturamento por OS por vez (lease de 10 min)
  const agoraIso = new Date().toISOString();
  const limite = new Date(Date.now() - TRAVA_MINUTOS * 60_000).toISOString();
  const { data: travou, error: errTrava } = await supabase.from(TBL_OS)
    .update({
      faturando_desde: agoraIso, faturamento_status: 'faturando', faturamento_erro: null, faturado_por: userName,
      faturamento_pecas: pedidos.map((pid) => ({ id: pid, ok: false, erro: 'não processado' })),
      // a forma escolhida vai junto com a trava: se o Omie demorar e quem confirmar
      // o faturamento for a conferência, ela ainda sabe a forma (antes ficava vazia)
      forma_pagamento: forma,
      // o que será aplicado (só manda a coluna quando há impostos: ela vem da migration dos modelos)
      ...(registroImpostos ? { faturamento_impostos: registroImpostos } : {}),
    })
    .eq('Id_Ordem', id)
    .is('faturado_omie_em', null)
    .or(`faturando_desde.is.null,faturando_desde.lt.${limite}`)
    .select('Id_Ordem');
  if (ehColunaFaltando(errTrava)) throw new MigracaoFaltando();
  if (errTrava) throw new Error(errTrava.message);
  if (!travou?.length) return { ok: false, status: 409, tipo: 'em_andamento', mensagem: 'Já existe um faturamento desta OS em andamento (ou ela acabou de ser faturada). Atualize a tela.' };

  const liberar = async (status: StatusFaturamento | null, erro: string | null) => {
    await gravarOS(id, {
      faturando_desde: null, faturamento_status: status, faturamento_erro: erro,
      ...(status === 'erro' ? { faturamento_pecas: null, ...(registroImpostos ? { faturamento_impostos: null } : {}) } : {}),
    }).catch(() => {});
  };

  let nCodOS: number;
  let achada: Awaited<ReturnType<typeof resolverOSNoOmie>>;
  // leitura NOVA (é a base do valor antes de emitir) — pela chave que as travas/prévia não usaram há pouco
  esquecerLeituraOS(id);
  try { achada = await resolverOSNoOmie(os); nCodOS = achada.nCodOS; }
  catch (e) {
    const m = e instanceof Error ? e.message : String(e);
    await liberar('erro', m);
    await auditar(id, userName, auth.userId, 'faturar_erro', { etapa: 'identidade', erro: m });
    return { ok: false, status: 400, tipo: 'erro', mensagem: m };
  }

  let respostaCrua = '';
  // leitura sem repetir a mesma consulta (o Omie responde "consumo redundante" e a fila esperava até 1 min):
  // reaproveita a que achou a OS e alterna a chave nas seguintes (item 2 de docs/omie-otimizacao-pos-ppv.md)
  const chaves: Param[] = [{ nCodOS }];
  const ccod = os.omie_ccodint || achada.dados.Cabecalho?.cCodIntOS;
  if (ccod) chaves.push({ cCodIntOS: ccod });
  if (chaveNum(os.Ordem_Omie)) chaves.push({ cNumOS: chaveNum(os.Ordem_Omie) });
  const usada = Math.max(0, chaves.findIndex((c) => JSON.stringify(c) === JSON.stringify(achada.chave)));
  const consultar = leitorDaOS(nCodOS, chaves, (p) => { marcarChave(id, p); return omie<OSNoOmie>('/servicos/os/', 'ConsultarOS', p); }, achada.dados as unknown as OSNoOmie, usada);
  const r = await executarFaturamento({
    consultar,
    alterarImpostos: async (itens, campos) => {
      const servicos = itens.map((i) => montarItemAlteracao(i, campos)).filter(Boolean);
      if (!servicos.length) throw new ErroOmie('A OS não tem itens de serviço para aplicar os impostos.');
      esquecerLeituraOS(id);
      await omie('/servicos/os/', 'AlterarOS', { Cabecalho: { nCodOS }, ServicosPrestados: servicos }, { escrita: true });
    },
    alterarParcelas: async (plano) => {
      esquecerLeituraOS(id);
      await omie('/servicos/os/', 'AlterarOS', {
        Cabecalho: { nCodOS, cCodParc: plano.cCodParc, nQtdeParc: plano.nQtdeParc },
        Parcelas: plano.parcelas,
      }, { escrita: true });
    },
    validar: async () => { await omie('/servicos/osp/', 'ValidarOS', { nCodOS }); cacheValidar.delete(nCodOS); },
    faturar: async () => {
      esquecerLeituraOS(id);
      const resp = await omie<{ cCodStatus?: string; cDescStatus?: string }>('/servicos/osp/', 'FaturarOS', { nCodOS }, { escrita: true, timeoutMs: 90_000 });
      respostaCrua = JSON.stringify(resp).slice(0, 500);
      return resp;
    },
    esperar: (ms) => new Promise((ok) => setTimeout(ok, ms)),
  }, { forma, aplicarParcelas: true, hojeISO: hojeSaoPaulo(), totalConfirmado: Number(entrada.totalConfirmado) || 0, impostos: camposImpostos });
  esquecerLeituraOS(id);

  // "usar sempre para este cliente": vale mesmo se o faturamento falhar depois (é uma escolha do cadastro)
  if (entrada.impostos?.salvarParaCliente && entrada.impostos.modeloId && os.Cnpj_Cliente) {
    try { await vincularCliente(os.Cnpj_Cliente, entrada.impostos.modeloId, os.Os_Cliente, userName); } catch { /* não derruba o faturamento */ }
  }

  if (r.tipo === 'erro') {
    await liberar('erro', r.mensagem);
    await auditar(id, userName, auth.userId, 'faturar_erro', { erro: r.mensagem, forma });
    await logOS(id, `Faturamento NÃO realizado: ${r.mensagem}`, userName, String(os.Status || ''));
    // quem fechou a janela no meio fica sabendo pelo sino (José, 22/10/2026)
    await notificarQuemFaturou(userName, `OS ${chaveNum(os.Ordem_Omie) || id}: faturamento NÃO realizado`, r.mensagem, `/pos?id=${id}`);
    return { ok: false, status: 400, tipo: 'erro', mensagem: r.mensagem };
  }
  if (r.tipo === 'pendente_omie') {
    await gravarOS(id, { faturando_desde: null, faturamento_status: 'desconhecido', faturamento_erro: r.mensagem }).catch(() => {});
    return { ok: false, status: 409, tipo: 'pendente_omie', mensagem: r.mensagem };
  }
  if (r.tipo === 'desconhecido') {
    // trava continua; status "desconhecido" bloqueia nova tentativa até conferir
    await gravarOS(id, { faturamento_status: 'desconhecido', faturamento_erro: r.mensagem }).catch(() => {});
    await auditar(id, userName, auth.userId, 'faturar_desconhecido', { erro: r.mensagem, forma });
    await logOS(id, `Faturamento sem resposta clara do Omie — conferindo. ${r.mensagem}`, userName, String(os.Status || ''));
    // confere já (às vezes o Omie demora só alguns segundos)
    try { await reconciliarFaturamentoOS(id, { forcar: true }); } catch { /* fica pro agendador */ }
    return { ok: false, status: 202, tipo: 'desconhecido', mensagem: r.mensagem };
  }

  // faturada (ou já estava faturada no Omie desde a abertura da janela)
  const { pecas, concluida } = await posFaturamento(id, {
    userName, userId: auth.userId, nCodOS,
    forma: r.tipo === 'faturada' ? forma : null,
    ppvIds: r.tipo === 'faturada' ? pedidos : [],
    respostaCrua, porFora: r.tipo === 'ja_faturada', pecasDepois: true,
    dataFaturamentoOmie: r.tipo === 'ja_faturada'
      ? await consultar().then((x) => x.InfoCadastro?.dDtFat || null, () => null)
      : null,
  });
  const atual = await lerOS(id).catch(() => null);
  return { ok: true, status: 200, tipo: r.tipo === 'faturada' ? 'faturada' : 'ja_faturada', nfseNumero: atual?.nfse_numero || null, pecas, concluida };
}

async function auditar(id: string, userName: string, userId: string, acao: string, detalhes: Record<string, unknown>) {
  try {
    await logAndNotify({
      userName, sistema: 'pos', acao, entidade: 'ordem_servico', entidadeId: id, entidadeLabel: `OS ${id}`,
      detalhes: { ...detalhes, userId },
      // "desconhecido" quase sempre é o Omie demorando uns minutos depois do "sucesso" (OS-0833, 28/10/2026):
      // aviso calmo; se não faturar mesmo, a conferência avisa "o Omie NÃO faturou"
      notifTitulo: acao === 'faturar' ? `OS ${id} faturada (NFS-e)`
        : acao === 'faturar_desconhecido' ? `OS ${id}: Omie processando o faturamento`
        : `OS ${id}: problema no faturamento`,
      notifDescricao: acao === 'faturar' ? `${userName} faturou a OS ${id} pelo portal.`
        : acao === 'faturar_desconhecido' ? 'O Omie aceitou e está terminando a nota. O portal confere sozinho e avisa quando estiver pronta — não precisa fazer nada.'
        : String(detalhes.erro || ''),
      notifLink: `/pos?id=${id}`,
    });
  } catch { /* auditoria não derruba o faturamento */ }
}

/**
 * Depois que o Omie aceitou: carimba, fatura as peças marcadas, conclui a OS
 * pelo caminho normal (aplicarMudancaFase + alimentação) e tenta a NFS-e.
 */
async function posFaturamento(id: string, ctx: {
  userName: string; userId: string; nCodOS: number; forma: string | null; ppvIds: string[]; respostaCrua: string; porFora: boolean;
  dataFaturamentoOmie?: string | null; // dd/mm/aaaa do InfoCadastro.dDtFat (faturada direto no Omie)
  /** quem clicou em Faturar: responde já e fatura as peças em seguida (as conferências seguem no ritmo delas) */
  pecasDepois?: boolean;
}): Promise<{ pecas: PecaFaturada[]; concluida: boolean }> {
  const os = await lerOS(id);
  const statusAntes = String(os?.Status || '');
  // Só UMA chamada conclui o faturamento. A tela confere a cada 40 s, a janela de notas
  // a cada 20 s, o agendador a cada 10 min e o webhook também: quando o Omie mostrava
  // a OS faturada, todas seguiam e repetiam carimbo, faturamento do PPV, log e aviso
  // (OS-0856: 42 avisos, PPV-0541 com "o Omie recusou" falso). Toma a vez no banco
  // trocando o faturando_desde que ESTA chamada leu; quem chegar depois não acha a
  // mesma linha e sai sem fazer nada.
  if (!os || os.faturado_omie_em) return { pecas: Array.isArray(os?.faturamento_pecas) ? os!.faturamento_pecas! : [], concluida: false };
  let vez = supabase.from(TBL_OS).update({ faturando_desde: new Date().toISOString() })
    .eq('Id_Ordem', id).is('faturado_omie_em', null);
  vez = os.faturando_desde ? vez.eq('faturando_desde', os.faturando_desde) : vez.is('faturando_desde', null);
  const { data: tomou, error: errVez } = await vez.select('Id_Ordem');
  if (errVez) throw new Error(errVez.message);
  if (!tomou?.length) return { pecas: Array.isArray(os.faturamento_pecas) ? os.faturamento_pecas : [], concluida: false };
  // a forma vale a da chamada; sem ela (conferência), a gravada quando clicaram em Faturar
  ctx = { ...ctx, forma: ctx.forma || normalizarPagamento(os.forma_pagamento) };
  await gravarOS(id, {
    faturado_omie_em: dataOmieISO(ctx.dataFaturamentoOmie) || new Date().toISOString(),
    ...(ctx.porFora ? { faturado_por: 'Omie (faturada direto lá)' } : { faturado_por: ctx.userName }),
    ...(ctx.forma ? { forma_pagamento: ctx.forma } : {}),
    faturamento_status: 'nfse_aguardando', faturamento_erro: null, faturando_desde: null, omie_ncodos: ctx.nCodOS,
  });
  await logOS(id, ctx.porFora
    ? 'OS já estava faturada no Omie — portal registrou o faturamento.'
    : `Faturada pelo portal (FaturarOS) — ${ctx.forma}${ctx.respostaCrua ? ` · Omie: ${ctx.respostaCrua}` : ''}`, ctx.userName, statusAntes);

  // 1) peças marcadas — uma de cada vez; falha numa NÃO desfaz a OS
  // 2) conclui pelo caminho normal (log, métricas, PPV, notificações) + alimentação → financeiro,
  //    MAS só quando a OS e TODOS os pedidos de peças estão faturados (regra 13/10/2026)
  const pecasEConcluir = async (): Promise<{ pecas: PecaFaturada[]; concluida: boolean }> => {
    const pecas: PecaFaturada[] = [];
    for (const pid of ctx.ppvIds) pecas.push(await faturarUmPedido(pid, ctx.forma));
    await gravarOS(id, { faturamento_pecas: pecas.length ? pecas : null }).catch(() => {});
    let concluida = false;
    if (!ctx.porFora) {
      concluida = await concluirSeTudoFaturado(id, ctx.userName, 'OS e pedidos de peças faturados');
      if (!concluida) await logOS(id, 'OS faturada — vai para Concluída quando o pedido de peças também for faturado.', ctx.userName, statusAntes);
      await auditar(id, ctx.userName, ctx.userId, 'faturar', { nCodOS: ctx.nCodOS, forma: ctx.forma, pecas, omie: ctx.respostaCrua, concluida });
    }
    return { pecas, concluida };
  };

  let pecas: PecaFaturada[] = [];
  let concluida = false;
  if (ctx.pecasDepois && ctx.ppvIds.length) {
    // Peças DEPOIS da resposta (30/11/2026): cada pedido leva ~10 a 30 s no Omie (forma, CST, validar, faturar,
    // conferir) e a pessoa ficava esperando tudo numa resposta só — passava do tempo e parecia erro.
    // O servidor (Railway) continua rodando depois de responder; a tela acompanha pela marca "emAndamento".
    // Ninguém fatura o mesmo pedido em dobro: a trava por pedido (comTravaPPV) e o faturarPecasPendentes recusam.
    const desde = new Date().toISOString();
    pecas = ctx.ppvIds.map((pid) => ({ id: pid, ok: false, erro: null, emAndamento: true, desde }));
    await gravarOS(id, { faturamento_pecas: pecas }).catch(() => {});
    void medirOmie(pecasEConcluir)
      .then(async ({ resultado, medida }) => {
        await logOS(id, `Omie — pedido(s) de peças da OS (depois da resposta): ${textoMedida(medida)}`, ctx.userName, statusAntes).catch(() => {});
        for (const p of resultado.pecas.filter((x) => !x.ok)) {
          await notificarQuemFaturou(ctx.userName, `NF-e das peças ${p.pedidoOmie || p.id} NÃO saiu`, `${p.erro || 'Falhou no Omie.'} A OS ${id} foi faturada; fature o pedido pelo bloco da OS.`, `/pos?id=${id}`);
        }
      })
      .catch(async (e) => {
        const erro = `o faturamento do pedido parou no meio (${e instanceof Error ? e.message : e}) — confira no Omie e fature de novo`;
        await gravarOS(id, { faturamento_pecas: ctx.ppvIds.map((pid) => ({ id: pid, ok: false, erro })) }).catch(() => {});
        await notificarQuemFaturou(ctx.userName, `OS ${id}: pedido de peças NÃO faturado`, erro, `/pos?id=${id}`);
      });
  } else {
    ({ pecas, concluida } = await pecasEConcluir());
  }

  // 3) NFS-e (uma tentativa rápida; a reconciliação completa depois)
  try { await atualizarNfse(id, ctx.nCodOS); } catch { /* fica pra reconciliação */ }
  return { pecas, concluida };
}

/** "dd/mm/aaaa" do Omie → meio-dia em São Paulo (ISO); null se inválida. */
function dataOmieISO(d: string | null | undefined): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(d || '').trim());
  return m ? `${m[3]}-${m[2]}-${m[1]}T12:00:00-03:00` : null;
}

/**
 * NF-e dos pedidos de peças faturados junto com a OS, para o aviso de "notas prontas".
 * O nº vem do resultado do faturamento; se ainda não estava lá, do pedido no portal e, por fim, do Omie.
 */
async function notasDosPedidos(pecas: PecaFaturada[] | null): Promise<Array<{ id: string; pedido: string; nf: string | null }>> {
  const ok = (pecas || []).filter((p) => p.ok);
  const out: Array<{ id: string; pedido: string; nf: string | null }> = [];
  for (const p of ok) {
    let nf = p.nf || null;
    if (!nf) {
      const { data } = await supabase.from('pedidos').select('nf_numero').eq('id_pedido', p.id).maybeSingle();
      nf = ((data as { nf_numero?: string | null } | null)?.nf_numero) || null;
    }
    if (!nf) {
      try {
        const { obterComunicacaoSefaz } = await import('@/lib/ppv/omie');
        const com = await obterComunicacaoSefaz(p.id, { refresh: true });
        nf = com?.numero || null;
      } catch { /* fica "em autorização" no aviso */ }
    }
    out.push({ id: p.id, pedido: chaveNum(p.pedidoOmie) || p.id, nf: nf ? String(nf).replace(/^0+(?=\d)/, '') : null });
  }
  return out;
}

/** Lê a NFS-e no StatusOS, grava situação/nº e o PDF (se já existir) na OS e na pasta do cliente. */
async function atualizarNfse(id: string, nCodOS: number): Promise<StatusFaturamento> {
  const antes = await lerOS(id).catch(() => null);
  const st = await omie<{ cNumRecibo?: string; ListaRpsNfse?: Array<RpsNfse & { danfe?: string; cUrlNfse?: string }> }>('/servicos/os/', 'StatusOS', { nCodOS, lMsg: true });
  // faturada com RECIBO (OS interna): não há NFS-e para esperar
  if (!(st?.ListaRpsNfse || []).length && Number(st?.cNumRecibo || 0) > 0) {
    await gravarOS(id, { faturamento_status: 'recibo_emitido', faturamento_erro: null });
    await supabase.from(TBL_OS).update({ recibo_numero: String(Number(st.cNumRecibo)) }).eq('Id_Ordem', id).then(() => {}, () => {});
    return 'recibo_emitido';
  }
  const sit = situacaoNfse(st?.ListaRpsNfse);
  // erro de comunicação com a prefeitura: só vira "rejeitada" (e avisa) se o
  // Omie não conseguiu reenviar em 30 min depois do faturamento
  if (sit.transitorio) {
    const desde = new Date(antes?.faturado_omie_em || 0).getTime();
    if (Number.isFinite(desde) && desde > 0 && Date.now() - desde >= 30 * 60_000) {
      sit.status = 'nfse_rejeitada';
      sit.mensagem = `${sit.transitorio} (a prefeitura não respondeu há mais de 30 min)`;
    }
  }
  const upd: Record<string, unknown> = { faturamento_status: sit.status, faturamento_erro: sit.mensagem };
  if (sit.numero) upd.nfse_numero = sit.numero;

  if (sit.status === 'nfse_autorizada' && sit.numero) {
    const os = await lerOS(id);
    const ult = (st.ListaRpsNfse || []).slice(-1)[0];
    const numOS = chaveNum(os?.Ordem_Omie) || String(nCodOS);
    const res = await resolverNfseDaOS(supabase, conta(), { empresa: EMPRESA, num_os: numOS, cod_os: nCodOS }, { numero: sit.numero, url: ult?.danfe || ult?.cUrlNfse || null });
    if (res.link_nf) upd.nfse_link = res.link_nf;
    // espelho da pasta do cliente (mesma tabela que o webhook atualiza)
    const espelho: Record<string, string> = {};
    if (res.num_nf) espelho.num_nf = res.num_nf;
    if (res.link_nf) espelho.link_nf = res.link_nf;
    if (Object.keys(espelho).length) {
      await supabase.from('portal_nt_clientes_os').update(espelho).eq('cod_os', nCodOS).eq('empresa', EMPRESA);
    }
  }
  await gravarOS(id, upd);

  // a nota saiu (ou voltou rejeitada) AGORA → avisa no sino quem faturou
  const virou = antes?.faturamento_status !== sit.status && (sit.status === 'nfse_autorizada' || sit.status === 'nfse_rejeitada');
  if (virou && antes?.faturado_omie_em) {
    const num = chaveNum(antes.Ordem_Omie) || id;
    if (sit.status === 'nfse_autorizada') {
      // um aviso só: a nota da OS E a do pedido de peças vinculado (José, 22/10/2026:
      // "a nota da ordem xxx e do pedido xxx está pronta")
      const pedidos = await notasDosPedidos(antes.faturamento_pecas).catch(() => []);
      const prontos = pedidos.filter((p) => p.nf);
      const titulo = pedidos.length
        ? `A nota da OS ${num} e do pedido ${pedidos.map((p) => p.pedido).join(', ')} ${pedidos.length > 1 ? 'estão prontas' : 'está pronta'}`
        : `A nota da OS ${num} está pronta`;
      const partes = [
        `NFS-e ${sit.numero ? `nº ${sit.numero} ` : ''}(serviço)`,
        ...pedidos.map((p) => (p.nf ? `NF-e nº ${p.nf} (peças, pedido ${p.pedido})` : `NF-e do pedido ${p.pedido} ainda em autorização`)),
      ];
      await notificarQuemFaturou(antes.faturado_por, prontos.length === pedidos.length ? titulo : `A nota da OS ${num} está pronta`,
        `${partes.join(' · ')}. ${antes.Os_Cliente || ''}`.trim(), `/pos?id=${id}`);
    } else {
      await notificarQuemFaturou(antes.faturado_por, `NFS-e da OS ${num} REJEITADA`,
        `${sit.mensagem || 'O sistema nacional recusou a nota.'} Corrija e reenvie pelo Omie.`, `/pos?id=${id}`);
      void avisarTI(`OS ${num}`, 'a NFS-e (rejeitada)', sit.mensagem || 'O sistema nacional recusou a nota.', `/pos?id=${id}`);
    }
  }
  return sit.status;
}

// ---------------------------------------------------------------- reconciliar
/**
 * Põe o portal em dia com o Omie para UMA OS:
 *  - faturamento "desconhecido"/"faturando" com trava vencida → confere no Omie;
 *  - faturada pelo portal com NFS-e pendente → relê a NFS-e;
 *  - faturada DIRETO no Omie → carimba (sem mudar a fase: quem decide é a equipe).
 */
export async function reconciliarFaturamentoOS(id: string, opts: { forcar?: boolean } = {}): Promise<string> {
  const os = await lerOS(id);
  if (!os?.Ordem_Omie) return 'sem Omie';

  if (os.faturado_omie_em) {
    // o portal carimbou "faturada", mas o Omie seguiu com a OS aberta (OS-0822): desfaz
    if (faturamentoFantasma({ faturadoEm: os.faturado_omie_em, faturadoPor: os.faturado_por, status: os.faturamento_status, nfseNumero: os.nfse_numero }, 'aberta')) {
      let r: { nCodOS: number; dados: OSConsultada } | null = null;
      try { r = await resolverOSNoOmie(os); } catch { r = null; }
      if (r && estadoNoOmie(r.dados.Cabecalho, r.dados.InfoCadastro) === 'aberta') return desfazerFaturamentoNaoFeito(os);
    }
    // pedido de peças faturado depois por outro caminho (tela do PPV / direto no Omie): conclui agora
    if (!ehConcluidaOuCancelada(os.Status) && os.faturado_por !== 'Omie (faturada direto lá)') {
      await concluirSeTudoFaturado(id, os.faturado_por || 'Sistema', 'pedido de peças faturado depois da OS');
    }
    if (!statusPendente(os.faturamento_status) && os.faturamento_status !== 'nfse_rejeitada') return 'em dia';
    if (await reciboDaOS(id) && !os.nfse_numero) return 'recibo'; // recibo: não há NFS-e para esperar
    const nCodOS = Number(os.omie_ncodos || 0) || (await resolverOSNoOmie(os)).nCodOS;
    return `nfse: ${await atualizarNfse(id, nCodOS)}`;
  }

  const tentouPeloPortal = os.faturamento_status === 'faturando' || os.faturamento_status === 'desconhecido';
  if (tentouPeloPortal && !opts.forcar && travaAtiva(os.faturando_desde) && os.faturamento_status === 'faturando') return 'faturamento em andamento';

  let r: { nCodOS: number; dados: OSConsultada };
  try { r = await resolverOSNoOmie(os); } catch (e) { return `não achei no Omie: ${e instanceof Error ? e.message : e}`; }
  const est = estadoNoOmie(r.dados.Cabecalho, r.dados.InfoCadastro);

  if (est === 'faturada') {
    if (tentouPeloPortal) {
      // o FaturarOS do portal passou (resposta perdida): conclui como faturamento do portal
      const pend = (Array.isArray(os.faturamento_pecas) ? os.faturamento_pecas : []).filter((p) => !p.ok && !pecaFaturandoAgora(p)).map((p) => p.id);
      await posFaturamento(id, {
        userName: os.faturado_por || 'Sistema', userId: '', nCodOS: r.nCodOS,
        forma: normalizarPagamento(os.forma_pagamento), ppvIds: pend, respostaCrua: 'confirmado pela reconciliação', porFora: false,
      });
      return 'faturada (confirmada)';
    }
    await posFaturamento(id, { userName: 'Sistema', userId: '', nCodOS: r.nCodOS, forma: null, ppvIds: [], respostaCrua: '', porFora: true, dataFaturamentoOmie: r.dados.InfoCadastro?.dDtFat });
    return 'faturada direto no Omie (carimbada)';
  }
  if (tentouPeloPortal) {
    if (est === 'faturando') {
      await gravarOS(id, { faturamento_status: 'desconhecido', faturamento_erro: 'A OS está na etapa de faturamento no Omie, sem nota concluída. Confira no Omie.' });
      return 'etapa 50 no Omie';
    }
    // O Omie pode levar alguns segundos para mostrar a OS faturada: enquanto a
    // trava (10 min) vale, continua "desconhecido" — liberar cedo abriria a porta
    // para um 2º faturamento.
    if (travaAtiva(os.faturando_desde)) return 'aguardando o Omie (trava ativa)';
    // trava vencida e o Omie não registrou nada: libera para tentar de novo
    await gravarOS(id, { faturando_desde: null, faturamento_status: 'erro', faturamento_pecas: null, faturamento_erro: 'O Omie não registrou o faturamento. Pode tentar de novo.' });
    void avisarTI(id, 'a OS (NFS-e)', 'O Omie aceitou o faturamento, mas em 10 minutos a OS continuou aberta lá, sem nota. O portal liberou para faturar de novo.', `/pos?id=${id}`);
    return 'não faturada (liberada)';
  }
  return 'aberta';
}

/**
 * O FaturarOS respondeu "sucesso", o portal carimbou e concluiu, mas a OS segue
 * aberta no Omie e a nota nunca vem (OS-0822, 16/10/2026). Tira o carimbo, volta
 * a OS para Cobrando Cliente (se o portal tinha concluído) e avisa quem faturou.
 * Os pedidos de peças NÃO são mexidos (a NF-e deles é real). Tirar o carimbo
 * exige sql/pos-omie-nao-faturou.sql (a trava do banco protege faturado_omie_em).
 */
async function desfazerFaturamentoNaoFeito(os: LinhaOS): Promise<string> {
  const id = os.Id_Ordem;
  const msg = 'O Omie respondeu que faturou, mas a OS continua aberta lá, sem nota. O portal desfez o "faturada": veja no Omie por que não faturou e fature de novo.';
  // o CHECK de faturamento_status (sql/pos-recibo-status.sql) pode não ter o valor
  // novo: aí a liberação passa pelo 'nfse_cancelada', que a trava também aceita
  try {
    await gravarOS(id, { faturamento_status: 'omie_nao_faturou', faturamento_erro: msg, faturando_desde: null });
  } catch (e) {
    if (!/faturamento_status_chk|check constraint/i.test(e instanceof Error ? e.message : String(e))) throw e;
    await gravarOS(id, { faturamento_status: 'nfse_cancelada', faturamento_erro: msg, faturando_desde: null });
  }
  const voltar = /conclu/i.test(String(os.Status || ''));
  await gravarOS(id, { faturado_omie_em: null, faturado_por: null, nfse_numero: null, nfse_link: null, ...(voltar ? { Status: 'Cobrando Cliente' } : {}) });
  const depois = await lerOS(id);
  if (depois?.faturado_omie_em) {
    // banco sem o SQL novo: a trava manteve o carimbo — ao menos para de procurar a nota
    await gravarOS(id, { faturamento_status: 'erro', faturamento_erro: `${msg} (Falta rodar o sql/pos-omie-nao-faturou.sql para o portal liberar a OS.)` });
    return 'Omie não faturou — falta sql/pos-omie-nao-faturou.sql';
  }
  await gravarOS(id, { faturamento_status: 'erro' });
  await supabase.from(TBL_LOGS_PPO).insert({
    Id_ppo: id,
    Data_Acao: new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' }).format(new Date()),
    Hora_Acao: new Date().toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo' }),
    UsuEmail: 'Sistema', acao: `Faturamento desfeito: ${msg}`,
    Status_Anterior: os.Status, Status_Atual: voltar ? 'Cobrando Cliente' : os.Status, Dias_Na_Fase: 0, Total_Dias_Aberto: 0,
  });
  await notificarQuemFaturou(os.faturado_por, `OS ${id}: o Omie NÃO faturou`, msg, `/pos?id=${id}`);
  return 'Omie não faturou — desfeito';
}

/**
 * Fatura SÓ os pedidos de peças da OS (NF-e) — antes da OS (escolheu "só o
 * pedido") ou depois (pedido que falhou/ficou para depois). Quando a OS e todos
 * os pedidos ficam faturados, a OS vai para Concluída.
 */
/** A forma de pagamento escolhida vale para a OS E para o pedido de peças (José, 14/10/2026):
 *  grava no pedido do Omie as parcelas da mesma forma, sobre o total do pedido. */
type PedidoLido = NonNullable<Awaited<ReturnType<typeof import('@/lib/ppv/omie').resolverContaDoPedido>>>;
type ParcelasPedido = { codigo_parcela: string; qtde_parcelas: number; lista_parcelas?: unknown };

/**
 * Devolve `falha` (texto) ou, quando deu certo, o pedido que leu e as parcelas gravadas — o faturar do
 * pedido usa os dois em vez de procurar o pedido no Omie de novo (30/11/2026). As parcelas vão junto
 * porque o acerto do CST regrava as parcelas do pedido lido (que é de ANTES desta troca).
 */
async function aplicarFormaNoPedido(pid: string, forma: string | null): Promise<{ falha: string | null; jaLido?: PedidoLido; parcelas?: ParcelasPedido }> {
  if (!forma) return { falha: null };
  const { resolverContaDoPedido, omieNaConta } = await import('@/lib/ppv/omie');
  const achado = await resolverContaDoPedido(pid).catch(() => null);
  if (!achado) return { falha: 'pedido não encontrado no Omie' };
  const ped = achado.pedido as { cabecalho?: { codigo_pedido?: number }; total_pedido?: { valor_total_pedido?: number } };
  const total = Number(ped.total_pedido?.valor_total_pedido || 0);
  const plano = parcelasDoPagamento(forma, total, hojeSaoPaulo());
  if (!plano || !ped.cabecalho?.codigo_pedido) return { falha: null, jaLido: achado };
  const aVista = plano.parcelas.length === 1 && plano.parcelas[0].nDias === 0;
  const parcelas: ParcelasPedido = {
    codigo_parcela: aVista ? '000' : '999', qtde_parcelas: plano.parcelas.length,
    ...(aVista ? {} : { lista_parcelas: { parcela: plano.parcelas.map((p) => ({ numero_parcela: p.nParcela, data_vencimento: p.dDtVenc, quantidade_dias: p.nDias, percentual: p.nPercentual, valor: p.nValor })) } }),
  };
  try {
    await omieNaConta(achado.acc, '/produtos/pedido/', 'AlterarPedidoVenda', {
      cabecalho: { codigo_pedido: ped.cabecalho.codigo_pedido, codigo_parcela: parcelas.codigo_parcela, qtde_parcelas: parcelas.qtde_parcelas },
      ...(parcelas.lista_parcelas ? { lista_parcelas: parcelas.lista_parcelas } : {}),
    });
    return { falha: null, jaLido: achado, parcelas };
  } catch (e) { return { falha: `não gravou as parcelas (${e instanceof Error ? e.message : e})` }; }
}

/** Texto do bloqueio quando o pedido tem peça abaixo da tabela/custo sem motivo (null = pode faturar). */
async function pendenciasDoPedido(pid: string): Promise<string | null> {
  try {
    const { buscarPPVPorId } = await import('@/lib/ppv/queries');
    const { pendenciasDePreco } = await import('@/lib/ppv/descontos-server');
    const d = await buscarPPVPorId(pid);
    if (!d || /remessa/i.test(d.tipoPedido || '')) return null;
    const pend = await pendenciasDePreco(d);
    if (!pend.length) return null;
    return `${pend.length} peça(s) abaixo da tabela sem motivo (${pend.map((p) => p.codigo).join(', ')}) — abra o ${pid} e dê o motivo (no preço da peça ou no Desconto) antes de faturar`;
  } catch (e) {
    console.warn(`[faturar OS] ${pid}: conferência de preço falhou: ${e instanceof Error ? e.message : e}`);
    return null;
  }
}

/** Uma peça (pedido) da OS: grava a forma e fatura, lendo o pedido no Omie uma vez só. */
async function faturarUmPedido(pid: string, forma: string | null): Promise<PecaFaturada> {
  const { faturarPPVNoOmie } = await import('@/lib/ppv/omie');
  try {
    // peça abaixo da tabela/custo sem motivo não sai na nota (11/12/2026 — PPV-0555 a R$ 1,00 sem motivo)
    const pend = await pendenciasDoPedido(pid);
    if (pend) return { id: pid, ok: false, erro: pend };
    const f = await aplicarFormaNoPedido(pid, forma);
    if (f.falha) return { id: pid, ok: false, erro: `forma de pagamento: ${f.falha} — o pedido não foi faturado` };
    const r = await faturarPPVNoOmie(pid, { jaLido: f.jaLido, parcelas: f.parcelas });
    // "já faturado" = o pedido JÁ tem NF-e: é sucesso. Antes contava como falha e a OS não ia para
    // Concluída, com "Falta o pedido de peças" na tela (OS-0830/PPV-0517, 21/10/2026)
    return { id: pid, pedidoOmie: r.numeroPedido, ok: !!r.sucesso || !!r.jaFaturado, erro: r.sucesso || r.jaFaturado ? null : (r.erro || 'falhou'), nf: r.nfNumero || null };
  } catch (e) {
    return { id: pid, ok: false, erro: e instanceof Error ? e.message : String(e) };
  }
}

/** Peça marcada "faturando em segundo plano" há mais de 10 min = o servidor caiu no meio: vira falha. */
const PECA_PARADA_MS = 10 * 60_000;
function pecaFaturandoAgora(p: PecaFaturada): boolean {
  return !!p.emAndamento && Date.now() - new Date(p.desde || 0).getTime() < PECA_PARADA_MS;
}
function semPecaParada(lista: PecaFaturada[]): PecaFaturada[] {
  return lista.map((p) => (p.emAndamento && !pecaFaturandoAgora(p)
    ? { id: p.id, pedidoOmie: p.pedidoOmie, ok: false, erro: 'o faturamento do pedido não terminou (o servidor reiniciou no meio?) — confira no Omie e fature de novo' }
    : p));
}

async function faturarPecasPendentesSemPausa(id: string, ppvIds: string[], auth: Autenticado, forma: string | null = null): Promise<{ ok: boolean; mensagem?: string; pecas?: PecaFaturada[]; concluida?: boolean }> {
  if (!podeFaturarPPV(auth)) return { ok: false, mensagem: 'Você não tem permissão para faturar pedidos de peças (PPV).' };
  const os = await lerOS(id);
  if (!os) return { ok: false, mensagem: 'OS não encontrada.' };
  const atuais: PecaFaturada[] = semPecaParada(Array.isArray(os.faturamento_pecas) ? os.faturamento_pecas : []);
  const todos = await ppvsDaOS(os);
  for (const pid of ppvIds) {
    const p = todos.find((x) => x.id === pid);
    if (!p) return { ok: false, mensagem: `O pedido ${pid} não é desta OS.` };
    const fora = motivoPPVFora(p);
    if (fora && fora !== 'já faturado') return { ok: false, mensagem: `O pedido ${pid} não pode ser faturado (${fora}).` };
    // ainda faturando depois da OS (segundo plano): não começa outro por cima
    if (atuais.some((x) => x.id === pid && pecaFaturandoAgora(x))) return { ok: false, mensagem: `O pedido ${pid} ainda está sendo faturado no Omie. Espere um pouco e atualize a tela.` };
  }
  for (const pid of ppvIds) {
    const res = await faturarUmPedido(pid, normalizarPagamento(forma));
    const i = atuais.findIndex((p) => p.id === pid);
    if (i >= 0) atuais[i] = res; else atuais.push(res);
  }
  await gravarOS(id, { faturamento_pecas: atuais });
  const userName = auth.email || 'Sistema';
  await logOS(id, `Pedido(s) de peças faturado(s) pela OS: ${ppvIds.join(', ')}`, userName, String(os.Status || ''));
  // resultado de cada pedido no sino de quem faturou (a NF-e de peças sai na hora)
  for (const r of atuais.filter((x) => ppvIds.includes(x.id))) {
    await notificarQuemFaturou(userName, r.ok ? `NF-e das peças ${r.pedidoOmie ? `(PV ${r.pedidoOmie}) ` : ''}emitida` : `NF-e das peças ${r.id} NÃO saiu`,
      r.ok ? `${r.nf ? `NF-e nº ${r.nf}. ` : ''}OS ${id}.` : `${r.erro || 'Falhou no Omie.'} OS ${id}.`, `/pos?id=${id}`);
  }
  const concluida = await concluirSeTudoFaturado(id, userName, 'OS e pedidos de peças faturados');
  return { ok: true, pecas: atuais, concluida };
}

/** Agendador interno (instrumentation.ts): reconcilia as OS com faturamento pendente. */
export async function rodarReconciliacaoFaturamento(): Promise<string> {
  // NFS-e "aguardando" só nos últimos 7 dias — depois disso fica pro "Conferir" manual
  const seteDias = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const { data, error } = await supabase.from(TBL_OS)
    .select('Id_Ordem')
    .or(`faturamento_status.in.(faturando,desconhecido),and(faturamento_status.eq.nfse_aguardando,faturado_omie_em.gte.${seteDias})`)
    .limit(30);
  if (ehColunaFaltando(error)) return '';
  if (error || !data?.length) return '';
  const out: string[] = [];
  for (const row of data) {
    try { out.push(`${row.Id_Ordem}: ${await reconciliarFaturamentoOS(String(row.Id_Ordem))}`); }
    catch (e) { out.push(`${row.Id_Ordem}: erro ${e instanceof Error ? e.message : e}`); }
    await new Promise((r) => setTimeout(r, 1500));
  }
  return out.join(' · ');
}

/** Webhook do Omie (OS da conta Nova faturada): acha a OS do portal e reconcilia. */
export async function reconciliarPorCodOS(nCodOS: number, cNumOS: string): Promise<void> {
  const chave = chaveNum(cNumOS);
  const filtros = [`omie_ncodos.eq.${Number(nCodOS) || 0}`];
  if (cNumOS) filtros.push(`Ordem_Omie.eq.${cNumOS}`);
  if (chave && chave !== cNumOS) filtros.push(`Ordem_Omie.eq.${chave}`);
  const { data, error } = await supabase.from(TBL_OS).select('Id_Ordem').or(filtros.join(',')).limit(3);
  if (error || !data?.length) return;
  for (const row of data) {
    // a conferência de identidade dentro da reconciliação descarta OS homônima
    try { await reconciliarFaturamentoOS(String(row.Id_Ordem)); } catch { /* agendador tenta de novo */ }
  }
}

// Faturar / atualizar o Omie com os robôs do Omie PARADOS (José, 21/10/2026: "se precisar, para tudo para
// realizar o faturamento") — ver comRobosPausados em src/lib/omie/porta.ts.
// Todo erro de faturamento avisa o T.I. no sino (José, 22/10/2026) — lib/faturamento/alerta-ti.ts.
async function vigiado<T>(doc: string, oque: string, link: string, rodar: () => Promise<T>, erroDe: (r: T) => string | null): Promise<T> {
  try {
    const r = await rodar();
    const e = erroDe(r);
    if (e) void avisarTI(doc, oque, e, link);
    return r;
  } catch (e) {
    void avisarTI(doc, oque, e instanceof Error ? e.message : String(e), link);
    throw e;
  }
}
// "desconhecido"/"pendente_omie" = o Omie aceitou e ainda está processando (OS-0870, 05/11/2026: avisava
// "erro" com a resposta "A NFS-e foi faturada com sucesso"); se não faturar mesmo, a reconciliação avisa
const erroOS = (r: { ok: boolean; tipo?: string; mensagem?: string }) =>
  (!r.ok && !['em_andamento', 'desconhecido', 'pendente_omie'].includes(String(r.tipo)) ? r.mensagem || r.tipo || 'erro' : null);
/**
 * Conta as chamadas ao Omie de UMA tentativa e grava no histórico da OS (30/11/2026), ex.:
 * "Omie — faturar OS: 17 chamadas ao Omie (ConsultarOS 5, AlterarOS 2…) · 0 repetidas recusadas · 3 s esperando · 24 s no total".
 * As peças faturadas depois da resposta têm a linha delas ("depois da resposta").
 */
async function medido<T>(id: string, oque: string, usuario: string, rodar: () => Promise<T>): Promise<T> {
  const { resultado, medida } = await medirOmie(rodar);
  const texto = textoMedida(medida);
  console.info(`[pos/faturar] ${id} ${oque}: ${texto}`);
  if (!medida.chamadas) return resultado; // recusado antes de ir ao Omie: nada a registrar
  const os = await lerOS(id).catch(() => null);
  await logOS(id, `Omie — ${oque}: ${texto}`, usuario || 'Sistema', String(os?.Status || '')).catch(() => {});
  return resultado;
}
export const faturarOSComRecibo: typeof faturarOSComReciboSemPausa = (...a) => vigiado(a[0], 'a OS (recibo)', `/pos?id=${a[0]}`,
  () => medido(a[0], 'faturar OS com recibo', a[2].email || "Sistema", () => comRobosPausados('faturar OS (recibo)', () => faturarOSComReciboSemPausa(...a))), erroOS);
export const faturarOSNoOmie: typeof faturarOSNoOmieSemPausa = (...a) => vigiado(a[0], 'a OS (NFS-e)', `/pos?id=${a[0]}`,
  () => medido(a[0], 'faturar OS', a[2].email || "Sistema", () => comRobosPausados('faturar OS', () => faturarOSNoOmieSemPausa(...a))), erroOS);
export const faturarPecasPendentes: typeof faturarPecasPendentesSemPausa = (...a) => vigiado(a[0], 'as peças da OS', `/pos?id=${a[0]}`,
  () => medido(a[0], 'faturar pedido(s) de peças da OS', a[2].email || "Sistema", () => comRobosPausados('faturar peças da OS', () => faturarPecasPendentesSemPausa(...a))),
  (r) => (!r.ok ? r.mensagem || 'erro' : null)); // erro de cada pedido já avisa pelo faturarPPVNoOmie
