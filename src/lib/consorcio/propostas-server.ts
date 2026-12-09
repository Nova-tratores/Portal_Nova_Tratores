/* eslint-disable @typescript-eslint/no-explicit-any */
// =============================================================================
// Histórico das propostas de consórcio + PDF guardado (09/12/2026).
// Cada PDF gerado na ficha vira uma linha em consorcio_propostas (valores daquele momento) e o arquivo
// fica no bucket PRIVADO consorcio-propostas. Sem sql/consorcio-propostas.sql nada disso quebra a ficha:
// as funções só avisam no log e devolvem vazio.
// =============================================================================
import { supabaseAdmin as db } from '@/lib/server/supabase-admin';

const BUCKET = 'consorcio-propostas';
const faltaMigracao = (e: any) => /consorcio_propostas|does not exist|schema cache|PGRST20[0-5]|42P01|Bucket not found|bucket/i.test(`${e?.code} ${e?.message} ${e?.error}`);

export interface PropostaGuardar {
  eventoId: string;
  numero: number | null;
  clienteNome: string;
  telefone: string;
  trator: string;
  credito: number | null;
  parcela: number | null;
  prazoMeses: number | null;
  embutidoPct: number | null;
  lanceLivre: number | null;
  creditoLiberado: number | null;
  prazoContemplacao: string | null;
  propostaObs: string | null;
  vendedor: string | null;
  vendedorId: string | null;
  pdf: ArrayBuffer;
}

/** Guarda o PDF e grava a linha do histórico. Devolve o id da proposta (null se não deu). Nunca lança. */
export async function guardarProposta(p: PropostaGuardar): Promise<string | null> {
  try {
    let inscricaoId: string | null = null;
    if (p.numero != null) {
      const { data } = await db.from('consorcio_inscricoes').select('id').eq('evento_id', p.eventoId).eq('numero', p.numero).maybeSingle();
      inscricaoId = data?.id ?? null;
    }
    const agora = new Date();
    const caminho = `${p.eventoId}/${p.numero ?? 'sem-numero'}/${agora.toISOString().replace(/[:.]/g, '-')}.pdf`;
    let pdfPath: string | null = caminho;
    const { error: eUp } = await db.storage.from(BUCKET).upload(caminho, Buffer.from(p.pdf), { contentType: 'application/pdf', upsert: false });
    if (eUp) { console.warn('[consorcio] guardar PDF', eUp.message); pdfPath = null; }

    const { data, error } = await db.from('consorcio_propostas').insert({
      evento_id: p.eventoId, inscricao_id: inscricaoId, numero: p.numero,
      cliente_nome: p.clienteNome, telefone: p.telefone, trator: p.trator || null,
      credito: p.credito, parcela: p.parcela, prazo_meses: p.prazoMeses, embutido_pct: p.embutidoPct,
      lance_livre: p.lanceLivre, credito_liberado: p.creditoLiberado != null ? Math.round(p.creditoLiberado * 100) / 100 : null,
      prazo_contemplacao: p.prazoContemplacao, proposta_obs: p.propostaObs,
      vendedor: p.vendedor, vendedor_id: p.vendedorId, pdf_path: pdfPath,
    }).select('id').single();
    if (error) throw error;
    return data?.id ?? null;
  } catch (e: any) {
    console.warn('[consorcio] histórico da proposta', faltaMigracao(e) ? 'falta aplicar sql/consorcio-propostas.sql' : e?.message);
    return null;
  }
}

/** Marca se o PDF chegou ao WhatsApp do cliente. Nunca lança. */
export async function marcarEnvio(id: string | null, enviado: boolean, motivo?: string) {
  if (!id) return;
  const { error } = await db.from('consorcio_propostas').update({ enviado_whatsapp: enviado, motivo_nao_enviado: enviado ? null : (motivo || null) }).eq('id', id);
  if (error) console.warn('[consorcio] marcar envio da proposta', error.message);
}

export interface PropostaHistorico {
  id: string; criado_em: string; trator: string | null; credito: number | null; parcela: number | null;
  embutido_pct: number | null; lance_livre: number | null; credito_liberado: number | null;
  vendedor: string | null; enviado_whatsapp: boolean; motivo_nao_enviado: string | null; pdf_url: string | null;
}

/**
 * Propostas do evento agrupadas pela ficha (inscricao_id), mais novas primeiro, com link temporário
 * (2 h) para abrir o PDF. Sem a migration devolve {}.
 */
export async function propostasDoEvento(eventoId: string): Promise<Record<string, PropostaHistorico[]>> {
  try {
    const { data, error } = await db.from('consorcio_propostas')
      .select('id, inscricao_id, criado_em, trator, credito, parcela, embutido_pct, lance_livre, credito_liberado, vendedor, enviado_whatsapp, motivo_nao_enviado, pdf_path')
      .eq('evento_id', eventoId).not('inscricao_id', 'is', null).order('criado_em', { ascending: false }).limit(5000);
    if (error) throw error;
    const linhas = data || [];
    const caminhos = linhas.map((l: any) => l.pdf_path).filter(Boolean) as string[];
    const urls = new Map<string, string>();
    for (let i = 0; i < caminhos.length; i += 500) {
      const { data: assinadas } = await db.storage.from(BUCKET).createSignedUrls(caminhos.slice(i, i + 500), 2 * 3600);
      for (const a of assinadas || []) if (a.path && a.signedUrl) urls.set(a.path, a.signedUrl);
    }
    const porFicha: Record<string, PropostaHistorico[]> = {};
    for (const l of linhas as any[]) {
      const { inscricao_id, pdf_path, ...resto } = l;
      (porFicha[inscricao_id] ||= []).push({ ...resto, pdf_url: pdf_path ? urls.get(pdf_path) ?? null : null });
    }
    return porFicha;
  } catch (e: any) {
    if (!faltaMigracao(e)) console.warn('[consorcio] listar propostas', e?.message);
    return {};
  }
}
