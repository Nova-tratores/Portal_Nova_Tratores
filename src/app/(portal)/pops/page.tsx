'use client'
// POPs — entrada do módulo. Desde 01/12/2026 (José) a lista de POPs e o Mapa de processos são uma tela só:
// cada processo mostra o POP dele, e os POPs sem processo aparecem em "Outros POPs" (components/pops/MapaProcessos.tsx).
export const dynamic = 'force-dynamic'

import MapaProcessos from '@/components/pops/MapaProcessos'

export default function PopsInicio() {
  return <MapaProcessos />
}
