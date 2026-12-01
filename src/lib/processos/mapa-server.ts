// Mapa geral dos processos: números de cada cartão (o mesmo processo minerado do fluxograma) +
// passagens entre módulos contadas nas ligações gravadas. Guarda o resultado 10 min no processo.
import { supabaseAdmin } from '@/lib/server/supabase-admin';
import { paginar } from '@/lib/db/paginar';
import { processoInfo } from './catalogo';
import { carregarProcesso } from './fontes-server';
import { NOS_MAPA, resumoNo, contarLigacoes, type ArestaMapa, type ResumoNo, type DadosLigacoes } from './mapa';

export interface ResultadoMapa {
  nos: ResumoNo[];
  arestas: ArestaMapa[];
  avisos: string[];
  geradoEm: string;
}

const TTL = 10 * 60_000;
type Cache = Map<string, { em: number; valor: Promise<ResultadoMapa> }>;
const g = globalThis as unknown as { __mapaProcessos?: Cache };
const cache: Cache = (g.__mapaProcessos ??= new Map());

async function tudo<T>(onde: string, q: (a: number, b: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>, avisos: string[]): Promise<T[]> {
  const { data, error } = await paginar<T>(q, { max: 300_000 });
  if (error) avisos.push(`${onde}: ${error.message}`);
  return data;
}

async function lerLigacoes(avisos: string[]): Promise<DadosLigacoes> {
  const sb = supabaseAdmin;
  const [ppv, garantias, requisicoes, contasPagar, cobrancas, os, pvms, scs, propostas, vinc, frotaPendencias, feedbacks, orcamentos] = await Promise.all([
    tudo<DadosLigacoes['ppv'][number]>('pedidos', (a, b) => sb.from('pedidos').select('id_pedido,Id_Os,pedido_omie').like('id_pedido', 'PPV-%').order('id_pedido').range(a, b), avisos),
    tudo<DadosLigacoes['garantias'][number]>('garantias', (a, b) => sb.from('garantias').select('id_ordem').order('id').range(a, b), avisos),
    tudo<DadosLigacoes['requisicoes'][number]>('Requisicao', (a, b) => sb.from('Requisicao').select('id,ordem_servico,status').order('id').range(a, b), avisos),
    tudo<DadosLigacoes['contasPagar'][number]>('finan_pagar', (a, b) => sb.from('finan_pagar').select('requisicao_ids').not('requisicao_ids', 'is', null).order('id').range(a, b), avisos),
    tudo<DadosLigacoes['cobrancas'][number]>('Chamado_NF', (a, b) => sb.from('Chamado_NF').select('omie_num_os,omie_num_pedido').order('id').range(a, b), avisos),
    tudo<DadosLigacoes['os'][number]>('Ordem_Servico', (a, b) => sb.from('Ordem_Servico').select('Id_Ordem,Ordem_Omie').order('Id_Ordem').range(a, b), avisos),
    tudo<DadosLigacoes['pvms'][number]>('pedidos_maquinas', (a, b) => sb.from('pedidos_maquinas').select('id,proposta_id,pedido_omie').order('id').range(a, b), avisos),
    tudo<DadosLigacoes['scs'][number]>('tickets', (a, b) => sb.from('tickets').select('payload').eq('tipo', 'compras').order('id').range(a, b), avisos),
    tudo<DadosLigacoes['propostas'][number]>('Formulario', (a, b) => sb.from('Formulario').select('id,id_fabrica_ref').is('deleted_at', null).order('id').range(a, b), avisos),
    sb.from('tickets_vinculos').select('id', { count: 'exact', head: true }).eq('vinculo_tipo', 'requisicao'),
    tudo<NonNullable<DadosLigacoes['frotaPendencias']>[number]>('frota_pendencias', (a, b) => sb.from('frota_pendencias').select('origem,origem_ref').order('id').range(a, b), avisos),
    tudo<NonNullable<DadosLigacoes['feedbacks']>[number]>('feedback_registros', (a, b) => sb.from('feedback_registros').select('os_ref').not('os_ref', 'is', null).order('id').range(a, b), avisos),
    tudo<NonNullable<DadosLigacoes['orcamentos']>[number]>('orcamentos', (a, b) => sb.from('orcamentos').select('ordem_servico').not('ordem_servico', 'is', null).order('id').range(a, b), avisos),
  ]);
  return { ppv, garantias, requisicoes, contasPagar, cobrancas, os, pvms, scs, propostas, vinculosTicketRequisicao: vinc.count || 0, frotaPendencias, feedbacks, orcamentos };
}

async function montar(filtro: { de: string | null; ate: string | null }): Promise<ResultadoMapa> {
  const avisos: string[] = [];
  const [resumos, ligacoes] = await Promise.all([
    Promise.all(NOS_MAPA.map(async (n) => {
      try {
        const r = await carregarProcesso(n.id, filtro);
        return resumoNo(n.id, r, processoInfo(n.id).finais);
      } catch (e) {
        avisos.push(`${processoInfo(n.id).rotulo}: ${(e as Error).message}`);
        return { id: n.id, casos: 0, emAberto: 0, gargalo: null, pctVolta: 0, pctRobo: 0 } as ResumoNo;
      }
    })),
    lerLigacoes(avisos),
  ]);
  return { nos: resumos, arestas: contarLigacoes(ligacoes), avisos, geradoEm: new Date().toISOString() };
}

export function carregarMapa(filtro: { de: string | null; ate: string | null }, forcar = false): Promise<ResultadoMapa> {
  const chave = `${filtro.de || ''}|${filtro.ate || ''}`;
  const c = cache.get(chave);
  if (!forcar && c && Date.now() - c.em < TTL) return c.valor;
  const valor = montar(filtro);
  cache.set(chave, { em: Date.now(), valor });
  valor.catch(() => cache.delete(chave));
  return valor;
}
