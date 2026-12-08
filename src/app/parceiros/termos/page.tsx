import { connection } from 'next/server'

// TEXTO PROVISÓRIO (rascunho 08/12/2026) — o José (ou o jurídico) escreve a versão final.

export default async function PaginaTermos() {
  await connection()
  return (
    <main className="conteudo texto-longo">
      <p className="marca">NOVA TRATORES</p>
      <h1>Termos de uso do Portal de Parceiros</h1>
      <p className="etapa-rascunho">Rascunho: texto final a definir pela Nova Tratores.</p>
      <ol>
        <li>O acesso é pessoal e intransferível. Não compartilhe sua senha.</li>
        <li>
          As informações do portal (catálogo, kits de revisão, desenhos 3D e materiais de marketing) são confidenciais e
          servem só para o relacionamento com a Nova Tratores e a Castro Peças.
        </li>
        <li>O portal não mostra preço. Orçamentos e condições comerciais chegam pelo vendedor responsável.</li>
        <li>O portal serve para consultar peças e montar listas. Orçamento e pedido são feitos com o seu vendedor da Nova Tratores.</li>
        <li>
          Registramos acessos (data, hora, IP e ações) para segurança. Seus dados pessoais (nome, e-mail, telefone) são
          usados só para o atendimento, conforme a LGPD.
        </li>
        <li>A Nova Tratores pode suspender o acesso em caso de uso indevido.</li>
      </ol>
      <a className="link" href="/parceiros/inicio">
        Voltar
      </a>
    </main>
  )
}
