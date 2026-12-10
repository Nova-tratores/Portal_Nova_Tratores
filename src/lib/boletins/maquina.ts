// Boletins que valem para UMA máquina (bloco "Boletins da fábrica para esta máquina" na OS e na garantia).
// PURO: sem banco. O casamento de modelo e de chassi de corte é o MESMO da lista de tratores da campanha
// (modeloCasa / tratoresDoBoletim / compararChassi em ./regras) — aqui só decide quais boletins entram.
import {
  modeloCasa, modelosDoTexto, semAcento, temListaDeTratores, tratoresDoBoletim,
  type SituacaoChassi, type StatusTrator,
} from './regras';

/** Tipos que falam de uma máquina. Comunicado, treinamento e campanha comercial não aparecem na OS. */
export const TIPOS_DA_MAQUINA = ['campanha_campo', 'procedimento', 'garantia', 'peca'] as const;

export interface MaquinaRef {
  modelo?: string | null;
  chassi?: string | null;
  /** marca/fábrica da máquina, quando se sabe (ex.: "Mahindra", montadora da garantia) */
  marca?: string | null;
}

export interface BoletimBase {
  id: string;
  fabrica: string;
  numero: string | null;
  tipo: string;
  status: string;
  exige_acao: boolean;
  modelos: string[] | null;
  chassi_corte: string | null;
  chassi_afetados: 'antes' | 'depois' | null;
  chassi_inclusivo: boolean | null;
  referencia: string | null;
  resumo: string | null;
  acao: string | null;
  data_emissao: string | null;
  validade_ate: string | null;
}

export interface MarcaCampanha { boletim_id: string; chassi: string; status: string; os?: string | null }

export interface BoletimDaMaquina extends BoletimBase {
  /** afetado = vale para esta máquina; conferir = não dá para decidir pelo chassi sozinho */
  situacao: Exclude<SituacaoChassi, 'fora'>;
  motivo: string;
  /** campanha de campo com lista de tratores e esta máquina está na lista */
  campanha: boolean;
  /** estado da máquina na campanha (só quando `campanha`) */
  estado: StatusTrator | null;
  os_campanha: string | null;
}

const soAlnum = (s: string | null | undefined) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Mesmo chassi: igual sem pontuação, ou o mesmo final de 7 (cadastros gravam o chassi de jeitos diferentes). */
export function mesmoChassi(a: string | null | undefined, b: string | null | undefined): boolean {
  const x = soAlnum(a), y = soAlnum(b);
  if (!x || !y) return false;
  if (x === y) return true;
  return x.length >= 7 && y.length >= 7 && x.slice(-7) === y.slice(-7);
}

/** A marca da máquina é a fábrica do boletim? ("MAHINDRA", "Mahindra do Brasil" × "Mahindra") */
export function marcaCasa(marca: string, fabrica: string): boolean {
  const m = semAcento(marca).toLowerCase().trim(), f = semAcento(fabrica).toLowerCase().trim();
  if (!m || !f) return false;
  return m.includes(f) || f.includes(m);
}

/** "6075 E CAB", "9500 S CAB", "JIVO 2025", "6075.0" → forma única do boletim (6075E, 9500S, 2025, 6075). */
export function modeloDaMaquina(m: string | null | undefined): string {
  const t = String(m || '').trim();
  if (!t) return '';
  return modelosDoTexto(t).filter((x) => x !== '*')[0] || t;
}

/**
 * Lê modelo e chassi do texto da OS: linhas "Modelo: X" / "Chassis: Y" (modelo de texto da OS) e,
 * na falta, a 1ª linha (projeto "MARCA MODELO CHASSI"). O chassi Mahindra é "MDI" + 14 caracteres.
 */
export function maquinaDoTexto(texto: string | null | undefined): { modelo: string; chassi: string } {
  const t = String(texto || '');
  const linhas = t.split(/\r?\n/);
  const rotulo = (re: RegExp) => linhas.map((l) => l.match(re)?.[1]?.trim() || '').find(Boolean) || '';
  let modelo = rotulo(/^\s*Modelo\s*:\s*(.+)$/i);
  let chassi = soAlnum(rotulo(/^\s*Chassis?\s*:\s*(.+)$/i));
  const primeira = linhas.find((l) => l.trim()) || '';
  if (!chassi) {
    const m = t.toUpperCase().match(/\bMDI\s?[A-Z0-9]{14}\b/) || primeira.toUpperCase().match(/\b(?=[A-Z0-9]*\d)(?=[A-Z0-9]*[A-Z])[A-Z0-9]{8,17}\b/);
    chassi = m ? soAlnum(m[0]) : '';
  }
  if (!modelo) {
    const doProjeto = modelosDoTexto(primeira.replace(/\bMDI\s?[A-Z0-9]{14}\b/gi, ' ')).filter((x) => x !== '*');
    modelo = doProjeto[0] || '';
  }
  return { modelo, chassi };
}

/**
 * Boletins PUBLICADOS que valem para a máquina.
 * - modelo: o boletim lista o modelo da máquina (ou "todos" — aí só se a marca da máquina for a fábrica do boletim
 *   e o boletim pedir uma ação; regra geral, como valor de mão de obra, não entra);
 * - marca conhecida e diferente da fábrica → fora;
 * - chassi de corte: mesma regra da campanha (antes/depois do corte; outra origem = fora; sem dá para saber = "conferir");
 * - campanha de campo: estado da máquina na lista (pendente quando ninguém marcou).
 * Ordem: campanha pendente → exige ação → mais novo.
 */
export function boletinsDaMaquina(boletins: BoletimBase[], maq: MaquinaRef, marcas: MarcaCampanha[] = []): BoletimDaMaquina[] {
  const modelo = modeloDaMaquina(maq.modelo);
  const chassi = soAlnum(maq.chassi);
  const marca = String(maq.marca || '').trim();
  if (!modelo) return [];
  const out: BoletimDaMaquina[] = [];
  for (const b of boletins) {
    if (b.status !== 'publicado') continue;
    if (!(TIPOS_DA_MAQUINA as readonly string[]).includes(b.tipo)) continue;
    const modelos = b.modelos || [];
    if (marca && !marcaCasa(marca, b.fabrica)) continue;
    // "todos os tratores": só com a marca conhecida e quando há algo a FAZER (regra geral não polui a OS)
    if (modelos.includes('*') && (!marca || !b.exige_acao)) continue;
    if (!modeloCasa(modelo, modelos)) continue;

    const regra = {
      modelos, chassi_corte: b.chassi_corte,
      chassi_afetados: b.chassi_afetados || 'antes', chassi_inclusivo: b.chassi_inclusivo ?? true,
    } as const;
    let situacao: BoletimDaMaquina['situacao'] = 'afetado';
    let motivo = '';
    let naLista = false;
    if (chassi) {
      const [t] = tratoresDoBoletim([{ chassi, modelo, cliente: '', cidade: '', entrega: '' }], regra);
      if (!t) continue; // chassi fora do corte
      situacao = t.situacao === 'conferir' ? 'conferir' : 'afetado';
      motivo = t.motivo;
      naLista = true;
    } else if (b.chassi_corte) {
      situacao = 'conferir';
      motivo = 'chassi da máquina não informado';
    }

    const campanha = naLista && temListaDeTratores({ tipo: b.tipo, exige_acao: b.exige_acao, modelos });
    const marcaDele = campanha ? marcas.find((m) => m.boletim_id === b.id && mesmoChassi(m.chassi, chassi)) : undefined;
    const estado = campanha ? ((marcaDele?.status as StatusTrator) || 'pendente') : null;
    out.push({ ...b, situacao, motivo, campanha, estado, os_campanha: marcaDele?.os || null });
  }
  const peso = (b: BoletimDaMaquina) => (b.campanha && b.estado === 'pendente' ? 0 : b.exige_acao && !b.campanha ? 1 : 2);
  return out.sort((a, b) => peso(a) - peso(b) || String(b.data_emissao || '').localeCompare(String(a.data_emissao || '')));
}
