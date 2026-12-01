// Preenche, pelo Claude, o resumo e o "o que fazer" dos boletins que ainda não têm resumo
// (ex.: os importados do zip). Continua sendo RASCUNHO: quem confere revisa antes de publicar.
// Não mexe em boletim que já tem resumo.
//
//   npx tsx --env-file=.env.local scripts/boletins-resumir.ts --numero="BPV 017/21"   (só um, mostra e não grava)
//   npx tsx --env-file=.env.local scripts/boletins-resumir.ts --gravar               (todos sem resumo)
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin';
import { resumirComIA, iaResumoConfigurada } from '@/lib/boletins/server';
import type { TipoBoletim } from '@/lib/boletins/regras';

const arg = (n: string) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=').slice(1).join('=');
const gravar = process.argv.includes('--gravar');
const numero = arg('numero');

async function main() {
  if (!iaResumoConfigurada()) throw new Error('Falta ANTHROPIC_API_KEY');
  let q = sb.from('boletins').select('id, numero, tipo, texto').neq('status', 'arquivado').order('numero');
  q = numero ? q.eq('numero', numero) : q.is('resumo', null);
  const { data, error } = await q;
  if (error) throw error;
  const lista = (data || []) as { id: string; numero: string | null; tipo: TipoBoletim; texto: string | null }[];
  console.log(`${lista.length} boletins ${gravar ? '(gravando)' : '(só mostrando)'}`);

  let feitos = 0, vazios = 0;
  const fila = [...lista];
  const trabalhar = async () => {
    for (let b = fila.shift(); b; b = fila.shift()) {
      const r = await resumirComIA(String(b.texto || ''), b.tipo);
      if (!r.resumo) { vazios++; console.log(`  — ${b.numero || b.id}: sem resumo (PDF sem texto ou IA não respondeu)`); continue; }
      feitos++;
      if (!gravar) { console.log(`\n${b.numero}\nRESUMO: ${r.resumo}\nFAZER: ${r.acao || '(só informativo)'}`); continue; }
      const { error: e } = await sb.from('boletins').update({ resumo: r.resumo, acao: r.acao || null, atualizado_em: new Date().toISOString() }).eq('id', b.id);
      console.log(e ? `  ERRO ${b.numero}: ${e.message}` : `  ok ${b.numero}`);
    }
  };
  await Promise.all([trabalhar(), trabalhar(), trabalhar()]);
  console.log(`\nResumidos ${feitos} · sem resumo ${vazios}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
