import { redirect } from 'next/navigation'
import { exigirSessao } from '@/lib/parceiros-app/auth/sessao'
import { aceitarTermos } from './actions'

// Fica FORA do grupo (app) para não cair no redirecionamento do layout (laço).
export default async function PaginaAceitarTermos() {
  const s = await exigirSessao()
  if (s.aceitouTermos) redirect('/parceiros/inicio')
  return (
    <main className="entrar">
      <div className="cartao">
        <p className="marca">NOVA TRATORES</p>
        <h1>Antes de continuar</h1>
        <p className="sub">
          Leia os{' '}
          <a href="/parceiros/termos" target="_blank" rel="noopener">
            termos de uso
          </a>{' '}
          do Portal de Parceiros.
        </p>
        <form action={aceitarTermos} className="form">
          <label className="check">
            <input name="termos" type="checkbox" required />
            <span>Li e aceito os termos de uso</span>
          </label>
          <button type="submit" className="botao">
            Continuar
          </button>
        </form>
      </div>
    </main>
  )
}
