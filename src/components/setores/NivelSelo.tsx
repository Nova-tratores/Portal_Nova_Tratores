// Selo colorido do nível da pessoa (Diretoria · Gerente · Líder). Cores em tokens.css
// (--c-nivel-*), as mesmas do app do RH (José, 08/12/2026).
import { NIVEIS, type Nivel } from '@/lib/setores/setores'

export default function NivelSelo({ nivel }: { nivel: Nivel | null | undefined }) {
  const n = NIVEIS.find((x) => x.id === nivel)
  if (!n) return null
  return (
    <span
      title={n.explicacao}
      style={{
        display: 'inline-block', marginLeft: 'var(--sp-2)', padding: '0.05em 0.6em', borderRadius: '999em',
        fontSize: 'var(--fs-xs)', fontWeight: 700, verticalAlign: '0.1em', fontStyle: 'normal',
        background: `var(--c-nivel-${n.id}-bg)`, color: `var(--c-nivel-${n.id}-fg)`,
      }}
    >
      {n.rotulo}
    </span>
  )
}
