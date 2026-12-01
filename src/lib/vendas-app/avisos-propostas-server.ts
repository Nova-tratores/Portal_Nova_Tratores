// Próximo contato da PROPOSTA COMERCIAL -> app do vendedor.
// O app de vendas (vendas-pwa) já mostra os recados de mensagens_vendedor no
// sino e recebe push. Aqui:
//   avisarProximoContato(): na hora em que a proposta ganha data (recado + push)
//   lembretesPropostas():   todo dia de manhã — véspera e dia do contato
// Nunca lança: aviso não derruba o salvar da proposta nem o agendador.
import { supabaseAdmin } from '@/lib/server/supabase-admin';
import { enviarPushVendedor } from './push-server';
import { diaBR } from './push-avisos';

const TIPO_TXT: Record<string, string> = { visita: 'Visita', ligacao: 'Ligação', whatsapp: 'WhatsApp' };
const STATUS_ABERTO = ['Enviar Proposta', 'AGUARDANDO RESPOSTA CLIENTE', 'AGUARDANDO RESPOSTA BANCO'];

const dataBR = (iso: string) => { const [a, m, d] = iso.slice(0, 10).split('-'); return `${d}/${m}/${a}`; };
const somaDias = (dia: string, n: number) => {
  const d = new Date(`${dia}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10);
};

interface PropostaContato {
  id: number; Cliente: string | null; Cidade: string | null; Marca: string | null; Modelo: string | null;
  vendedor_id: number | null; proximo_contato: string | null; proximo_contato_tipo: string | null; proximo_contato_obs: string | null;
}
const COLS = 'id, "Cliente", "Cidade", "Marca", "Modelo", vendedor_id, proximo_contato, proximo_contato_tipo, proximo_contato_obs';

function texto(p: PropostaContato) {
  const tipo = TIPO_TXT[p.proximo_contato_tipo || ''] || 'Contato';
  const maquina = `${p.Marca || ''} ${p.Modelo || ''}`.trim();
  const corpo = [
    `${p.Cliente || 'Cliente'}${p.Cidade ? ` (${p.Cidade})` : ''}`,
    maquina && `Proposta #${p.id} · ${maquina}`,
    p.proximo_contato_obs && `Recado: ${p.proximo_contato_obs}`,
  ].filter(Boolean).join('\n');
  return { tipo, corpo };
}

async function recado(vendedorId: number, titulo: string, corpo: string, quem: string) {
  const { error } = await supabaseAdmin.from('mensagens_vendedor').insert({ vendedor_id: vendedorId, titulo, corpo, created_by: quem });
  return error ? error.message : null;
}

/** Chamado quando a proposta ganha (ou troca) a data de próximo contato. */
export async function avisarProximoContato(propostaId: number, quem: string) {
  const { data: p, error } = await supabaseAdmin.from('Formulario').select(COLS).eq('id', propostaId).maybeSingle<PropostaContato>();
  if (error || !p) return { ok: false, erro: error?.message || 'Proposta não encontrada' };
  if (!p.vendedor_id || !p.proximo_contato) return { ok: false, erro: 'Proposta sem vendedor ou sem data' };
  const { tipo, corpo } = texto(p);
  const titulo = `${tipo} marcada: ${dataBR(p.proximo_contato)}`;
  const erro = await recado(p.vendedor_id, titulo, corpo, quem);
  const push = await enviarPushVendedor(p.vendedor_id, { titulo, corpo, link: '/notificacoes', tag: `prop-contato:${p.id}` }).catch(() => null);
  return { ok: !erro, erro, push: push?.enviados ?? 0 };
}

/** Manhã: lembra a véspera e o dia de cada próximo contato de proposta em aberto. */
export async function lembretesPropostas() {
  const hoje = diaBR(new Date());
  const amanha = somaDias(hoje, 1);
  const { data, error } = await supabaseAdmin.from('Formulario').select(COLS)
    .is('deleted_at', null).in('status', STATUS_ABERTO).in('proximo_contato', [hoje, amanha])
    .not('vendedor_id', 'is', null);
  if (error) return { resumo: `propostas: ${error.message}` };
  let n = 0;
  for (const p of (data || []) as PropostaContato[]) {
    const quando = p.proximo_contato === hoje ? 'HOJE' : 'AMANHÃ';
    const chave = `prop-contato:${p.id}:${p.proximo_contato}:${quando}`;
    const { error: dup } = await supabaseAdmin.from('vendas_push_enviados').insert({ chave });
    if (dup) continue; // já avisado
    const { tipo, corpo } = texto(p);
    const titulo = `${tipo} ${quando} (${dataBR(p.proximo_contato!)})`;
    await recado(p.vendedor_id!, titulo, corpo, 'Portal · Proposta Comercial');
    await enviarPushVendedor(p.vendedor_id!, { titulo, corpo, link: '/notificacoes', tag: chave }).catch(() => null);
    n++;
  }
  return { resumo: `propostas: ${n} lembrete(s)` };
}
