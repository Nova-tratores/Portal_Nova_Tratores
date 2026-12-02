'use client'

// Botões A− · A · A+ do tamanho da fonte. Usado no menu do topo, no menu do celular e em
// Configurações › Aparência. O estado é um só para o portal (hooks/useFontScale).
import { useFontScale } from '@/hooks/useFontScale'
import s from './fonte.module.css'

export default function ControleFonte({ noMenu = false }: { noMenu?: boolean }) {
  const { rotulo, podeAumentar, podeDiminuir, aumentar, diminuir, padrao, nivel } = useFontScale()
  return (
    <div className={`${s.controle} ${noMenu ? s.noMenu : ''}`} role="group" aria-label="Tamanho da fonte">
      <div className={s.rotulo}>
        Fonte: {rotulo} <span>(Alt+Shift+ / −)</span>
      </div>
      <div className={s.botoes}>
        <button type="button" className={`${s.botao} ${s.menos}`} onClick={diminuir} disabled={!podeDiminuir}
          aria-label="Diminuir a fonte" title="Diminuir a fonte (Alt+Shift+−)">A−</button>
        <button type="button" className={`${s.botao} ${s.igual}`} onClick={padrao} disabled={nivel === 2}
          aria-label="Voltar a fonte ao padrão" title="Fonte padrão (Alt+Shift+0)">A</button>
        <button type="button" className={`${s.botao} ${s.mais}`} onClick={aumentar} disabled={!podeAumentar}
          aria-label="Aumentar a fonte" title="Aumentar a fonte (Alt+Shift++)">A+</button>
      </div>
    </div>
  )
}
