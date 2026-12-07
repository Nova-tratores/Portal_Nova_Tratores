'use client';
// Abas das Requisições guardadas num menu suspenso (José, 16/11/2026: "guardar isso em um menu dropdown?").
// O botão mostra a aba aberta (ícone, nome e contador); clicar abre a lista com todas.
// 07/12/2026: virou o menu "Visão" (Quadro, Lista, Painel…); no celular só o ícone; Esc e clique fora
// fecham sem acionar o que está embaixo (CamadaFechar).
import { useCallback, useState } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import CamadaFechar from './CamadaFechar';

// grupo: título da seção no menu (07/12/2026: Fornecedores e Lixeira ficavam escondidos no meio das "visões")
export type AbaReq = { id: string; label: string; icone: string; cor: string; conta?: number; grupo?: string; desc?: string };

export default function MenuAbasReq({ abas, ativa, onTrocar }: { abas: AbaReq[]; ativa: string; onTrocar: (id: string) => void }) {
  const [aberto, setAberto] = useState(false);
  const fechar = useCallback(() => setAberto(false), []);
  const atual = abas.find((a) => a.id === ativa) || abas[0];

  if (!atual) return null;
  return (
    <div className="relative shrink-0">
      <button type="button" onClick={() => setAberto((v) => !v)} aria-haspopup="menu" aria-expanded={aberto}
        title={`Visão: ${atual.label}`}
        className="flex items-center gap-2 h-[40px] pl-1.5 pr-2 sm:pr-2.5 rounded-xl border bg-white hover:border-orange-300 transition-colors"
        style={{ borderColor: aberto ? atual.cor : 'var(--border, #e2e8f0)' }}>
        <span className="w-7 h-7 rounded-lg flex items-center justify-center text-white shrink-0 text-[13px]" style={{ background: atual.cor }}>
          <i className={`fa-solid ${atual.icone}`} />
        </span>
        <span className="hidden sm:inline text-[14px] font-medium text-zinc-900">{atual.label}</span>
        {atual.conta ? <span className="hidden sm:inline text-[12px] font-semibold text-white rounded-full px-2 py-0.5" style={{ background: atual.cor }}>{atual.conta}</span> : null}
        <ChevronDown size={16} className={`text-zinc-500 transition-transform ${aberto ? 'rotate-180' : ''}`} />
      </button>

      {aberto && <CamadaFechar onFechar={fechar} />}
      {aberto && (
        <div role="menu" className="absolute right-0 top-full mt-1.5 z-[60] w-[min(300px,calc(100vw-24px))] max-h-[80vh] overflow-y-auto rounded-xl border border-zinc-200 bg-white shadow-xl p-1.5">
          {abas.map((a, i) => {
            const on = a.id === atual.id;
            const titulo = a.grupo && a.grupo !== abas[i - 1]?.grupo ? a.grupo : null;
            return (
              <div key={a.id}>
              {titulo && (
                <div className={`px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 ${i > 0 ? 'pt-2.5 mt-1 border-t border-zinc-100' : 'pt-1'}`}>{titulo}</div>
              )}
              <button type="button" role="menuitem" onClick={() => { onTrocar(a.id); setAberto(false); }}
                className={`w-full flex items-center gap-3 min-h-[44px] px-2 py-1 rounded-lg text-left transition-colors ${on ? 'bg-orange-50' : 'hover:bg-zinc-50'}`}>
                <span className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: `${a.cor}1A`, color: a.cor }}>
                  <i className={`fa-solid ${a.icone}`} />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-[14px] text-zinc-800">{a.label}</span>
                  {a.desc && <span className="block text-[12px] text-zinc-500 leading-tight">{a.desc}</span>}
                </span>
                {a.conta ? <span className="text-[12px] text-zinc-500">{a.conta}</span> : null}
                {on && <Check size={15} className="text-orange-600" />}
              </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
