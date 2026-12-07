// Carrega a biblioteca de pontos fortes (mkt_pontos_fortes) a partir dos JSONs da análise dos documentos.
// Uso: node --env-file=.env.local scripts/marketing/carregar-pontos-fortes.mjs <arquivo.json> <origem: folder|manual>
// Junta por modelo: pontos novos entram como rascunho; ponto igual (mesmo título) não duplica; aprovados não mudam.
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const [arq, origem = 'folder'] = process.argv.slice(2);
if (!arq) { console.error('informe o arquivo JSON'); process.exit(1); }
const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const idDe = (modelo, titulo) => createHash('sha1').update(norm(modelo) + '|' + norm(titulo)).digest('hex').slice(0, 10);
const termos = (m) => { const semMarca = norm(m.modelo).replace(norm(m.marca), '').trim(); const num = semMarca.match(/\b\d{3,5}[a-z]?\b/g) || []; return [...new Set([semMarca, ...num].filter(Boolean))]; };
const lista = JSON.parse(readFileSync(arq, 'utf8'));
let novos = 0, fichas = 0;
for (const m of lista) {
  const { data: atual } = await sb.from('mkt_pontos_fortes').select('*').eq('modelo', m.modelo).maybeSingle();
  const pontos = [...(atual?.pontos || [])];
  for (const p of m.pontos || []) {
    const id = idDe(m.modelo, p.titulo);
    if (pontos.some((x) => x.id === id || norm(x.titulo) === norm(p.titulo))) continue;
    pontos.push({ id, titulo: p.titulo, texto: p.texto, numero: p.numero ?? null, fonte: p.fonte, pagina: p.pagina ?? null, situacao: 'rascunho', origem });
    novos++;
  }
  const linha = {
    modelo: m.modelo, marca: m.marca || atual?.marca || null, tipo: m.tipo || atual?.tipo || null, pontos,
    ideal_para: [...new Set([...(atual?.ideal_para || []), ...(m.ideal_para || [])])],
    numeros: { ...(m.numeros_chave || {}), ...(atual?.numeros || {}) },   // o que já estava (folder/ficha) tem prioridade
    observacao: [atual?.observacao, m.observacao].filter(Boolean).join(' · ') || null,
    termos_estoque: [...new Set([...(atual?.termos_estoque || []), ...termos(m)])],
    atualizado_por: `análise de documentos (${origem})`, atualizado_em: new Date().toISOString(),
  };
  const { error } = await sb.from('mkt_pontos_fortes').upsert(linha, { onConflict: 'modelo' });
  if (error) { console.error(m.modelo, error.message); continue; }
  fichas++;
}
console.log(`${fichas} fichas gravadas, ${novos} pontos novos (${origem})`);
