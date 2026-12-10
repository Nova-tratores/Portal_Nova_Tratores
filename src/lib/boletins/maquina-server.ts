// Boletins de UMA máquina (OS do POS e garantia): acha o trator no controle de revisões,
// junta com os boletins publicados e com as marcas da campanha. Regras puras em ./maquina.ts.
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin';
import { ErroBoletim, MSG_MIGRACAO } from './server';
import { boletinsDaMaquina, maquinaDoTexto, marcaCasa, mesmoChassi, type BoletimBase, type MarcaCampanha } from './maquina';

const COLS = 'id, fabrica, numero, tipo, status, exige_acao, modelos, chassi_corte, chassi_afetados, chassi_inclusivo, referencia, resumo, acao, data_emissao, validade_ate';

function checar(e: { code?: string; message?: string } | null) {
  if (!e) return;
  if (e.code === '42P01' || e.code === 'PGRST205' || /does not exist|schema cache/i.test(e.message || '')) {
    throw new ErroBoletim(MSG_MIGRACAO, 503, { migracaoFaltando: true });
  }
  throw new ErroBoletim(e.message || 'erro no banco', 500);
}

/** Trator do controle de revisões pelo chassi: igual, senão o ÚNICO com o mesmo final de 7. */
async function tratorPeloChassi(chassi: string): Promise<{ chassi: string; modelo: string } | null> {
  const c = chassi.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (c.length < 7) return null;
  const { data, error } = await sb.from('tratores').select('Chassis, Modelo').ilike('Chassis', `%${c.slice(-7)}%`).limit(20);
  if (error || !data) return null;
  const achados = (data as { Chassis: string | null; Modelo: string | number | null }[]).filter((r) => mesmoChassi(r.Chassis, c));
  const exato = achados.find((r) => String(r.Chassis || '').toUpperCase().replace(/[^A-Z0-9]/g, '') === c);
  const t = exato || (achados.length === 1 ? achados[0] : null);
  return t ? { chassi: String(t.Chassis).trim(), modelo: String(t.Modelo ?? '').trim() } : null;
}

export async function boletinsParaMaquina(p: { modelo?: string; chassi?: string; marca?: string; texto?: string }) {
  const doTexto = maquinaDoTexto(p.texto);
  let modelo = (p.modelo || '').trim() || doTexto.modelo;
  let chassi = (p.chassi || '').trim() || doTexto.chassi;
  let marca = (p.marca || '').trim();

  // o controle de revisões tem o modelo certo do trator (a OS às vezes só tem o chassi)
  const trator = chassi ? await tratorPeloChassi(chassi) : null;
  if (trator) { chassi = trator.chassi; modelo = trator.modelo || modelo; }

  const { data, error } = await sb.from('boletins').select(COLS).eq('status', 'publicado').limit(2000);
  checar(error);
  const boletins = (data || []) as BoletimBase[];

  // marca: a fábrica citada no texto (projeto "MAHINDRA 6075 …"); trator do controle de revisões = Mahindra
  if (!marca) {
    const fabricas = [...new Set(boletins.map((b) => b.fabrica).filter(Boolean))];
    const txt = `${p.texto || ''} ${p.modelo || ''}`;
    marca = fabricas.find((f) => new RegExp(`\\b${f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(txt)) || '';
    if (!marca && trator && fabricas.some((f) => marcaCasa('Mahindra', f))) marca = 'Mahindra';
  }

  let marcas: MarcaCampanha[] = [];
  const ids = boletins.filter((b) => b.tipo === 'campanha_campo').map((b) => b.id);
  if (chassi && ids.length) {
    const { data: m, error: em } = await sb.from('boletins_tratores').select('boletim_id, chassi, status, os').in('boletim_id', ids);
    checar(em);
    marcas = (m || []) as MarcaCampanha[];
  }

  return {
    maquina: { modelo, chassi, marca, noControle: !!trator },
    boletins: boletinsDaMaquina(boletins, { modelo, chassi, marca }, marcas),
  };
}
