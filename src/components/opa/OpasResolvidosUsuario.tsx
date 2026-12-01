'use client'
// Opas que a pessoa RESOLVEU (indicada pelo líder ou o próprio líder) — aba "Opas" da janela
// do usuário no /admin (sql/opa-lider-tarefa.sql: portal_opas.executor_id). Mostra o problema,
// quem indicou, a solução e as fotos do antes/depois. O RH (rh-nova-tratores) lê o mesmo.
import { useEffect, useState } from 'react'
import { CheckCircle2, Film, Image as ImageIcon, Loader2, UserPlus } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { rotuloSetor } from '@/lib/avisos/destino'

interface Anexo { id: string; url: string; tipo: string | null; nome_arquivo: string; momento: string | null }
interface OpaResolvido {
  id: string; titulo: string; descricao: string | null; setor: string | null; lider_nome: string | null
  executor_nome: string | null; solucao: string | null; resolvido_at: string | null; created_at: string
  portal_opas_anexos: Anexo[] | null
}

const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('pt-BR') : '—')

export default function OpasResolvidosUsuario({ userId }: { userId: string }) {
  const [lista, setLista] = useState<OpaResolvido[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    let vivo = true
    supabase.from('portal_opas')
      .select('id, titulo, descricao, setor, lider_nome, executor_nome, solucao, resolvido_at, created_at, portal_opas_anexos(id, url, tipo, nome_arquivo, momento)')
      .eq('executor_id', userId).eq('status', 'resolvido').order('resolvido_at', { ascending: false })
      .then(({ data, error }) => {
        if (!vivo) return
        if (error) setErro(/executor_id|momento/i.test(error.message) ? 'Falta rodar o sql/opa-lider-tarefa.sql no banco.' : error.message)
        else setLista((data || []) as OpaResolvido[])
      })
    return () => { vivo = false }
  }, [userId])

  if (erro) return <p style={{ padding: 16, color: '#991B1B', fontSize: 13 }}>{erro}</p>
  if (!lista) return <p style={{ padding: 16, color: 'var(--portal-text-muted, #888)', fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}><Loader2 size={14} className="girar" /> Carregando…</p>
  if (!lista.length) return <p style={{ padding: 16, color: 'var(--portal-text-muted, #888)', fontSize: 13 }}>Nenhum Opa resolvido por esta pessoa ainda.</p>

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '4px 0' }}>
      <div style={{ fontSize: 13, color: 'var(--portal-text-secondary, #555)' }}>
        <b style={{ color: 'var(--portal-text, #111)' }}>{lista.length}</b> Opa(s) resolvido(s)
      </div>
      {lista.map((o) => {
        const anexos = o.portal_opas_anexos || []
        const antes = anexos.filter((a) => a.momento !== 'solucao')
        const depois = anexos.filter((a) => a.momento === 'solucao')
        return (
          <article key={o.id} style={{ border: '1px solid var(--portal-border, #e5e5e5)', borderRadius: 12, padding: 12, background: 'var(--portal-bg-card, #fff)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 14.5, fontWeight: 600, color: 'var(--portal-text, #111)' }}>{o.titulo}</span>
              {o.setor && <span style={{ fontSize: 10.5, fontWeight: 700, padding: '2px 7px', borderRadius: 4, background: '#FEE2E2', color: '#991B1B' }}>{rotuloSetor(o.setor)}</span>}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, fontSize: 12, color: 'var(--portal-text-muted, #888)', marginTop: 4 }}>
              <span>Aberto {fmt(o.created_at)}</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#059669' }}><CheckCircle2 size={12} /> Resolvido {fmt(o.resolvido_at)}</span>
              {o.lider_nome && o.lider_nome !== o.executor_nome && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><UserPlus size={12} /> Indicado por {o.lider_nome}</span>}
            </div>
            {o.solucao && <p style={{ margin: '8px 0 0', fontSize: 13.5, lineHeight: 1.5, whiteSpace: 'pre-wrap' }}><b style={{ color: '#059669' }}>Solução:</b> {o.solucao}</p>}
            {(antes.length > 0 || depois.length > 0) && (
              <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 8 }}>
                {antes.length > 0 && <Fotos titulo="Antes" anexos={antes} />}
                {depois.length > 0 && <Fotos titulo="Depois (solução)" anexos={depois} />}
              </div>
            )}
          </article>
        )
      })}
    </div>
  )
}

function Fotos({ titulo, anexos }: { titulo: string; anexos: Anexo[] }) {
  return (
    <div>
      <div style={{ fontSize: 11.5, color: 'var(--portal-text-muted, #888)', marginBottom: 4 }}>{titulo}</div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {anexos.map((a) => {
          const video = a.tipo?.startsWith('video')
          return (
            <a key={a.id} href={a.url} target="_blank" rel="noopener noreferrer" title={a.nome_arquivo}
              style={{ width: 64, height: 64, borderRadius: 8, overflow: 'hidden', position: 'relative', background: '#000', display: 'block' }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {video ? <video src={a.url} muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <img src={a.url} alt={a.nome_arquivo} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
              <span style={{ position: 'absolute', top: 3, right: 3, background: 'rgba(0,0,0,.6)', borderRadius: 4, padding: 2, display: 'flex' }}>
                {video ? <Film size={10} color="#fff" /> : <ImageIcon size={10} color="#fff" />}
              </span>
            </a>
          )
        })}
      </div>
    </div>
  )
}
