'use client'
// Modal do líder (01/12/2026, José: "já pode chegar um modal para os líderes de cada setor verificar,
// editar cada POP e colocar em prática; os líderes devem fazer as mesmas alterações que o dev, só no setor").
// Quem vê: o líder do setor no Organograma (lib/pops/server.areasQueLidera). Abre sozinho UMA vez por dia
// enquanto houver POP do setor esperando para valer; "Agora não" fecha até amanhã. Dentro, a mesma janela
// do ícone POP: cartões, explicação, editar passo a passo e "Colocar em prática" (publica direto).
import { useCallback, useEffect, useState } from 'react'
import { chamar } from './comum'
import { Janela, type Item } from './PopNaTela'

const ORDEM_PRIO: Record<string, number> = { alta: 0, media: 1, baixa: 2 }
const chaveDia = () => `pops-lider-visto-${new Date().toISOString().slice(0, 10)}`
const jaViuHoje = () => { try { return localStorage.getItem(chaveDia()) === '1' } catch { return false } }
const marcarVisto = () => { try { localStorage.setItem(chaveDia(), '1') } catch { /* sem storage: abre de novo, sem problema */ } }

export default function PopsDoLider() {
  const [itens, setItens] = useState<Item[]>([])
  const [areas, setAreas] = useState<string[]>([])
  const [aberto, setAberto] = useState(false)

  const carregar = useCallback(async (abrir: boolean) => {
    try {
      const r = await chamar<{ itens: Item[]; areas: { id: string; nome: string }[] }>('/api/pops/na-tela?lider=1')
      const lista = r.itens.filter((i) => i.pop)
        .sort((a, b) => Number(a.valendo) - Number(b.valendo) || (ORDEM_PRIO[a.prioridade || 'media'] - ORDEM_PRIO[b.prioridade || 'media']) || a.titulo.localeCompare(b.titulo, 'pt-BR'))
      setItens(lista); setAreas(r.areas.map((a) => a.nome))
      if (abrir && lista.some((i) => !i.valendo) && !jaViuHoje()) setAberto(true)
    } catch { /* não é líder ou sem rede: não mostra nada */ }
  }, [])
  // carregar ao entrar no portal: o setState vem depois do fetch (padrão do portal)
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { carregar(true) }, [carregar])

  if (!aberto || !itens.length) return null
  const faltam = itens.filter((i) => !i.valendo).length
  const fechar = () => { marcarVisto(); setAberto(false) }

  return (
    <Janela itens={itens} onFechar={fechar} onMudou={() => carregar(false)}
      topo={{
        rotulo: `POPs do seu setor · ${areas.join(', ')}`,
        titulo: faltam ? `${faltam} ${faltam === 1 ? 'POP espera' : 'POPs esperam'} você colocar em prática` : 'Todos os POPs do seu setor estão valendo',
        sub: `${itens.length - faltam} de ${itens.length} valendo. Abra cada um, confira o passo a passo, ajuste se precisar e clique em "Colocar em prática".`,
        fechar: 'Agora não',
      }} />
  )
}
