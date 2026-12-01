// Lê as regras de "obrigatório" das notificações (portal_notif_regras, sql/notif-regras.sql).
// Sem a tabela (SQL não rodado), devolve as regras que eram fixas no código.
import { supabaseAdmin } from '@/lib/server/supabase-admin'
import { regrasPadrao, obrigatoriosPelasRegras, type RegraNotif } from '@/lib/notif/prefs'

export async function carregarRegrasNotif(): Promise<{ regras: RegraNotif[]; doBanco: boolean }> {
  const { data, error } = await supabaseAdmin.from('portal_notif_regras').select('modulo, todos, categorias')
  if (error) return { regras: regrasPadrao(), doBanco: false }
  return {
    regras: ((data || []) as RegraNotif[]).map((r) => ({ modulo: r.modulo, todos: !!r.todos, categorias: r.categorias || [] })),
    doBanco: true,
  }
}

/** Tira da lista de desligados o que é obrigatório para o cargo (pelas regras do banco). */
export async function limparSilenciados(silenciados: string[], categoria: string | null | undefined): Promise<{ silenciados: string[]; obrigatorios: string[] }> {
  const { regras } = await carregarRegrasNotif()
  const obrigatorios = obrigatoriosPelasRegras(regras, categoria)
  return { silenciados: [...new Set(silenciados.filter((m) => !obrigatorios.includes(m)))], obrigatorios }
}
