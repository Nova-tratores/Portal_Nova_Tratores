import { describe, it, expect } from 'vitest'
import { conferirLinha, arquivoEntra, linhasAdicionadas, conferirDiff } from '../../../../scripts/check-style-regras.mjs'

describe('trava de estilo', () => {
  it('pega fonte em número e em px', () => {
    expect(conferirLinha(`<span style={{ fontSize: 13, fontWeight: 700 }}>`)).toHaveLength(1)
    expect(conferirLinha(`style={{ fontSize: '12.5px' }}`)).toHaveLength(1)
    expect(conferirLinha(`.x { font-size: 14px; }`)).toHaveLength(1)
    expect(conferirLinha(`tick={{ fontSize: 11 }}`)[0].regra).toBe('fonte-px')
  })

  it('deixa passar tokens e expressões', () => {
    expect(conferirLinha(`style={{ fontSize: 'var(--fs-sm)' }}`)).toEqual([])
    expect(conferirLinha(`.x { font-size: var(--fs-md); }`)).toEqual([])
    expect(conferirLinha(`style={{ fontSize: '0.875rem' }}`)).toEqual([])
    expect(conferirLinha(`style={{ fontSize: tam * 0.4 }}`)).toEqual([])
    expect(conferirLinha(`style={{ fontSize: isMobile ? 'var(--fs-md)' : 'var(--fs-lg)' }}`)).toEqual([])
  })

  it('pega cor hexadecimal solta, menos a reserva do var()', () => {
    expect(conferirLinha(`color: '#dc2626',`)[0]).toEqual({ regra: 'cor-solta', trecho: '#dc2626' })
    expect(conferirLinha(`background: 'var(--mx-fundo, #fef2f2)'`)).toEqual([])
    expect(conferirLinha(`color: 'var(--c-danger)'`)).toEqual([])
  })

  it('escape estilo-ok e comentários', () => {
    expect(conferirLinha(`color: '#dc2626', // estilo-ok: cor da marca no logo`)).toEqual([])
    expect(conferirLinha(`fontSize: 9,`, `// estilo-ok: etiqueta térmica`)).toEqual([])
    expect(conferirLinha(`// antes era fontSize: 13 e #fff`)).toEqual([])
  })

  it('só olha telas em src/, fora tokens, temas, PDF, e-mail e API', () => {
    expect(arquivoEntra('src/components/pos/OSDrawer.tsx')).toBe(true)
    expect(arquivoEntra('src/app/tokens.css')).toBe(false)
    expect(arquivoEntra('src/lib/propostas/pdf-assinatura.ts')).toBe(false)
    expect(arquivoEntra('src/app/api/pos/ordens/[id]/print/route.ts')).toBe(false)
    expect(arquivoEntra('src/lib/tema/mx-escuro.ts')).toBe(false)
    expect(arquivoEntra('scripts/x.mjs')).toBe(false)
    expect(arquivoEntra('docs/DESIGN.md')).toBe(false)
  })

  it('lê o diff -U0 e conta só as linhas adicionadas', () => {
    const diff = [
      'diff --git a/src/components/A.tsx b/src/components/A.tsx',
      '--- a/src/components/A.tsx',
      '+++ b/src/components/A.tsx',
      '@@ -10,1 +10,2 @@',
      "-  <b style={{ fontSize: 12 }} />",
      "+  <b style={{ fontSize: 'var(--fs-xs)' }} />",
      "+  <i style={{ color: '#111' }} />",
      '--- a/src/app/tokens.css',
      '+++ b/src/app/tokens.css',
      '@@ -1,0 +1,1 @@',
      '+  --c-x: #123456;',
    ].join('\n')
    expect(linhasAdicionadas(diff)).toHaveLength(3)
    expect(conferirDiff(diff)).toEqual([{ arquivo: 'src/components/A.tsx', linha: 11, regra: 'cor-solta', trecho: '#111' }])
  })
})
