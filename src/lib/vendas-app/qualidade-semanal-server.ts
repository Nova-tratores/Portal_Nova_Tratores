/* eslint-disable @typescript-eslint/no-explicit-any */
// Relatório semanal de qualidade das visitas (e-mail, segunda 07:40) e avisos do funil
// ao supervisor (sino do portal, seg–sáb 08:00). José, 10/12/2026.
// Destinatários e quem recebe o aviso: Dev → Envios de e-mail, chave vendas_qualidade_semanal
// (parâmetro "avisar" = e-mails de usuários do portal; vazio = os destinatários do e-mail).
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin';
import { enviarEmail } from '@/lib/dre-financeiro/email';
import { getConfigEnvio, registrarEnvioLog } from '@/lib/email/envios-config';
import { diaBR } from './push-avisos';
import {
  indicadores, negociosParados, alertasFunil, htmlRelatorio, STATUS_ABERTOS,
  type VisitaQ, type NegocioQ, type BlocoVendedor,
} from './qualidade-semanal';

export const CHAVE_ENVIO_QUALIDADE = 'vendas_qualidade_semanal';
const LINK = 'https://portal.novatratores.com/comercial/crm-vendas';

const somaDias = (dia: string, n: number) => { const d = new Date(`${dia}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

async function paginado<T>(monta: (de: number, ate: number) => any): Promise<T[]> {
  const out: T[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await monta(de, de + 999);
    if (error) throw new Error(error.message);
    out.push(...((data || []) as T[]));
    if (!data || data.length < 1000) break;
  }
  return out;
}

async function nomesPropriedades(ids: number[]) {
  const mapa = new Map<number, string>();
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await sb.from('portal_nt_clientes_PRINCIPAL').select('id, nome_fantasia, razao_social').in('id', ids.slice(i, i + 200));
    for (const p of data || []) mapa.set(Number(p.id), String(p.nome_fantasia || p.razao_social || '').trim());
  }
  return (id: number | null) => (id != null && mapa.get(id)) || 'Cliente';
}

async function negociosAbertos(): Promise<NegocioQ[]> {
  return paginado<NegocioQ>((de, ate) => sb.from('negocios')
    .select('id, vendedor_id, propriedade_id, status, valor, data_fechamento_prevista, updated_at, created_at, maquina_familia, maquina_marca, maquina_modelo')
    .in('status', STATUS_ABERTOS).order('id').range(de, ate));
}

/** Monta os blocos por vendedor ativo que registrou visita na semana ou tem negócio aberto. */
export async function montarRelatorioSemanal(hoje = diaBR(new Date())) {
  const ate = somaDias(hoje, -1);
  const de = somaDias(hoje, -7);
  const [vendedores, visitas, negocios, quests] = await Promise.all([
    sb.from('vendedores').select('id, nome').eq('ativo', true).then((r) => { if (r.error) throw new Error(r.error.message); return r.data || []; }),
    paginado<VisitaQ>((a, b) => sb.from('visitas')
      .select('id, vendedor_id, propriedade_id, data_visita, tipo, resumo, proximos_passos, data_proximo_contato, negocio_id, pessoa_ids, maquina_ids, local_tipo')
      .is('deleted_at', null).is('duplicada_de', null)
      .gte('data_visita', `${de}T03:00:00Z`).lt('data_visita', `${hoje}T03:00:00Z`).order('id').range(a, b)),
    negociosAbertos(),
    paginado<{ vendedor_id: number | null; status: string; concluida_em: string | null }>((a, b) => sb.from('vendas_quests')
      .select('vendedor_id, status, concluida_em').in('status', ['aberta', 'concluida']).order('id').range(a, b))
      .catch(() => []),
  ]);
  const nome = await nomesPropriedades([...new Set([...visitas.map((v) => v.propriedade_id), ...negocios.map((n) => n.propriedade_id)].filter((x): x is number => x != null))]);
  const blocos: BlocoVendedor[] = [];
  for (const vd of vendedores as { id: number; nome: string }[]) {
    const minhas = visitas.filter((v) => v.vendedor_id === vd.id);
    const meusNeg = negocios.filter((n) => n.vendedor_id === vd.id);
    if (!minhas.length && !meusNeg.length) continue;
    const { ind, oportunidades } = indicadores(minhas);
    const qs = quests.filter((q) => q.vendedor_id === vd.id);
    blocos.push({
      nome: vd.nome, ind, oportunidades,
      parados: negociosParados(meusNeg, hoje),
      negociosAbertos: meusNeg.length,
      missoes: {
        abertas: qs.filter((q) => q.status === 'aberta').length,
        concluidasNaSemana: qs.filter((q) => q.status === 'concluida' && q.concluida_em && q.concluida_em.slice(0, 10) >= de).length,
      },
    });
  }
  blocos.sort((a, b) => b.ind.visitas - a.ind.visitas);
  return { de, ate, blocos, html: htmlRelatorio(blocos, { de, ate }, nome, LINK) };
}

interface EnvioOpts { origem?: 'cron' | 'manual' | 'teste'; usuario?: string; forcar?: boolean; to?: string[]; cc?: string[]; bcc?: string[] }

/** E-mail de segunda: um bloco por vendedor, valores fora da meta grifados. */
export async function enviarQualidadeSemanal(opts: EnvioOpts = {}): Promise<any> {
  const origem = opts.origem || 'cron';
  const cfg = await getConfigEnvio(CHAVE_ENVIO_QUALIDADE);
  if (!cfg.ativo && !opts.forcar && !opts.to?.length) {
    await registrarEnvioLog({ chave: CHAVE_ENVIO_QUALIDADE, origem, ok: false, motivo: 'desativado', usuario: opts.usuario });
    return { pulado: 'envio desligado na tela Dev → Envios de e-mail' };
  }
  const to = opts.to?.length ? opts.to : cfg.to;
  const cc = opts.to?.length ? (opts.cc || []) : cfg.cc;
  const bcc = opts.to?.length ? (opts.bcc || []) : cfg.bcc;
  if (!to.length) throw new Error('sem destinatário — configure na tela Dev → Envios de e-mail');
  const r = await montarRelatorioSemanal();
  const assunto = `Qualidade das visitas — semana de ${r.de.split('-').reverse().join('/')} a ${r.ate.split('-').reverse().join('/')}`;
  const email = await enviarEmail({ to, cc, bcc, subject: assunto, html: r.html });
  await registrarEnvioLog({
    chave: CHAVE_ENVIO_QUALIDADE, origem, ok: email.ok, motivo: email.ok ? undefined : (email.erro || email.motivo),
    assunto, destinatarios: to, total: r.blocos.length, usuario: opts.usuario,
    detalhes: { de: r.de, ate: r.ate, vendedores: r.blocos.map((b) => ({ nome: b.nome, visitas: b.ind.visitas, interesseSemNegocio: b.ind.interesseSemNegocio, parados: b.parados.length })) },
  });
  if (!email.ok) throw new Error(`e-mail não saiu: ${email.erro || email.motivo}`);
  return { resumo: `${r.blocos.length} vendedor(es) → ${to.join(', ')}` };
}

/** Usuários do portal que recebem o aviso: parâmetro "avisar" (e-mails) ou, sem ele, os destinatários do e-mail. */
async function supervisoresDoAviso(): Promise<string[]> {
  const cfg = await getConfigEnvio(CHAVE_ENVIO_QUALIDADE);
  const lista = String(cfg.parametros?.avisar || '').split(/[,;\s]+/).map((e) => e.trim().toLowerCase()).filter(Boolean);
  const emails = lista.length ? lista : cfg.to.map((e) => e.toLowerCase());
  if (!emails.length) return [];
  const { data } = await sb.from('financeiro_usu').select('id, email, ativo').eq('ativo', true);
  return ((data || []) as { id: string; email: string | null }[]).filter((u) => emails.includes(String(u.email || '').toLowerCase())).map((u) => u.id);
}

/** Sino do portal: negócio que venceu ou ficou 15 dias parado. Um aviso por negócio e motivo; um resumo por rodada. */
export async function avisarFunilSupervisor(hoje = diaBR(new Date())) {
  const destinos = await supervisoresDoAviso();
  if (!destinos.length) return { pular: 'ninguém para avisar — configure "avisar" ou os destinatários em Dev → Envios de e-mail (vendas_qualidade_semanal)' };
  const alertas = alertasFunil(await negociosAbertos(), hoje);
  const novos = [];
  for (const a of alertas) {
    const { error } = await sb.from('vendas_push_enviados').insert({ chave: a.chave });
    if (!error) novos.push(a);
  }
  if (!novos.length) return { resumo: `${alertas.length} negócio(s) parado(s), nada novo` };
  const { data: vend } = await sb.from('vendedores').select('id, nome');
  const nomeVend = new Map(((vend || []) as { id: number; nome: string }[]).map((v) => [v.id, v.nome]));
  const nomeProp = await nomesPropriedades([...new Set(novos.map((a) => a.negocio.propriedade_id).filter((x): x is number => x != null))]);
  const linhas = novos.slice(0, 8).map((a) => `${nomeVend.get(a.vendedorId as number) || 'Vendedor'} · ${nomeProp(a.negocio.propriedade_id)}${a.negocio.maquina_modelo ? ` (${a.negocio.maquina_modelo})` : ''}: ${a.motivo}`);
  if (novos.length > 8) linhas.push(`… e mais ${novos.length - 8}`);
  const titulo = novos.length === 1 ? 'Funil de vendas: 1 negócio parado' : `Funil de vendas: ${novos.length} negócios parados`;
  const { error } = await sb.from('portal_notificacoes').insert(destinos.map((user_id) => ({
    user_id, tipo: 'avisos', titulo, descricao: linhas.join('\n').slice(0, 1000), link: '/comercial/crm-vendas',
  })));
  if (error) throw new Error(error.message);
  return { resumo: `${novos.length} aviso(s) novo(s) para ${destinos.length} pessoa(s)` };
}
