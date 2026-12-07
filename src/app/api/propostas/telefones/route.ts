// Telefone do cliente de várias propostas de uma vez (para o relatório impresso da lista).
// POST { ids: number[] } -> { telefones: { [id]: string } }
// Mesma regra do "Enviar proposta": cadastro Omie pelo nome (desempata pelo CPF/CNPJ),
// senão o cadastro manual.
import { NextResponse } from 'next/server';
import { protegerRota } from '@/lib/ajustes/permissao-server';
import { supabaseAdmin } from '@/lib/server/supabase-admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const so = (s: unknown) => String(s ?? '').replace(/\D/g, '');
const chave = (s: unknown) => String(s ?? '').trim().toUpperCase();

export async function POST(req: Request) {
  const g = await protegerRota(req, [{ modulo: 'propostas' }]);
  if (g.resposta) return g.resposta;
  const body = await req.json().catch(() => ({}));
  const ids = (Array.isArray(body?.ids) ? body.ids : []).map(Number).filter((n: number) => Number.isFinite(n) && n > 0).slice(0, 2000);
  if (!ids.length) return NextResponse.json({ telefones: {} });

  const { data: props } = await supabaseAdmin.from('Formulario').select('id, "Cliente", "Cpf/Cpnj"').in('id', ids);
  const lista = (props || []).filter((p) => String(p.Cliente || '').trim());
  const nomes = [...new Set(lista.map((p) => String(p.Cliente).trim()))];

  // busca os cadastros pelos nomes (em blocos, pra não estourar a URL)
  const omie: Record<string, { doc: string; tel: string }[]> = {};
  const manual: Record<string, { doc: string; tel: string }[]> = {};
  for (let i = 0; i < nomes.length; i += 150) {
    const bloco = nomes.slice(i, i + 150);
    const [o, m] = await Promise.all([
      supabaseAdmin.from('Clientes_Omie').select('nome, "cpf/cnpj", telefone').in('nome', bloco),
      supabaseAdmin.from('Cliente_Manual').select('nome, cppf_cnpj, num_telefone').in('nome', bloco),
    ]);
    for (const c of o.data || []) (omie[chave(c.nome)] ||= []).push({ doc: so(c['cpf/cnpj']), tel: String(c.telefone || '').trim() });
    for (const c of m.data || []) (manual[chave(c.nome)] ||= []).push({ doc: so(c.cppf_cnpj), tel: String(c.num_telefone || '').trim() });
  }

  // nome escrito com maiúscula/minúscula diferente: procura de novo sem diferenciar (como o "Enviar")
  const faltam = nomes.filter((n) => !omie[chave(n)] && !manual[chave(n)]).slice(0, 300);
  for (let i = 0; i < faltam.length; i += 10) {
    await Promise.all(faltam.slice(i, i + 10).map(async (n) => {
      const exato = n.replace(/[%_\\]/g, (c) => `\\${c}`);
      const [o, m] = await Promise.all([
        supabaseAdmin.from('Clientes_Omie').select('nome, "cpf/cnpj", telefone').ilike('nome', exato).limit(10),
        supabaseAdmin.from('Cliente_Manual').select('nome, cppf_cnpj, num_telefone').ilike('nome', exato).limit(10),
      ]);
      for (const c of o.data || []) (omie[chave(n)] ||= []).push({ doc: so(c['cpf/cnpj']), tel: String(c.telefone || '').trim() });
      for (const c of m.data || []) (manual[chave(n)] ||= []).push({ doc: so(c.cppf_cnpj), tel: String(c.num_telefone || '').trim() });
    }));
  }

  const escolher =(cands: { doc: string; tel: string }[] | undefined, doc: string) =>
    ((cands || []).find((c) => !doc || c.doc === doc) || (cands || [])[0])?.tel || '';

  const telefones: Record<number, string> = {};
  for (const p of lista) {
    const k = chave(p.Cliente);
    const doc = so(p['Cpf/Cpnj']);
    const tel = escolher(omie[k], doc) || escolher(manual[k], doc);
    if (tel) telefones[p.id] = tel;
  }
  return NextResponse.json({ telefones });
}
