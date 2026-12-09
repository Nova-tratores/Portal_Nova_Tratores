import { redirect } from 'next/navigation'
import { exigirSessao } from '@/lib/parceiros-app/auth/sessao'
import { contarCarrinho } from '@/lib/parceiros-app/pecas'
import { CatalogoParceiro } from './CatalogoParceiro'

// Catálogo em TELA CHEIA (fora do grupo (app): sem a barra de baixo, ocupa a tela toda no computador).
export default async function PaginaCatalogo({ searchParams }: { searchParams: Promise<{ modelo?: string; aba?: string }> }) {
  const q = await searchParams
  const s = await exigirSessao()
  if (!s.aceitouTermos) redirect('/parceiros/aceitar-termos')
  if (!s.empresa.modulos.includes('catalogo')) redirect('/parceiros/inicio')
  const noCarrinho = s.empresa.modulos.includes('pecas') ? await contarCarrinho(s) : 0
  return <CatalogoParceiro empresa={s.empresa.nome} noCarrinho={noCarrinho} podeCarrinho={s.empresa.modulos.includes('pecas')} modeloInicial={q.modelo} abaInicial={q.aba === '3d' ? '3d' : 'pecas'} />
}
