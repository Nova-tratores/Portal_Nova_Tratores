import { connection } from 'next/server'
import { conferirLink } from '@/lib/parceiros-app/auth/links'
import { FormNovaSenha } from '../FormNovaSenha'
import { redefinirSenha } from './actions'

export default async function PaginaRedefinir({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  await connection()
  const { t } = await searchParams
  const dono = await conferirLink(t, 'recuperacao')

  return (
    <main className="entrar">
      <div className="cartao">
        <p className="marca">NOVA TRATORES</p>
        {dono ? (
          <>
            <h1>Nova senha</h1>
            <p className="sub">
              Crie a nova senha de <strong>{dono.email}</strong>. As sessões abertas em outros aparelhos serão encerradas.
            </p>
            <FormNovaSenha acao={redefinirSenha} token={t!} pedirTermos={false} botao="Salvar e entrar" />
          </>
        ) : (
          <>
            <h1>Link inválido</h1>
            <p className="sub">Este link já foi usado ou venceu (ele vale 1 hora).</p>
            <a className="link" href="/parceiros/esqueci-senha">
              Pedir outro link
            </a>
          </>
        )}
      </div>
    </main>
  )
}
