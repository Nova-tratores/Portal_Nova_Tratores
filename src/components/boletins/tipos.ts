// Formato do boletim que a API devolve para a tela.
import type { SerieBoletim, StatusBoletim, StatusTrator, TipoBoletim } from '@/lib/boletins/regras';

export interface Boletim {
  id: string;
  fabrica: string;
  serie: SerieBoletim;
  numero: string | null;
  data_emissao: string | null;
  referencia: string;
  areas: string[];
  modelos: string[];
  modelos_texto: string | null;
  tipo: TipoBoletim;
  exige_acao: boolean;
  acao: string | null;
  resumo: string | null;
  validade_ate: string | null;
  chassi_corte: string | null;
  chassi_afetados: 'antes' | 'depois';
  chassi_inclusivo: boolean;
  chassi_trecho: string | null;
  pecas: string[];
  arquivo_nome: string | null;
  anexos: { nome: string; path: string; tipo: string }[];
  status: StatusBoletim;
  origem: string;
  criado_por_nome: string | null;
  criado_em: string;
  publicado_por_nome: string | null;
  publicado_em: string | null;
}

export interface Campanha extends Boletim { total: number; pendentes: number; feitos: number }

export interface TratorCampanha {
  chassi: string; modelo: string; cliente: string; cidade: string; entrega: string;
  situacao: 'afetado' | 'conferir' | 'fora'; motivo: string;
  status: StatusTrator; os: string; obs: string; marcado_por: string; marcado_em: string;
}

export const corTipo = (t: string) =>
  t === 'campanha_campo' ? 'danger' : t === 'garantia' ? 'info' : t === 'comercial' ? 'success' : t === 'peca' ? 'warning' : 'neutro';

export const textoModelos = (m: string[]) => (m.includes('*') ? 'Todos' : m.join(', ') || '—');
