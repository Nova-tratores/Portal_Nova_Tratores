// Cartão enxuto das Requisições (07/12/2026): UMA pendência por cartão, a mais importante.
// PURO (sem banco, sem React). A tela só desenha o que sai daqui.
//
// Ordem (a primeira que bater ganha):
//   autorização do Diretor (trava tudo) > falta valor (R$ 0,00) > sem fornecedor
//   > falta NF (ou "nota achada no Omie") > falta anexo > a cobrar do cliente
// Regras de "o que falta" iguais às de lembretes.ts (alimentação não precisa de fornecedor;
// boleto não é comprovante). Não muda nenhuma regra de fase: é só leitura.
import { CAMPOS_COMPROVANTE, ehAlimentacao, temComprovante, valorReq, type ReqLembrete } from './lembretes';

export type ChavePendencia =
  | 'pedir_autorizacao' | 'esperando_diretor' | 'nao_autorizada'
  | 'falta_valor' | 'sem_fornecedor' | 'nota_achada' | 'falta_nf' | 'falta_anexo' | 'a_cobrar';

export interface Pendencia { chave: ChavePendencia; texto: string; cor: string; icone: string }

/** Tipos que normalmente fecham com recibo/comprovante, não com nota fiscal. */
const TIPOS_DE_RECIBO = ['alimenta', 'pedágio', 'pedagio', 'hospedagem', 'remunera'];
const ehDeRecibo = (r: ReqLembrete) => TIPOS_DE_RECIBO.some((t) => String(r.tipo || '').toLowerCase().startsWith(t));
const preenchido = (v: unknown) => v != null && String(v).trim() !== '' && String(v).trim() !== 'null';
const temNotaFiscal = (r: ReqLembrete) => CAMPOS_COMPROVANTE.some((c) => c !== 'recibo_fornecedor' && preenchido(r[c]));

export function pendenciaPrincipal(r: ReqLembrete, opts: { notaAchada?: boolean; aCobrar?: boolean } = {}): Pendencia | null {
  const st = String(r.status || '').toLowerCase();
  if (st === 'lixeira') return null;
  const aut = String(r.autorizacao_status || '');
  if (aut === 'falta_pedir') return { chave: 'pedir_autorizacao', texto: 'pedir autorização', cor: '#D97706', icone: 'fa-stamp' };
  if (aut === 'aguardando') return { chave: 'esperando_diretor', texto: 'esperando o Diretor', cor: '#DC2626', icone: 'fa-stamp' };
  if (aut === 'recusada' || st === 'recusada') return { chave: 'nao_autorizada', texto: 'não autorizada', cor: '#7F1D1D', icone: 'fa-ban' };

  const v = valorReq(r.valor_despeza);
  if (!(v != null && v > 0)) return { chave: 'falta_valor', texto: 'falta valor', cor: '#DC2626', icone: 'fa-circle-exclamation' };
  if (!ehAlimentacao(r) && !preenchido(r.fornecedor)) return { chave: 'sem_fornecedor', texto: 'sem fornecedor', cor: '#2563EB', icone: 'fa-store-slash' };

  if (ehDeRecibo(r)) {
    if (!temComprovante(r)) return { chave: 'falta_anexo', texto: 'falta anexo', cor: '#7C3AED', icone: 'fa-paperclip' };
  } else if (!temNotaFiscal(r)) {
    if (opts.notaAchada) return { chave: 'nota_achada', texto: 'nota achada no Omie', cor: '#2563EB', icone: 'fa-file-invoice' };
    return { chave: 'falta_nf', texto: 'falta NF', cor: '#7C3AED', icone: 'fa-file-circle-exclamation' };
  }

  if (opts.aCobrar) return { chave: 'a_cobrar', texto: 'a cobrar', cor: '#EA580C', icone: 'fa-hand-holding-dollar' };
  return null;
}

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Só na exibição: "ALIMENTAÇÃO - OS 0921" com tipo Alimentação → "OS 0921". Nunca devolve vazio. */
export function tituloSemTipo(titulo: string | null | undefined, tipo: string | null | undefined): string {
  const t = String(titulo || '').trim();
  const p = String(tipo || '').trim();
  if (!t || !p) return t;
  if (!semAcento(t).startsWith(semAcento(p))) return t;
  const resto = t.slice(p.length);
  // precisa terminar a palavra (não corta "PEÇAS" de "PEÇASXYZ")
  if (resto && !/^[\s\-–—:|/·.]/.test(resto)) return t;
  const limpo = resto.replace(/^[\s\-–—:|/·.]+/, '').trim();
  return limpo || t;
}

// ── Detalhe (07/12/2026): checklist do que falta + próximo passo da fase ──
// Usa as MESMAS regras de hoje (não cria regra nova):
//  - manual = o mesmo que o arrastar do quadro permite (Kanban.handleDrop): nunca para
//    "Aguardando autorização"/"Não autorizada" (automáticas) e nunca com a autorização travada;
//  - automática = ida ao financeiro com NF + valor + fornecedor (lembretes.prontaParaFinanceiro).

export interface ItemChecklist { chave: 'fornecedor' | 'valor' | 'nf' | 'anexo' | 'pago'; rotulo: string; ok: boolean }

export function checklistReq(r: ReqLembrete & { pago?: unknown }): ItemChecklist[] {
  const v = valorReq(r.valor_despeza);
  const itens: ItemChecklist[] = [];
  if (!ehAlimentacao(r)) itens.push({ chave: 'fornecedor', rotulo: 'Fornecedor', ok: preenchido(r.fornecedor) });
  itens.push({ chave: 'valor', rotulo: 'Valor', ok: v != null && v > 0 });
  if (ehDeRecibo(r)) itens.push({ chave: 'anexo', rotulo: 'Anexo', ok: temComprovante(r) });
  else itens.push({ chave: 'nf', rotulo: 'NF', ok: temNotaFiscal(r) });
  itens.push({ chave: 'pago', rotulo: 'Pago', ok: !!r.pago });
  return itens;
}

export interface ProximoPasso {
  /** fase para onde o botão "Avançar" leva (null = sem botão) */
  avancarPara: 'aguardando' | 'financeiro' | null;
  rotuloBotao: string;
  /** frase curta "avança quando: …" */
  quando: string;
}

export function proximoPasso(r: ReqLembrete): ProximoPasso {
  const st = String(r.status || 'pedido').toLowerCase();
  const aut = String(r.autorizacao_status || '');
  const sozinha = 'vai sozinha ao financeiro quando tiver NF, valor e fornecedor';
  if (st === 'lixeira') return { avancarPara: null, rotuloBotao: '', quando: 'na lixeira' };
  if (st === 'financeiro') return { avancarPara: null, rotuloBotao: '', quando: 'fase final: já está com o financeiro' };
  if (st === 'recusada' || aut === 'recusada') return { avancarPara: null, rotuloBotao: '', quando: 'não autorizada: corrija o valor ou peça a autorização de novo' };
  if (aut === 'falta_pedir') return { avancarPara: null, rotuloBotao: '', quando: 'pedir a autorização do Diretor (R$ 200 ou mais)' };
  if (aut === 'aguardando') return { avancarPara: null, rotuloBotao: '', quando: 'o Diretor autorizar' };
  if (st === 'aguardando') return { avancarPara: 'financeiro', rotuloBotao: 'Enviar ao financeiro', quando: sozinha };
  return { avancarPara: 'aguardando', rotuloBotao: 'Avançar: aguardando nota', quando: `você avançar (pedido feito ao fornecedor), ou ${sozinha}` };
}
