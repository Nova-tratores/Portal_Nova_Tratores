// Pedido de Máquinas → Omie (IncluirPedido / FaturarPedidoVenda / CancelarPedidoVenda).
// Reaproveita as peças do PPV (lib/ppv/omie.ts) — cliente, vendedor, conta corrente,
// departamentos, projeto, consulta — mas com as regras de MÁQUINA:
//  - sem o CST 60 forçado (isso é de peça com ICMS-ST);
//  - consumidor final vem do campo do pedido (não fixo em "S");
//  - categoria/cenário escolhidos na tela (sem padrão de peças);
//  - vendedor = o vendedor do pedido (não o técnico);
//  - parcelas exatas do pedido (datas e valores), não "30/60/90".
// Código de integração: "PM-<id_pedido>" (o PPV usa "PV-").
import { supabaseAdmin } from '@/lib/server/supabase-admin';
import {
  buscarNcodCli, buscarNcodVend, contaCorrenteDoPedido, departamentosDoPedido, projetoNaConta,
  consultarPedidoOmie, getAccount, omieNaConta, buscarNFdoPedido,
  type OmieAccount, type OmiePedidoConsulta,
} from '@/lib/ppv/omie';
import { statusOmieErro, descricaoOmie } from '@/lib/ppv/omie-status';
import { hojeSaoPaulo } from '@/lib/pagamento/parcelas';
import { T, ErroPedido, lerCompleto, log, type PedidoMaquina } from './server';
import { parcelasParaOmie, validarParaOmie, totalItens, referenciaPedido, CONTA_PADRAO, planoItensOmie, divergenciaItens, cfopVenda, type DetPortal, type DetOmie } from './regras';
import { comRobosPausados } from '@/lib/omie/porta';
import { portalBase } from '@/lib/portal-url';
import { demosAbertasComProdutos } from '@/lib/remessas/server';
import { mensagemDemoAberta } from '@/lib/remessas/regras';

/** Trava (30/11/2026): máquina do pedido que ainda está numa demonstração aberta (NF de demonstração sem
 *  volta) não fatura — senão a mesma máquina sai duas vezes. A "Venda no cliente" das Remessas emite a
 *  volta simbólica antes, então passa. Erro na leitura também trava (não fatura às cegas). */
async function bloqueioDemonstracao(pedido: PedidoMaquina, itens: Array<{ codigo_produto?: unknown }>): Promise<string> {
  const conta = /castro/i.test(String(pedido.empresa || '')) ? 'castro' : 'nova';
  try {
    return mensagemDemoAberta(await demosAbertasComProdutos(conta, itens.map((i) => (i.codigo_produto as number | string | null) ?? null)));
  } catch (e) {
    console.warn('[pedidos-maquinas] conferir demonstrações:', (e as Error).message);
    return 'Não consegui conferir se a máquina ainda está em demonstração (Remessas). Tente de novo em instantes.';
  }
}

const ETAPA_FATURADO = 60;
const PORTAL = portalBase();
const codInt = (idPedido: string) => `PM-${idPedido}`;

/** Código de integração do envio: depois de uma NF-e cancelada o pedido da Omie fica cancelado com o
 *  código antigo, então o reenvio ganha "-2", "-3"… (contados pelos cancelamentos no histórico). */
async function codIntDoEnvio(p: PedidoMaquina): Promise<string> {
  const { count } = await supabaseAdmin.from(T.logs).select('id', { count: 'exact', head: true })
    .eq('pedido_id', p.id).ilike('acao', 'NF-e%cancelada%');
  return count ? `${codInt(p.id_pedido)}-${count + 1}` : codInt(p.id_pedido);
}

function contaDoPedido(p: PedidoMaquina): OmieAccount {
  return getAccount(p.empresa || 'Nova Tratores');
}

/** Payload do IncluirPedido — exportado para a prévia ("Simular") mostrar o que vai. */
export async function montarPayload(id: number | string, opts: { atualizar?: boolean } = {}): Promise<{ acc: OmieAccount; payload: Record<string, unknown>; avisos: string[]; pedido: PedidoMaquina }> {
  const { pedido, itens, parcelas, vendedor } = await lerCompleto(id);
  const hoje = hojeSaoPaulo();
  // Atualizar um pedido já enviado: a validação é a mesma, menos o "já está na Omie".
  const erros = validarParaOmie({ ...pedido, ...(opts.atualizar ? { pedido_omie: null } : {}), itens, parcelas }, hoje);
  if (!pedido.categoria_pedido) erros.push('Escolha a categoria do pedido (aba Omie).');
  if (erros.length) throw new ErroPedido(422, erros.join(' '), { erros });

  const acc = contaDoPedido(pedido);
  const avisos: string[] = [];
  const nCodCli = pedido.cliente_cod_omie || await buscarNcodCli(String(pedido.cliente_documento), acc);
  const nCodVend = vendedor?.nome ? await buscarNcodVend(vendedor.nome, acc).catch(() => 0) : 0;
  if (!nCodVend) avisos.push(`Vendedor "${vendedor?.nome || '—'}" não achado na Omie (${acc.name}): o pedido vai sem vendedor.`);

  const total = totalItens(itens);
  const parc = parcelasParaOmie(parcelas, total, hoje);
  const cc = await contaCorrenteDoPedido(acc, pedido.conta_corrente || CONTA_PADRAO);
  if (cc.aviso) avisos.push(cc.aviso);
  const depR = await departamentosDoPedido(acc, (pedido.departamentos || []).map((d) => ({ codigo: String(d.codigo), perc: Number(d.perc) || 0 })));
  if (depR.aviso) avisos.push(depR.aviso);
  let nCodProj = 0;
  if (pedido.projeto) {
    try { nCodProj = await projetoNaConta(pedido.projeto, acc, true); } catch (e) { avisos.push(`Projeto não resolvido: ${e instanceof Error ? e.message : e}`); }
  }

  const refs = [referenciaPedido(pedido.id_pedido, pedido.proposta_id), `Portal: ${PORTAL}/propostas?aba=pedidos&pvm=${pedido.id_pedido}`];
  const chassis = itens.map((i) => i.chassi).filter(Boolean);
  if (chassis.length) refs.unshift(`Chassi: ${chassis.join(', ')}`);
  // Vendedor e pagamento também na observação (o vendedor nem sempre é achado no cadastro da Omie)
  if (vendedor?.nome) refs.unshift(`Vendedor: ${vendedor.nome}`);
  // Pedido refeito depois de NF-e cancelada: o pedido anterior, a NF e o motivo vão na observação
  {
    const { data: cancs } = await supabaseAdmin.from(T.logs).select('acao, detalhes, criado_em')
      .eq('pedido_id', pedido.id).ilike('acao', 'NF-e%cancelada%').order('criado_em');
    const vistos = new Set<string>();
    for (const c of (cancs || []) as { acao: string; detalhes: { nf?: string | null; pedido_omie?: string | null; motivo?: string } | null; criado_em: string }[]) {
      const ped = String(c.detalhes?.pedido_omie || '').replace(/^0+/, '');
      if (!ped || vistos.has(ped)) continue;
      vistos.add(ped);
      const quando = new Date(c.criado_em).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
      const nf = c.detalhes?.nf ? `NF-e ${c.detalhes.nf} ` : 'NF-e ';
      refs.push(`Substitui o pedido ${ped} (${nf}cancelada em ${quando}${c.detalhes?.motivo ? `: ${String(c.detalhes.motivo).slice(0, 150)}` : ''})`);
    }
  }
  const pg = parcelas.filter((x) => Number(x.valor) > 0);
  if (pg.length) {
    const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    const dt = (iso: string) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '');
    refs.push(`Pagamento: ${pg.map((x) => `${dt(x.vencimento)} ${brl(Number(x.valor))}${x.meio ? ` (${x.meio})` : ''}`).join(' · ')}`.slice(0, 600));
  }
  const obs = [pedido.dados_nf, refs.join('\n')].filter(Boolean).join('\n\n');
  const vencimentos = parcelas.map((p) => p.vencimento).filter(Boolean).sort();
  const previsao = pedido.previsao_faturamento || hoje;

  const det = itens.map((it, i) => ({
    ide: { codigo_item_integracao: `${pedido.id_pedido}-${i + 1}` },
    produto: {
      codigo_produto: Number(it.codigo_produto),
      quantidade: Number(it.qtde),
      valor_unitario: Number(it.preco),
      ...(Number(it.desconto) > 0 ? { tipo_desconto: 'V', valor_desconto: Number(it.desconto) } : {}),
    },
    ...(it.chassi ? { inf_adic: { dados_adicionais_item: `Chassi ${it.chassi}`.slice(0, 500) } } : {}),
  }));

  const payload: Record<string, unknown> = {
    cabecalho: {
      codigo_pedido_integracao: await codIntDoEnvio(pedido),
      codigo_cliente: nCodCli,
      data_previsao: `${previsao.slice(8, 10)}/${previsao.slice(5, 7)}/${previsao.slice(0, 4)}`,
      etapa: '10',
      quantidade_itens: det.length,
      codigo_parcela: parc.codigo_parcela,
      qtde_parcelas: parc.qtde_parcelas,
      ...(pedido.cenario_fiscal ? { codigo_cenario_impostos: pedido.cenario_fiscal } : {}),
    },
    informacoes_adicionais: {
      codigo_categoria: pedido.categoria_pedido,
      codigo_conta_corrente: cc.codigo,
      ...(nCodVend ? { codVend: nCodVend } : {}),
      numero_pedido_cliente: pedido.proposta_id ? `PROP ${pedido.proposta_id}` : pedido.id_pedido,
      consumidor_final: pedido.consumo_final ? 'S' : 'N',
      ...(pedido.contato ? { contato: pedido.contato } : {}),
      ...(nCodProj ? { codProj: nCodProj } : {}),
    },
    observacoes: { obs_venda: obs },
    det,
    ...(parc.lista_parcelas ? { lista_parcelas: parc.lista_parcelas } : {}),
    ...(depR.deps.length
      ? { departamentos: depR.deps.map((d) => ({ cCodDepto: String(d.codigo), nPerc: d.perc, nValor: Math.round(total * d.perc) / 100, nValorFixo: 'N' })) }
      : {}),
  };
  if (vencimentos.length && vencimentos[0] < hoje) avisos.push('Há parcela com data no passado.');
  return { acc, payload, avisos, pedido };
}

/** Envia o pedido à Omie (etapa 10). Idempotente: "já cadastrado" adota o que está lá. */
export async function enviarPedidoMaquina(id: number | string, usuario: string) {
  const { acc, payload, avisos, pedido } = await montarPayload(id);
  if (pedido.pedido_omie) throw new ErroPedido(409, `Já enviado (nº ${pedido.pedido_omie}).`);

  let resp: { numero_pedido?: string; codigo_pedido?: number };
  try {
    resp = await omieNaConta<{ numero_pedido?: string; codigo_pedido?: number }>(acc, '/produtos/pedido/', 'IncluirPedido', payload);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (!/j[aá]\s+cadastrad|Client-10[23]\b/i.test(msg) && !(e as { incerto?: boolean })?.incerto) throw new ErroPedido(502, `A Omie recusou: ${msg}`);
    const codEnvio = String((payload.cabecalho as { codigo_pedido_integracao: string }).codigo_pedido_integracao);
    const ja = await consultarPedidoOmie(codEnvio, acc);
    if (!ja?.cabecalho?.codigo_pedido) throw new ErroPedido(502, `A Omie respondeu "${msg}" e o pedido não foi achado. Confira na Omie antes de enviar de novo.`);
    if (Number(ja.cabecalho.codigo_cliente) !== Number((payload.cabecalho as { codigo_cliente: number }).codigo_cliente)) {
      throw new ErroPedido(409, `Já existe na Omie o pedido ${codEnvio} de OUTRO cliente. Confira na Omie.`);
    }
    resp = { numero_pedido: ja.cabecalho.numero_pedido, codigo_pedido: ja.cabecalho.codigo_pedido };
  }
  const numero = String(resp.numero_pedido || resp.codigo_pedido || '').trim();
  const { error } = await supabaseAdmin.from(T.pedidos).update({
    pedido_omie: numero, omie_codigo_pedido: resp.codigo_pedido || null, enviado_omie_em: new Date().toISOString(),
    empresa: acc.name, status: 'enviado_omie',
  }).eq('id', pedido.id);
  if (error) throw error;
  await log(pedido.id, `Enviado à Omie — pedido nº ${numero} (${acc.name})`, usuario, { avisos });
  return { numero, empresa: acc.name, avisos };
}

async function achar(pedido: PedidoMaquina): Promise<{ acc: OmieAccount; ped: OmiePedidoConsulta }> {
  const acc = contaDoPedido(pedido);
  const chave = pedido.omie_codigo_pedido ? { codigo_pedido: pedido.omie_codigo_pedido } : codInt(pedido.id_pedido);
  const ped = await consultarPedidoOmie(chave, acc);
  if (!ped?.cabecalho?.codigo_pedido) throw new ErroPedido(404, `Pedido não encontrado na Omie (${acc.name}).`);
  return { acc, ped };
}

/** Pedido já na Omie e alterado no portal: deixa o pedido da Omie igual (AlterarPedidoVenda). */
async function atualizarNaOmieSemPausa(id: number | string, usuario: string) {
  const { acc, payload, avisos, pedido } = await montarPayload(id, { atualizar: true });
  if (!pedido.pedido_omie) throw new ErroPedido(409, 'O pedido ainda não foi enviado à Omie.');
  if (pedido.faturado_omie_em || pedido.status === 'faturado') throw new ErroPedido(409, 'Pedido faturado não pode ser alterado.');
  if (pedido.status === 'cancelado') throw new ErroPedido(409, 'Pedido cancelado.');
  const { ped } = await achar(pedido);
  if (Number(ped.cabecalho?.etapa || 0) >= ETAPA_FATURADO) throw new ErroPedido(409, 'Na Omie o pedido já está na etapa de faturamento.');
  let uf = '';
  try {
    const c = await omieNaConta<{ estado?: string }>(acc, '/geral/clientes/', 'ConsultarCliente', { codigo_cliente_omie: Number((payload.cabecalho as { codigo_cliente: number }).codigo_cliente) });
    uf = String(c?.estado || '');
  } catch { /* sem a UF: SP (a loja) */ }
  const det = planoItensOmie(payload.det as DetPortal[], (ped.det || []) as DetOmie[], pedido.id_pedido, Date.now().toString(36), cfopVenda(uf));
  const cab: Record<string, unknown> = { ...(payload.cabecalho as Record<string, unknown>), codigo_pedido: ped.cabecalho?.codigo_pedido };
  delete cab.codigo_pedido_integracao; delete cab.etapa; delete cab.quantidade_itens;
  const r = await omieNaConta<Record<string, unknown>>(acc, '/produtos/pedido/', 'AlterarPedidoVenda', { ...payload, cabecalho: cab, det });
  if (statusOmieErro(r)) throw new ErroPedido(422, `A Omie recusou a atualização: ${descricaoOmie(r)}`);
  const relido = await consultarPedidoOmie({ codigo_pedido: ped.cabecalho?.codigo_pedido }, acc).catch(() => null);
  const { itens } = await lerCompleto(id);
  const diverge = relido ? divergenciaItens(itens.map((i) => ({ codigo_produto: i.codigo_produto ? Number(i.codigo_produto) : null, qtde: Number(i.qtde) })), (relido.det || []) as DetOmie[]) : [];
  await log(pedido.id, `Pedido atualizado na Omie (nº ${pedido.pedido_omie})${diverge.length ? ' — ainda diferente: ' + diverge.join(' ') : ''}`, usuario, { avisos, itens: det.map((d) => (d as { produto?: unknown; ide?: unknown })) });
  if (diverge.length) throw new ErroPedido(409, `A Omie aceitou, mas o pedido lá continua diferente. ${diverge.join(' ')}`);
  return { numero: pedido.pedido_omie, avisos };
}
export const atualizarNaOmie = (id: number | string, usuario: string) =>
  comRobosPausados('atualizar pedido de máquina na Omie', () => atualizarNaOmieSemPausa(id, usuario));

export async function simularFaturamento(id: number | string) {
  const { pedido, itens } = await lerCompleto(id);
  if (!pedido.pedido_omie) throw new ErroPedido(409, 'Envie o pedido à Omie antes de faturar.');
  const { acc, ped } = await achar(pedido);
  const totalOmie = Number(ped.total_pedido?.valor_total_pedido || 0);
  const totalPortal = totalItens(itens);
  const divergeItens = divergenciaItens(itens.map((i) => ({ codigo_produto: i.codigo_produto ? Number(i.codigo_produto) : null, qtde: Number(i.qtde) })), (ped.det || []) as DetOmie[]);
  const jaFat = Number(ped.cabecalho?.etapa || 0) >= ETAPA_FATURADO;
  const demo = jaFat ? '' : await bloqueioDemonstracao(pedido, itens);
  const bloqueio = [divergeItens.length ? `Os produtos do pedido na Omie estão diferentes do portal. Clique em "Atualizar na Omie" antes de faturar. ${divergeItens.join(' ')}` : '', demo].filter(Boolean).join(' ');
  return {
    ...(bloqueio ? { bloqueio } : {}),
    demonstracaoAberta: demo || null,
    empresa: acc.name,
    numero: ped.cabecalho?.numero_pedido,
    etapa: ped.cabecalho?.etapa,
    jaFaturado: Number(ped.cabecalho?.etapa || 0) >= ETAPA_FATURADO,
    totalOmie, totalPortal,
    diverge: Math.round(totalOmie * 100) !== Math.round(totalPortal * 100),
    itens: (ped.det || []).map((d) => ({ descricao: d.produto?.descricao, quantidade: d.produto?.quantidade, valor: d.produto?.valor_total })),
  };
}

/** Fatura (emite a NF-e). Trava por lease de 10 min; nunca refatura às cegas. */
export async function faturarPedidoMaquina(id: number | string, usuario: string) {
  const { pedido } = await lerCompleto(id);
  if (pedido.faturado_omie_em) throw new ErroPedido(409, 'Pedido já faturado.');
  if (!pedido.pedido_omie) throw new ErroPedido(409, 'Envie o pedido à Omie antes de faturar.');

  const limite = new Date(Date.now() - 10 * 60_000).toISOString();
  const { data: travou } = await supabaseAdmin.from(T.pedidos)
    .update({ faturando_desde: new Date().toISOString() })
    .eq('id', pedido.id).is('faturado_omie_em', null)
    .or(`faturando_desde.is.null,faturando_desde.lt.${limite}`)
    .select('id');
  if (!travou?.length) throw new ErroPedido(409, 'Outro faturamento deste pedido está em andamento. Espere alguns minutos.');

  const soltar = () => supabaseAdmin.from(T.pedidos).update({ faturando_desde: null }).eq('id', pedido.id);
  try {
    const { acc, ped } = await achar(pedido);
    const nCodPed = Number(ped.cabecalho?.codigo_pedido);
    if (Number(ped.cabecalho?.etapa || 0) < ETAPA_FATURADO) {
      const { itens } = await lerCompleto(id);
      const dif = divergenciaItens(itens.map((i) => ({ codigo_produto: i.codigo_produto ? Number(i.codigo_produto) : null, qtde: Number(i.qtde) })), (ped.det || []) as DetOmie[]);
      if (dif.length) throw new ErroPedido(409, `Os produtos do pedido na Omie estão diferentes do portal. Clique em "Atualizar na Omie" antes de faturar. ${dif.join(' ')}`);
      const demo = await bloqueioDemonstracao(pedido, itens);
      if (demo) {
        await log(pedido.id, 'Faturamento travado: máquina ainda em demonstração', usuario, { motivo: demo });
        throw new ErroPedido(409, demo);
      }
    }
    const marcar = async (nf?: string) => {
      await supabaseAdmin.from(T.pedidos).update({
        faturado_omie_em: new Date().toISOString(), faturado_por: usuario, status: 'faturado', faturando_desde: null,
        ...(nf ? { nf_numero: nf } : {}),
      }).eq('id', pedido.id);
      await log(pedido.id, `Faturado na Omie${nf ? ` — NF-e ${nf}` : ' (NF-e em autorização)'}`, usuario);
    };
    const nfDe = async () => {
      const nf = await buscarNFdoPedido(acc, nCodPed, Number(ped.cabecalho?.codigo_cliente) || undefined);
      const n = String(((nf?.ide || {}) as { nNF?: string }).nNF || '').replace(/^0+/, '');
      return n || undefined;
    };

    if (Number(ped.cabecalho?.etapa || 0) >= ETAPA_FATURADO) {
      const nf = await nfDe();
      if (!nf) throw new ErroPedido(409, 'O pedido já está na etapa de faturamento na Omie, mas sem NF-e autorizada. Veja o erro fiscal na Omie.');
      await marcar(nf);
      return { jaFaturado: true, nf };
    }

    const v = await omieNaConta<Record<string, unknown>>(acc, '/produtos/pedidovendafat/', 'ValidarPedidoVenda', { nCodPed }).catch(() => null);
    if (v && statusOmieErro(v)) throw new ErroPedido(422, `A Omie não deixa faturar: ${descricaoOmie(v)}`);

    try {
      const r = await omieNaConta<Record<string, unknown>>(acc, '/produtos/pedidovendafat/', 'FaturarPedidoVenda',
        { nCodPed, cCodIntPed: String(ped.cabecalho?.codigo_pedido_integracao || codInt(pedido.id_pedido)) });
      if (statusOmieErro(r)) throw new ErroPedido(422, `A Omie recusou o faturamento: ${descricaoOmie(r)}`);
    } catch (e) {
      if (e instanceof ErroPedido) throw e;
      const msg = e instanceof Error ? e.message : String(e);
      if (!/sem resposta|incert|AbortError|timeout/i.test(msg)) throw new ErroPedido(422, `A Omie recusou o faturamento: ${msg}`);
      // sem resposta: confere antes de dizer qualquer coisa
    }

    let confirmado = false;
    const chaves: Record<string, unknown>[] = [{ numero_pedido: String(ped.cabecalho?.numero_pedido || '') }, { codigo_pedido: nCodPed }, { codigo_pedido_integracao: String(ped.cabecalho?.codigo_pedido_integracao || codInt(pedido.id_pedido)) }];
    for (const [i, ms] of [2000, 5000, 9000].entries()) {
      await new Promise((ok) => setTimeout(ok, ms));
      const d = await consultarPedidoOmie(chaves[i], acc).catch(() => null);
      const info = (d as unknown as { infoCadastro?: { faturado?: string } } | null)?.infoCadastro;
      if (d && (Number(d.cabecalho?.etapa || 0) >= ETAPA_FATURADO || info?.faturado === 'S')) { confirmado = true; break; }
    }
    if (!confirmado) {
      await soltar();
      await log(pedido.id, 'FaturarPedidoVenda enviado, mas o pedido ainda não aparece faturado na Omie', usuario);
      return { pendente: true, erro: 'A Omie ainda não mostra o pedido faturado. NÃO fature de novo agora: confira na Omie em alguns minutos.' };
    }
    const nf = await nfDe();
    await marcar(nf);
    return { nf, aguardandoSefaz: !nf };
  } catch (e) {
    await soltar();
    throw e;
  }
}

export async function cancelarPedidoMaquina(id: number | string, motivo: string, usuario: string) {
  const { pedido } = await lerCompleto(id);
  if (pedido.faturado_omie_em) throw new ErroPedido(409, 'Pedido faturado: cancele a NF-e na Omie.');
  if (!motivo.trim()) throw new ErroPedido(400, 'Informe o motivo.');
  if (pedido.pedido_omie) {
    const { acc, ped } = await achar(pedido);
    const r = await omieNaConta<Record<string, unknown>>(acc, '/produtos/pedidovendafat/', 'CancelarPedidoVenda', { nCodPed: Number(ped.cabecalho?.codigo_pedido) });
    if (statusOmieErro(r)) throw new ErroPedido(422, `A Omie não cancelou: ${descricaoOmie(r)}`);
  }
  await supabaseAdmin.from(T.pedidos).update({ status: 'cancelado', motivo_cancelamento: motivo.slice(0, 500) }).eq('id', pedido.id);
  await log(pedido.id, `Cancelado${pedido.pedido_omie ? ` (pedido Omie ${pedido.pedido_omie} cancelado)` : ''}: ${motivo}`, usuario);
  return { ok: true };
}

/**
 * NF-e emitida errada: cancela pela Omie (CancelarPedidoVenda) dentro das 24 h da SEFAZ e DESTRAVA o pedido
 * no portal (volta para "Em montagem", sem pedido Omie) para corrigir e enviar/faturar de novo.
 * Se a Omie recusar, a pessoa cancela a nota na Omie e usa o mesmo botão: o portal só confere e destrava.
 */
export async function cancelarNfePedidoMaquina(id: number | string, motivo: string, usuario: string, opts: { soConferir?: boolean } = {}) {
  const { pedido } = await lerCompleto(id);
  if (!pedido.faturado_omie_em && !pedido.nf_numero) throw new ErroPedido(409, 'Este pedido não tem NF-e emitida.');
  if (pedido.status === 'cancelado') throw new ErroPedido(409, 'Pedido cancelado.');
  if (!motivo.trim()) throw new ErroPedido(400, 'Informe o motivo do cancelamento.');
  const { acc, ped } = await achar(pedido);
  const nCodPed = Number(ped.cabecalho?.codigo_pedido);
  const cancelado = (d: unknown) => (d as { infoCadastro?: { cancelado?: string } } | null)?.infoCadastro?.cancelado === 'S';
  // A Omie NÃO cancela pela API pedido faturado ("já foi faturado"): a nota é cancelada na tela da Omie.
  // Lá o pedido pode não ficar "cancelado" — então vale também a NF-e com data de cancelamento (ide.dCan).
  const nfCancelada = async () => {
    const nf = await buscarNFdoPedido(acc, nCodPed, Number(ped.cabecalho?.codigo_cliente) || undefined,
      (pedido.faturado_omie_em || new Date().toISOString()).slice(0, 10)).catch(() => null);
    return !!String(((nf?.ide || {}) as { dCan?: string }).dCan || '').trim();
  };
  let ok = cancelado(ped) || await nfCancelada();
  let pedidoAgora = false;
  if (!ok && opts.soConferir) return { naoCancelada: true as const };
  if (!ok) {
    const horas = pedido.faturado_omie_em ? (Date.now() - Date.parse(pedido.faturado_omie_em)) / 3_600_000 : 0;
    if (horas > 24) {
      throw new ErroPedido(409, 'Já passaram 24 horas da emissão: a SEFAZ não deixa mais cancelar. O caminho é uma nota de devolução (fale com o fiscal).');
    }
    const r = await omieNaConta<Record<string, unknown>>(acc, '/produtos/pedidovendafat/', 'CancelarPedidoVenda', { nCodPed });
    if (statusOmieErro(r)) {
      throw new ErroPedido(422, `A Omie não cancela pela API pedido já faturado (${descricaoOmie(r)}). Cancele a NF-e ${pedido.nf_numero || ''} na tela da Omie e clique de novo neste botão: o portal confere que a nota foi cancelada e libera o pedido.`);
    }
    pedidoAgora = true;
    for (const ms of [2000, 5000, 9000]) {
      await new Promise((f) => setTimeout(f, ms));
      if (cancelado(await consultarPedidoOmie({ codigo_pedido: nCodPed }, acc).catch(() => null)) || await nfCancelada()) { ok = true; break; }
    }
  }
  if (!ok) {
    await log(pedido.id, 'Pedido de cancelamento da NF-e enviado à Omie, mas ela ainda não mostra cancelado', usuario, { motivo });
    return { pendente: true, erro: 'A Omie recebeu o cancelamento, mas ainda não mostra o pedido cancelado. Confira na Omie em alguns minutos e clique de novo.' };
  }
  // Nota cancelada na tela da Omie pode deixar o pedido 7953 aberto ("a faturar"): cancela também,
  // senão sobraria um pedido antigo que alguém poderia faturar por engano (o reenvio cria outro).
  let avisoPedido = '';
  const agora = await consultarPedidoOmie({ codigo_pedido: nCodPed }, acc).catch(() => null);
  if (agora && !cancelado(agora)) {
    const r2 = await omieNaConta<Record<string, unknown>>(acc, '/produtos/pedidovendafat/', 'CancelarPedidoVenda', { nCodPed }).catch((e) => ({ cCodStatus: '1', cDescStatus: (e as Error).message }));
    if (statusOmieErro(r2)) avisoPedido = `A NF-e está cancelada, mas o pedido ${pedido.pedido_omie} continua aberto na Omie (${descricaoOmie(r2)}): cancele-o lá para não faturar por engano.`;
  }
  const nf = pedido.nf_numero;
  const { error } = await supabaseAdmin.from(T.pedidos).update({
    status: 'em_montagem', pedido_omie: null, omie_codigo_pedido: null, enviado_omie_em: null,
    faturado_omie_em: null, faturado_por: null, nf_numero: null, faturando_desde: null,
  }).eq('id', pedido.id);
  if (error) throw error;
  // a trava do banco (tg_pedidos_maquinas_faturado) segura o vínculo se a migration nova faltar
  const { data: depois } = await supabaseAdmin.from(T.pedidos).select('pedido_omie').eq('id', pedido.id).single();
  if ((depois as { pedido_omie: string | null } | null)?.pedido_omie) {
    throw new ErroPedido(503, 'A NF-e está cancelada na Omie, mas o banco ainda segura o pedido antigo: falta aplicar sql/pedidos-maquinas-cancelar-nfe.sql.');
  }
  {
    const conta = /castro/i.test(pedido.empresa || '') ? 'CASTRO' : 'NOVA';
    await supabaseAdmin.from('notas_fiscais_docs').update({ cancelada: true }).eq('conta_omie', conta).eq('tipo', 'saida_produto').eq('pedido_cod', nCodPed);
    if (nf) await supabaseAdmin.from('notas_fiscais_docs').update({ cancelada: true }).eq('conta_omie', conta).eq('tipo', 'saida_produto').eq('numero', String(nf).replace(/^0+/, ''));
  }
  await log(pedido.id, `NF-e ${nf || ''} cancelada (pedido Omie ${pedido.pedido_omie} cancelado${pedidoAgora ? ' pelo portal' : ' na Omie'}): ${motivo}`, usuario,
    { nf, pedido_omie: pedido.pedido_omie, motivo, avisoPedido: avisoPedido || undefined });
  return { ok: true, nf, aviso: avisoPedido || undefined };
}

/** Ao abrir um pedido faturado: se a NF-e foi cancelada DIRETO na Omie, libera o pedido sozinho
 *  (mesmo caminho do botão Cancelar NF-e). No máximo uma consulta a cada 2 min por pedido. */
const conferidoEm = new Map<number, number>();
export async function conferirCancelamentoNaOmie(pedido: PedidoMaquina): Promise<boolean> {
  if (pedido.status !== 'faturado' || !pedido.omie_codigo_pedido) return false;
  const ult = conferidoEm.get(pedido.id) || 0;
  if (Date.now() - ult < 2 * 60_000) return false;
  conferidoEm.set(pedido.id, Date.now());
  try {
    const r = await cancelarNfePedidoMaquina(pedido.id, 'NF-e cancelada direto na Omie', 'Portal (conferência com a Omie)', { soConferir: true });
    return !!(r as { ok?: boolean }).ok;
  } catch (e) {
    console.error(`[pedidos-maquinas] conferir cancelamento ${pedido.id_pedido}: ${(e as Error).message}`);
    return false;
  }
}

/** Faturado com a NF-e "em autorização" (a SEFAZ respondeu depois): ao abrir o pedido, busca o número
 *  na Omie e completa. No máximo uma consulta a cada 2 min por pedido (mesmo controle da conferência). */
const nfConferidaEm = new Map<number, number>();
export async function completarNfPendente(pedido: PedidoMaquina): Promise<string | null> {
  if (pedido.status !== 'faturado' || pedido.nf_numero || !pedido.omie_codigo_pedido) return null;
  if (Date.now() - (nfConferidaEm.get(pedido.id) || 0) < 2 * 60_000) return null;
  nfConferidaEm.set(pedido.id, Date.now());
  try {
    const acc = contaDoPedido(pedido);
    const nf = await buscarNFdoPedido(acc, Number(pedido.omie_codigo_pedido), pedido.cliente_cod_omie || undefined,
      (pedido.faturado_omie_em || new Date().toISOString()).slice(0, 10));
    const ide = (nf?.ide || {}) as { nNF?: string; dCan?: string };
    const n = String(ide.nNF || '').replace(/^0+/, '');
    if (!n || String(ide.dCan || '').trim()) return null;
    await supabaseAdmin.from(T.pedidos).update({ nf_numero: n }).eq('id', pedido.id).is('nf_numero', null);
    await log(pedido.id, `NF-e ${n} autorizada (número buscado na Omie)`, 'Portal (conferência com a Omie)');
    return n;
  } catch (e) {
    console.error(`[pedidos-maquinas] completar NF ${pedido.id_pedido}: ${(e as Error).message}`);
    return null;
  }
}
