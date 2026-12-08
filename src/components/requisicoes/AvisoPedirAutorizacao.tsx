'use client';
import { useRotaInterna } from '@/lib/rotas/useRotaInterna'
// Janela "Você precisa pedir a autorização" (José, 30/11/2026): quem CRIOU uma requisição de R$ 200+ e não pediu
// a autorização (autorizacao_status = falta_pedir) vê esta janela ao entrar no portal. O Diretor só fica sabendo
// depois do pedido, então sem isso a requisição fica parada sem ninguém ver.
// Aparece uma vez por sessão do navegador; volta se surgir outra requisição parada.
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';
import { parseValorBR } from '@/lib/requisicoes/autorizacao';
import { useLimiteAutorizacao, textoLimite } from './useLimiteAutorizacao';

type Parada = { id: number; titulo: string | null; valor_despeza: string | null; solicitante: string | null; created_at: string };
const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dias = (iso: string) => Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 86_400_000));
const CHAVE = 'aviso-pedir-autorizacao';

export default function AvisoPedirAutorizacao() {
  const lim = textoLimite(useLimiteAutorizacao());
  const { userProfile } = useAuth();
  const nome = userProfile?.nome || '';
  const router = useRouter();
  const pathname = useRotaInterna();
  const [lista, setLista] = useState<Parada[]>([]);

  useEffect(() => {
    if (!nome) return;
    let vivo = true;
    (async () => {
      const { data } = await supabase.from('Requisicao')
        .select('id, titulo, valor_despeza, solicitante, created_at')
        .eq('autorizacao_status', 'falta_pedir').eq('criado_por', nome).neq('status', 'lixeira')
        .order('created_at').limit(20);
      const l = (data || []) as Parada[];
      if (!vivo || !l.length) return;
      let visto = '';
      try { visto = sessionStorage.getItem(CHAVE) || ''; } catch { /* sem storage: mostra */ }
      if (visto === l.map((r) => r.id).join(',')) return;
      setLista(l);
    })();
    return () => { vivo = false; };
  }, [nome]);

  const fechar = () => {
    try { sessionStorage.setItem(CHAVE, lista.map((r) => r.id).join(',')); } catch { /* ignora */ }
    setLista([]);
  };
  const abrir = (id: number) => { fechar(); router.push(`/requisicoes?req=${id}`); };

  useEffect(() => {
    if (!lista.length) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') fechar(); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  });

  // dentro de uma requisição aberta a própria tela já explica
  if (!lista.length || pathname?.startsWith('/requisicoes/imprimir')) return null;
  const uma = lista.length === 1;

  return createPortal(
    <div className="fixed inset-0 z-[100090] bg-black/40 backdrop-blur-[2px] grid place-items-center p-3 overscroll-contain print:hidden"
      onMouseDown={(e) => { if (e.target === e.currentTarget) fechar(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="apa-titulo" className="w-full max-w-lg bg-white rounded-2xl shadow-2xl max-h-[90vh] overflow-y-auto text-zinc-950">
        <div className="flex items-start gap-3 px-5 py-4 border-b border-zinc-200">
          <span className="w-10 h-10 rounded-xl shrink-0 grid place-items-center text-red-600 bg-red-50 border border-red-100"><i className="fa-solid fa-stamp" /></span>
          <div className="flex-1 min-w-0">
            <p id="apa-titulo" className="text-[16px]" style={{ fontWeight: 600 }}>
              {uma ? 'Você precisa pedir a autorização para esta requisição' : `Você precisa pedir a autorização para ${lista.length} requisições`}
            </p>
            <p className="text-[13px] text-zinc-800 mt-0.5">
              De {lim} ou mais, a requisição fica parada até o Diretor autorizar, e ele só fica sabendo quando você pede.
              Abra, complete o que faltar e clique <b style={{ fontWeight: 600 }}>Pedir autorização</b>.
            </p>
          </div>
          <button type="button" onClick={fechar} aria-label="Fechar" className="w-8 h-8 -mr-1 rounded-lg grid place-items-center text-zinc-800 hover:bg-zinc-100"><i className="fa-solid fa-xmark" /></button>
        </div>
        <ul className="p-3 flex flex-col gap-1.5">
          {lista.map((r) => {
            const d = dias(r.created_at);
            return (
              <li key={r.id}>
                <button type="button" onClick={() => abrir(r.id)}
                  className="w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-xl border border-zinc-200 hover:border-zinc-900 transition-colors">
                  <span className="flex-1 min-w-0">
                    <span className="block text-[14px] truncate" style={{ fontWeight: 600 }}>#{r.id} {r.titulo || 'Sem título'}</span>
                    <span className="block text-[12.5px] text-zinc-800">
                      {r.solicitante ? `para ${r.solicitante} · ` : ''}parada {d === 0 ? 'desde hoje' : d === 1 ? 'há 1 dia' : `há ${d} dias`}
                    </span>
                  </span>
                  <span className="text-[14px] tabular-nums shrink-0" style={{ fontWeight: 600 }}>{brl(parseValorBR(r.valor_despeza))}</span>
                  <span className="text-[13px] px-3 py-1.5 rounded-lg bg-red-600 text-white shrink-0" style={{ fontWeight: 600 }}>Pedir</span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className="px-5 pb-4 flex justify-end">
          <button type="button" onClick={fechar} className="min-h-[40px] px-4 rounded-xl border border-zinc-200 bg-white text-sm text-zinc-900 hover:bg-zinc-50">Depois</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
