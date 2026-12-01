// Mapa geral dos processos (aba Processos › Mapa geral): cada processo é um cartão no setor dele
// e as setas entre cartões são as passagens REAIS de um módulo para outro (OS que gerou PPV,
// requisição que virou conta a pagar…), contadas pelas ligações gravadas nos registros.
// PURO (client-safe): posições, resumo de cada cartão e contagem das ligações a partir de linhas cruas.
import type { ResumoProcesso } from './mineracao';
import type { ProcessoId } from './catalogo';

export type SetorMapa = 'Comercial' | 'Pós-venda' | 'Financeiro' | 'Estoque' | 'Frota' | 'Geral';

export interface NoMapa { id: ProcessoId; setor: SetorMapa; x: number; y: number }

/** Tamanho do desenho e dos cartões (coordenadas do SVG). */
export const MAPA = { W: 1580, H: 1000, NO_W: 280, NO_H: 112 };

// 4 colunas (x dos cartões 50 · 450 · 850 · 1250); linhas de 190 em 190 a partir de 64.
export const SETORES_MAPA: Array<{ setor: SetorMapa; x: number; y: number; w: number; h: number; cor: string }> = [
  { setor: 'Comercial', x: 20, y: 16, w: 340, h: 770, cor: '#b91c1c' },
  { setor: 'Pós-venda', x: 420, y: 16, w: 340, h: 960, cor: '#0369a1' },
  { setor: 'Financeiro', x: 820, y: 16, w: 340, h: 580, cor: '#15803d' },
  { setor: 'Geral', x: 820, y: 612, w: 340, h: 372, cor: '#6d28d9' },
  { setor: 'Estoque', x: 1220, y: 16, w: 340, h: 580, cor: '#b45309' },
  { setor: 'Frota', x: 1220, y: 612, w: 340, h: 182, cor: '#1e40af' },
];

export const NOS_MAPA: NoMapa[] = [
  { id: 'crm-negocios', setor: 'Comercial', x: 50, y: 64 },
  { id: 'propostas', setor: 'Comercial', x: 50, y: 254 },
  { id: 'sc', setor: 'Comercial', x: 50, y: 444 },
  { id: 'pedidos-maquinas', setor: 'Comercial', x: 50, y: 634 },
  { id: 'orcamentos', setor: 'Pós-venda', x: 450, y: 64 },
  { id: 'os', setor: 'Pós-venda', x: 450, y: 254 },
  { id: 'ppv', setor: 'Pós-venda', x: 450, y: 444 },
  { id: 'garantias', setor: 'Pós-venda', x: 450, y: 634 },
  { id: 'feedbacks', setor: 'Pós-venda', x: 450, y: 824 },
  { id: 'requisicoes', setor: 'Financeiro', x: 850, y: 64 },
  { id: 'financeiro-pagar', setor: 'Financeiro', x: 850, y: 254 },
  { id: 'financeiro-receber', setor: 'Financeiro', x: 850, y: 444 },
  { id: 'tickets', setor: 'Geral', x: 850, y: 660 },
  { id: 'opas', setor: 'Geral', x: 850, y: 850 },
  { id: 'recebimentos', setor: 'Estoque', x: 1250, y: 64 },
  { id: 'pecas-sem-estoque', setor: 'Estoque', x: 1250, y: 254 },
  { id: 'remessas', setor: 'Estoque', x: 1250, y: 444 },
  { id: 'frota-pendencias', setor: 'Frota', x: 1250, y: 660 },
];

/** Nome curto no cartão do mapa (o completo fica no fluxograma). */
export const NOME_NO_MAPA: Record<string, string> = {
  propostas: 'Propostas', sc: 'Solicitação de Compras', 'pedidos-maquinas': 'Pedidos de Máquinas',
  os: 'Ordens de Serviço (OS)', ppv: 'Pedidos de peças (PPV)', garantias: 'Garantias',
  requisicoes: 'Requisições', 'financeiro-pagar': 'Contas a pagar', 'financeiro-receber': 'Cobranças (a receber)',
  tickets: 'Tickets', 'crm-negocios': 'Negócios (CRM de vendas)', orcamentos: 'Orçamentos', feedbacks: 'Atendimentos (CRM pós-venda)',
  opas: 'Ocorrências (Opa)', recebimentos: 'Recebimentos de notas', 'pecas-sem-estoque': 'Peças S/Estoque', remessas: 'Remessas',
  'frota-pendencias': 'Pendências da Frota',
};

export interface ResumoNo {
  id: ProcessoId;
  casos: number;
  emAberto: number;
  /** Fase (não final) com mais casos parados agora. */
  gargalo: { fase: string; parados: number; medianaH: number | null } | null;
  pctVolta: number;
  pctRobo: number;
}

/** Números do cartão a partir do processo minerado. */
export function resumoNo(id: ProcessoId, r: ResumoProcesso, finais: string[]): ResumoNo {
  const abertas = r.fases.filter((f) => !finais.includes(f.fase));
  const emAberto = abertas.reduce((s, f) => s + f.paradosAgora, 0);
  const g = [...abertas].sort((a, b) => b.paradosAgora - a.paradosAgora)[0];
  return {
    id, casos: r.casos, emAberto,
    gargalo: g && g.paradosAgora > 0 ? { fase: g.fase, parados: g.paradosAgora, medianaH: g.medidas >= 3 ? g.medianaH : null } : null,
    pctVolta: r.casos ? r.casosComVolta / r.casos : 0,
    pctRobo: r.pctRobo,
  };
}

export interface ArestaMapa {
  de: ProcessoId;
  para: ProcessoId;
  /** Casos que passaram de um para o outro. */
  n: number;
  /** Frase curta para a seta ("OS que geraram pedido de peças"). */
  rotulo: string;
  /** Como a ligação é contada (aparece ao clicar). */
  como: string;
}

const semZeros = (v: unknown) => String(v ?? '').trim().replace(/^0+/, '');
const preenchido = (v: unknown) => v != null && String(v).trim() !== '' && String(v).trim() !== '0';

/** Linhas cruas que o servidor lê para contar as ligações. */
export interface DadosLigacoes {
  ppv: Array<{ id_pedido: string; Id_Os: string | null; pedido_omie: string | null }>;
  garantias: Array<{ id_ordem: string | null }>;
  requisicoes: Array<{ id: number; ordem_servico: string | null; status: string | null }>;
  contasPagar: Array<{ requisicao_ids: number[] | null }>;
  cobrancas: Array<{ omie_num_os: string | null; omie_num_pedido: string | null }>;
  os: Array<{ Id_Ordem: string; Ordem_Omie: string | null }>;
  pvms: Array<{ id: number; proposta_id: number | null; pedido_omie: string | null }>;
  scs: Array<{ payload: Record<string, unknown> | null }>;
  propostas: Array<{ id: number; id_fabrica_ref: string | null }>;
  vinculosTicketRequisicao: number;
  frotaPendencias?: Array<{ origem: string | null; origem_ref: string | null }>;
  feedbacks?: Array<{ os_ref: string | null }>;
  orcamentos?: Array<{ ordem_servico: string | null }>;
}

/** Conta as passagens entre módulos. Só entram setas com pelo menos 1 caso. */
export function contarLigacoes(d: DadosLigacoes): ArestaMapa[] {
  const out: ArestaMapa[] = [];
  const add = (a: ArestaMapa) => { if (a.n > 0) out.push(a); };

  const osDoPortal = new Set(d.os.map((o) => o.Id_Ordem));
  const osPorOmie = new Set(d.os.map((o) => semZeros(o.Ordem_Omie)).filter(Boolean));
  const ppvComOs = d.ppv.filter((p) => p.Id_Os && osDoPortal.has(String(p.Id_Os).trim()));
  add({ de: 'os', para: 'ppv', n: new Set(ppvComOs.map((p) => p.id_pedido)).size, rotulo: 'pedidos de peças ligados a uma OS', como: 'PPV com o campo "OS" preenchido (pedidos.Id_Os).' });
  add({ de: 'os', para: 'garantias', n: d.garantias.filter((g) => preenchido(g.id_ordem)).length, rotulo: 'garantias abertas a partir de uma OS', como: 'Garantias com a OS de origem (garantias.id_ordem); as "só peças" ficam fora.' });
  const reqAtivas = d.requisicoes.filter((r) => r.status !== 'lixeira');
  add({ de: 'os', para: 'requisicoes', n: reqAtivas.filter((r) => preenchido(r.ordem_servico)).length, rotulo: 'requisições feitas para uma OS', como: 'Requisições com a OS preenchida (fora da lixeira).' });

  const reqIds = new Set(reqAtivas.map((r) => r.id));
  const reqPagas = new Set<number>();
  for (const c of d.contasPagar) for (const id of c.requisicao_ids || []) if (reqIds.has(id)) reqPagas.add(id);
  add({ de: 'requisicoes', para: 'financeiro-pagar', n: reqPagas.size, rotulo: 'requisições que viraram conta a pagar', como: 'Contas a pagar que levam o nº da requisição (finan_pagar.requisicao_ids).' });

  add({ de: 'os', para: 'financeiro-receber', n: d.cobrancas.filter((c) => osPorOmie.has(semZeros(c.omie_num_os))).length, rotulo: 'cobranças de OS faturadas', como: 'Cobranças cujo nº de OS da Omie é de uma OS do portal (Chamado_NF.omie_num_os = Ordem_Omie).' });
  const ppvPorOmie = new Set(d.ppv.map((p) => semZeros(p.pedido_omie)).filter(Boolean));
  const pvmPorOmie = new Set(d.pvms.map((p) => semZeros(p.pedido_omie)).filter(Boolean));
  add({ de: 'ppv', para: 'financeiro-receber', n: d.cobrancas.filter((c) => ppvPorOmie.has(semZeros(c.omie_num_pedido))).length, rotulo: 'cobranças de pedidos de peças', como: 'Cobranças cujo pedido da Omie é de um PPV (Chamado_NF.omie_num_pedido = pedido_omie).' });
  add({ de: 'pedidos-maquinas', para: 'financeiro-receber', n: d.cobrancas.filter((c) => pvmPorOmie.has(semZeros(c.omie_num_pedido))).length, rotulo: 'cobranças de pedidos de máquina', como: 'Cobranças cujo pedido da Omie é de um Pedido de Máquinas.' });

  const propIds = new Set(d.propostas.map((p) => p.id));
  add({ de: 'propostas', para: 'pedidos-maquinas', n: d.pvms.filter((p) => p.proposta_id != null && propIds.has(p.proposta_id)).length, rotulo: 'pedidos de máquina gerados de uma proposta', como: 'Pedidos de Máquinas com a proposta de origem (pedidos_maquinas.proposta_id).' });

  const fabDeProposta = new Set(d.propostas.map((p) => semZeros(p.id_fabrica_ref)).filter(Boolean));
  const pvmIds = new Set(d.pvms.map((p) => p.id));
  let scDeProposta = 0, scParaPvm = 0;
  for (const s of d.scs) {
    const p = s.payload || {};
    if (preenchido(p.pedido_fabrica_id) && fabDeProposta.has(semZeros(p.pedido_fabrica_id))) scDeProposta++;
    if (preenchido(p.pedido_maquina_id) && pvmIds.has(Number(p.pedido_maquina_id))) scParaPvm++;
  }
  add({ de: 'propostas', para: 'sc', n: scDeProposta, rotulo: 'solicitações de compra de um pedido fábrica ligado a proposta', como: 'SC aberta do pedido fábrica que a proposta usa (payload.pedido_fabrica_id = Formulario.id_fabrica_ref).' });
  add({ de: 'sc', para: 'pedidos-maquinas', n: scParaPvm, rotulo: 'solicitações de compra ligadas a um pedido de máquina', como: 'SC com o pedido de venda da máquina escolhido (payload.pedido_maquina_id).' });

  const fp = d.frotaPendencias || [];
  add({ de: 'requisicoes', para: 'frota-pendencias', n: fp.filter((p) => p.origem === 'requisicao' && reqIds.has(Number(p.origem_ref))).length, rotulo: 'pendências de carro abertas por uma requisição de manutenção', como: 'Pendências da frota com origem "requisição" (frota_pendencias.origem_ref = nº da requisição).' });
  add({ de: 'opas', para: 'frota-pendencias', n: fp.filter((p) => p.origem === 'opa').length, rotulo: 'pendências de carro abertas por uma ocorrência (Opa)', como: 'Pendências da frota com origem "opa".' });
  const osNova = new Set(d.os.map((o) => semZeros(o.Ordem_Omie)).filter(Boolean));
  add({ de: 'os', para: 'feedbacks', n: (d.feedbacks || []).filter((f) => { const m = /^NOVA:(\d+)$/i.exec(String(f.os_ref || '').trim()); return !!m && osNova.has(semZeros(m[1])); }).length, rotulo: 'atendimentos de pós-venda depois de uma OS', como: 'Atendimentos do CRM com a OS de origem (feedback_registros.os_ref = nº da OS na Omie).' });
  add({ de: 'orcamentos', para: 'os', n: (d.orcamentos || []).filter((o) => o.ordem_servico && osDoPortal.has(String(o.ordem_servico).trim())).length, rotulo: 'orçamentos ligados a uma OS', como: 'Orçamentos com a OS preenchida (orcamentos.ordem_servico).' });

  add({ de: 'tickets', para: 'requisicoes', n: d.vinculosTicketRequisicao, rotulo: 'tickets ligados a requisições', como: 'Vínculos ticket ↔ requisição (tickets_vinculos).' });
  return out;
}

/** Ponto de saída/chegada da seta entre dois cartões e o caminho (curva) do SVG.
 * `dy0`/`dy1` afastam as pontas quando várias setas saem/chegam no mesmo lado do cartão. */
export function caminhoAresta(a: NoMapa, b: NoMapa, dy0 = 0, dy1 = 0): { d: string; lx: number; ly: number } {
  const { NO_W: w, NO_H: h } = MAPA;
  if (a.x === b.x) {
    // mesma coluna: adjacentes descem pelo meio; pulando um cartão, contorna pela esquerda
    const desce = b.y > a.y;
    const pula = Math.abs(b.y - a.y) > 250;
    if (!pula) {
      const x = a.x + w / 2, y0 = desce ? a.y + h : a.y, y1 = desce ? b.y : b.y + h;
      return { d: `M${x},${y0} L${x},${y1}`, lx: x + 22, ly: (y0 + y1) / 2 + 4 };
    }
    const x0 = a.x, y0 = a.y + h / 2, y1 = b.y + h / 2, bojo = -(24 + 8 * Math.round(Math.abs(b.y - a.y) / 190));
    return { d: `M${x0},${y0} C${x0 + bojo},${y0} ${x0 + bojo},${y1} ${x0},${y1}`, lx: x0 + bojo * 0.75 - 10, ly: (y0 + y1) / 2 };
  }
  const direita = b.x > a.x;
  const x0 = direita ? a.x + w : a.x, x1 = direita ? b.x : b.x + w;
  const y0 = a.y + h / 2 + dy0, y1 = b.y + h / 2 + dy1;
  if (Math.abs(b.x - a.x) > 500) {
    // atravessa a coluna do meio: desce, anda por baixo dos cartões e sobe pelo vão até o lado do cartão
    const yb = Math.max(a.y, b.y) + h + 34;
    const ax = a.x + w / 2, ay = a.y + h;
    const gx = direita ? b.x - 24 : b.x + w + 24, xe = direita ? b.x : b.x + w, ye = b.y + h - 18;
    const s1 = direita ? 1 : -1;
    return {
      d: `M${ax},${ay} Q${ax},${yb} ${ax + s1 * 30},${yb} L${gx - s1 * 30},${yb} Q${gx},${yb} ${gx},${yb - 30} L${gx},${ye + 24} Q${gx},${ye} ${xe},${ye}`,
      lx: (ax + gx) / 2, ly: yb - 6,
    };
  }
  const mx = (x0 + x1) / 2;
  // seta longa (muita diferença de altura): rótulo perto do destino, para não cruzar com outros
  const t = Math.abs(y1 - y0) > 300 ? 0.78 : 0.5;
  const u = 1 - t;
  const bx = u * u * u * x0 + 3 * u * u * t * mx + 3 * u * t * t * mx + t * t * t * x1;
  const by = u * u * u * y0 + 3 * u * u * t * y0 + 3 * u * t * t * y1 + t * t * t * y1;
  return { d: `M${x0},${y0} C${mx},${y0} ${mx},${y1} ${x1},${y1}`, lx: bx, ly: by - 6 };
}

/** Afasta as pontas das setas que saem/chegam no mesmo lado de um cartão (16 px entre elas). */
export function deslocamentos(arestas: Array<{ de: string; para: string }>): Map<string, { dy0: number; dy1: number }> {
  const pos = new Map(NOS_MAPA.map((n) => [n.id as string, n]));
  const lados = new Map<string, string[]>();
  const marca = (k: string, chave: string) => { const l = lados.get(k) || []; l.push(chave); lados.set(k, l); };
  for (const a of arestas) {
    const na = pos.get(a.de), nb = pos.get(a.para);
    if (!na || !nb || na.x === nb.x || Math.abs(nb.x - na.x) > 500) continue;
    const ch = `${a.de}>${a.para}`;
    marca(`s:${a.de}:${nb.x > na.x ? 'd' : 'e'}`, ch);
    marca(`c:${a.para}:${nb.x > na.x ? 'e' : 'd'}`, ch);
  }
  const out = new Map<string, { dy0: number; dy1: number }>();
  for (const a of arestas) out.set(`${a.de}>${a.para}`, { dy0: 0, dy1: 0 });
  for (const [k, l] of lados) {
    // ordena pela altura do outro cartão, para as setas não se cruzarem na ponta
    const outro = (ch: string) => pos.get(k.startsWith('s:') ? ch.split('>')[1] : ch.split('>')[0])!.y;
    l.sort((p, q) => outro(p) - outro(q));
    l.forEach((ch, i) => {
      const d = (i - (l.length - 1) / 2) * 16;
      const o = out.get(ch)!;
      if (k.startsWith('s:')) o.dy0 = d; else o.dy1 = d;
    });
  }
  return out;
}
