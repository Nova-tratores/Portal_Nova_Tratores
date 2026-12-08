import { connection } from 'next/server'
import { conferirLink } from '@/lib/parceiros-app/auth/links'
import { FormNovaSenha } from '../FormNovaSenha'
import { aceitarConvite } from './actions'

export default async function PaginaConvite({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  await connection()
  const { t } = await searchParams
  const dono = await conferirLink(t, 'convite')

  return (
    <main className="entrar">
      <div className="cartao">
        <p className="marca">NOVA TRATORES</p>
        {dono ? (
          <>
            <h1>Bem-vindo{dono.nome ? `, ${dono.nome.split(' ')[0]}` : ''}</h1>
            <p className="sub">
              Crie sua senha para acessar o Portal de Parceiros como <strong>{dono.empresaNome}</strong>.
              <br />
              Seu login é <strong>{dono.email}</strong>.
            </p>
            <FormNovaSenha acao={aceitarConvite} token={t!} pedirTermos botao="Criar senha e entrar" />
          </>
        ) : (
          <>
            <h1>Convite inválido</h1>
            <p className="sub">Este link já foi usado ou venceu. Peça um novo convite à Nova Tratores.</p>
            <a className="link" href="/parceiros/entrar">
              Ir para a tela de entrar
            </a>
          </>
        )}
      </div>
    </main>
  )
}
