'use client'

// Modal "Tarefa concluída" (José, 30/11/2026): quando alguém conclui uma tarefa, quem pediu e os
// envolvidos veem na hora, no meio da tela, com a observação escrita na conclusão.
// Fonte: notificações do sino com icone = 'ticket_entregue' (gravadas em /api/tickets/[id]/acoes).
// Cada aviso abre UMA vez neste navegador; fechar marca como lida.
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { BadgeCheck } from 'lucide-react'
import type { Notificacao } from '@/hooks/useNotificacoes'

const CHAVE = 'portal-aviso-concluida-vistos'
const SETE_DIAS = 7 * 24 * 3600 * 1000

function lerVistos(): string[] {
  try { return JSON.parse(localStorage.getItem(CHAVE) || '[]') } catch { return [] }
}
function guardarVisto(id: string) {
  try { localStorage.setItem(CHAVE, JSON.stringify([id, ...lerVistos()].slice(0, 200))) } catch { /* sem localStorage */ }
}

export default function AvisoTarefaConcluida({ notificacoes, marcarComoLida }: {
  notificacoes: Notificacao[]
  marcarComoLida: (id: string) => void | Promise<void>
}) {
  const router = useRouter()
  const [vistos, setVistos] = useState<string[]>([])
  useEffect(() => { setVistos(lerVistos()) }, [])

  // o mais antigo primeiro: se chegaram dois, mostra um depois do outro
  const atual = useMemo(() => {
    const agora = Date.now()
    return notificacoes
      .filter((n) => n.icone === 'ticket_entregue' && !n.lida && !vistos.includes(String(n.id))
        && agora - new Date(n.created_at).getTime() < SETE_DIAS)
      .sort((a, b) => a.created_at.localeCompare(b.created_at))[0] || null
  }, [notificacoes, vistos])

  if (!atual) return null

  const fechar = (abrir: boolean) => {
    const id = String(atual.id)
    guardarVisto(id)
    setVistos((v) => [id, ...v])
    void marcarComoLida(atual.id)
    if (abrir && atual.link) router.push(atual.link)
  }

  const [autor, ...resto] = (atual.descricao || '').split('\n\n')
  const observacao = resto.join('\n\n').trim()

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="atc-titulo"
      style={{ position: 'fixed', inset: 0, zIndex: 10050, background: 'rgba(15,23,42,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div style={{ width: 460, maxWidth: '100%', background: '#fff', borderRadius: 14, boxShadow: '0 20px 50px rgba(0,0,0,.25)', overflow: 'hidden' }}>
        <div style={{ background: '#ecfdf5', borderBottom: '1px solid #a7f3d0', padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 10 }}>
          <BadgeCheck size={28} color="#059669" />
          <div style={{ fontSize: 18, fontWeight: 800, color: '#065f46' }}>Tarefa concluída</div>
        </div>
        <div style={{ padding: '16px 20px' }}>
          <div id="atc-titulo" style={{ fontSize: 15, fontWeight: 700, color: '#111827', marginBottom: 4 }}>{atual.titulo}</div>
          <div style={{ fontSize: 13, color: '#4b5563' }}>{autor}</div>
          {observacao ? (
            <div style={{ marginTop: 12, padding: '10px 12px', background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 8, fontSize: 14, color: '#111827', whiteSpace: 'pre-line', maxHeight: 240, overflowY: 'auto' }}>
              {observacao}
            </div>
          ) : (
            <div style={{ marginTop: 12, fontSize: 13, color: '#6b7280' }}>Sem observação.</div>
          )}
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 16 }}>
            {atual.link && (
              <button type="button" onClick={() => fechar(true)}
                style={{ padding: '9px 14px', fontSize: 14, fontWeight: 600, borderRadius: 8, border: '1px solid #d1d5db', background: '#fff', color: '#111827', cursor: 'pointer' }}>
                Ver tarefa
              </button>
            )}
            <button type="button" autoFocus onClick={() => fechar(false)}
              style={{ padding: '9px 16px', fontSize: 14, fontWeight: 700, borderRadius: 8, border: 'none', background: '#059669', color: '#fff', cursor: 'pointer' }}>
              Ok, entendi
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
