// POPs — "Fora do POP": tudo o que desviou do procedimento, em 3 níveis (lib/pops/fora-do-pop.ts).
// GET /api/pops/fora?dias=30&area=<uuid>   ou   ?mes=2026-11 (o mês fechado)
// Quem vê: quem cuida dos POPs (módulo, papel numa área ou admin) — o mesmo do Painel.
import { NextRequest, NextResponse } from 'next/server'
import { autenticar } from '@/lib/auth/server'
import { atorDe, erro, erroBanco, usuariosMin } from '@/lib/pops/server'
import { temModuloPops, uuidValido } from '@/lib/pops/regras'
import { foraDoPop } from '@/lib/pops/fora-do-pop'
import { hojeSP } from '@/lib/trabalho/cronograma-server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function somarDias(iso: string, dias: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + dias)).toISOString().slice(0, 10)
}

export async function GET(req: NextRequest) {
  const auth = await autenticar(req)
  if (!auth) return erro('Não autenticado', 401)
  try {
    if (!temModuloPops(await atorDe(auth))) return erro('"Fora do POP" é de quem cuida dos POPs.', 403)
    const sp = req.nextUrl.searchParams
    const area = sp.get('area')
    if (area && !uuidValido(area)) return erro('Área inválida.')
    const hoje = hojeSP()
    // ?mes=2026-11 → o mês fechado (1º ao último dia; o mês atual vai até hoje). Senão, os últimos N dias.
    const mes = sp.get('mes')
    let de: string, ate: string, dias: number
    if (mes) {
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) return erro('Mês inválido.')
      const [y, m] = mes.split('-').map(Number)
      de = `${mes}-01`
      const ultimo = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10)
      ate = ultimo < hoje ? ultimo : hoje
      if (de > hoje) return erro('Esse mês ainda não começou.')
      dias = Math.round((Date.parse(ate) - Date.parse(de)) / 86_400_000) + 1
    } else {
      dias = Math.min(366, Math.max(1, Number(sp.get('dias')) || 30))
      ate = hoje
      de = somarDias(ate, -(dias - 1))
    }
    const r = await foraDoPop({ de, ate, dias, area, mes })
    const usuarios = await usuariosMin(r.itens.map((i) => i.pessoa_id))
    return NextResponse.json({ ...r, usuarios })
  } catch (e) {
    return erroBanco(e)
  }
}
