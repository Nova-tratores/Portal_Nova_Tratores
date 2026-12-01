'use client'

// Tamanho da fonte do usuário (A− / A / A+), um estado só para o portal inteiro.
// - Aplica no <html data-font-scale="N">; o CSS de src/app/tokens.css muda o font-size raiz.
// - Grava no localStorage na hora (o script do <head> lê antes do 1º desenho: sem piscar)
//   e no banco (financeiro_usu.font_scale) depois de 800 ms parado. Falha no banco não trava a tela.
// - Ao carregar o perfil, o valor do banco vence (definirFonteDoPerfil).
// - Outra aba ou o painel da /split (mesma origem) acompanham pelo evento `storage`.
import { useCallback, useSyncExternalStore } from 'react'
import { supabase } from '@/lib/supabase'
import {
  CHAVE_LOCAL, NIVEL_PADRAO, aumentar as maisUm, diminuir as menosUm,
  fatorDoNivel, normalizarNivel, rotuloDoNivel, type NivelFonte,
} from '@/lib/fonte/escala'

let nivelAtual: NivelFonte | null = null
let usuarioId: string | null = null
let timerBanco: ReturnType<typeof setTimeout> | null = null
let ouvindoStorage = false
let colunaFaltando = false
const ouvintes = new Set<() => void>()

function lerDoDocumento(): NivelFonte {
  if (typeof document === 'undefined') return NIVEL_PADRAO
  const attr = document.documentElement.getAttribute('data-font-scale')
  if (attr) return normalizarNivel(attr)
  try { return normalizarNivel(localStorage.getItem(CHAVE_LOCAL)) } catch { return NIVEL_PADRAO }
}

function atual(): NivelFonte {
  if (nivelAtual === null) nivelAtual = lerDoDocumento()
  return nivelAtual
}

function avisar() { for (const f of ouvintes) f() }

/** Evento disparado quando a PESSOA muda o nível (botão, atalho, outra aba) — não na carga. */
export const EVENTO_FONTE = 'nt-fonte-mudou'

function aplicar(n: NivelFonte, gravarBanco: boolean, pelaPessoa = gravarBanco) {
  const mudou = n !== nivelAtual
  nivelAtual = n
  if (typeof document !== 'undefined') document.documentElement.setAttribute('data-font-scale', String(n))
  try { localStorage.setItem(CHAVE_LOCAL, String(n)) } catch { /* modo privado: vale só nesta aba */ }
  if (mudou) avisar()
  if (mudou && pelaPessoa && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENTO_FONTE, { detail: n }))
  if (gravarBanco) agendarBanco(n)
}

function agendarBanco(n: NivelFonte) {
  if (!usuarioId || colunaFaltando) return
  if (timerBanco) clearTimeout(timerBanco)
  const id = usuarioId
  timerBanco = setTimeout(async () => {
    timerBanco = null
    try {
      const { error } = await supabase.from('financeiro_usu').update({ font_scale: n }).eq('id', id)
      if (error) {
        // 42703 / PGRST204 = a coluna ainda não existe (sql/financeiro-usu-font-scale.sql não aplicado)
        if (error.code === '42703' || error.code === 'PGRST204') colunaFaltando = true
        console.warn('[fonte] não gravou no perfil:', error.message)
      }
    } catch (e) {
      console.warn('[fonte] não gravou no perfil:', e)
    }
  }, 800)
}

function assinar(f: () => void) {
  ouvintes.add(f)
  if (!ouvindoStorage && typeof window !== 'undefined') {
    ouvindoStorage = true
    window.addEventListener('storage', (e) => {
      if (e.key === CHAVE_LOCAL) aplicar(normalizarNivel(e.newValue), false, true)
    })
  }
  return () => { ouvintes.delete(f) }
}

/** Chamado pelo PortalLayout quando o perfil carrega: o banco vence o localStorage. */
export function definirFonteDoPerfil(id: string | null | undefined, valorBanco: unknown) {
  usuarioId = id || null
  if (valorBanco === undefined || valorBanco === null) return // coluna ainda não existe: fica o local
  aplicar(normalizarNivel(valorBanco), false)
}

export function useFontScale() {
  const nivel = useSyncExternalStore(assinar, atual, () => NIVEL_PADRAO)
  const definir = useCallback((n: NivelFonte) => aplicar(n, true), [])
  return {
    nivel,
    fator: fatorDoNivel(nivel),
    rotulo: rotuloDoNivel(nivel),
    podeDiminuir: nivel > 1,
    podeAumentar: nivel < 5,
    definir,
    aumentar: useCallback(() => aplicar(maisUm(atual()), true), []),
    diminuir: useCallback(() => aplicar(menosUm(atual()), true), []),
    padrao: useCallback(() => aplicar(NIVEL_PADRAO, true), []),
  }
}
