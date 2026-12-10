// Dados da TV da oficina (/tv-painel). A TV fica ligada sem login: o acesso é
// pelo código do link (?t=, lib/tv/token.ts). Antes a página lia o banco direto
// com a chave pública — depois do fechamento do banco (01/12/2026) metade das
// tabelas parou de responder e a rota do rastreamento ficava aberta para ela.
//
// GET ?t=<código>      → dados do quadro (técnicos, OS em execução, agenda do dia,
//                         caminhos, veículos ligados aos técnicos)
// GET ?link=1 (logado, admin) → { link } para abrir/configurar a TV
import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/server/supabase-admin'
import { autenticar } from '@/lib/auth/server'
import { codigoTv, codigoTvValido, codigoDaRequisicao } from '@/lib/tv/token'
import { portalBase } from '@/lib/portal-url'

export const dynamic = 'force-dynamic'

// Só o que a TV mostra/usa para casar o GPS (CNPJ = destino da viagem).
const CAMPOS_OS =
  'Id_Ordem, Status, Os_Cliente, Cnpj_Cliente, Os_Tecnico, Os_Tecnico2, Serv_Solicitado, Cidade_Cliente, Tipo_Servico, Qtd_HR, Servico_Oficina, Hora_Inicio_Exec, Hora_Fim_Exec'

function hojeBR(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url)

  if (url.searchParams.get('link') === '1') {
    const auth = await autenticar(req)
    if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
    if (!auth.isAdmin) return NextResponse.json({ error: 'Só administrador vê o link da TV' }, { status: 403 })
    const codigo = codigoTv()
    if (!codigo) return NextResponse.json({ error: 'Servidor sem chave para gerar o link' }, { status: 500 })
    return NextResponse.json({ link: `${portalBase()}/tv-painel?t=${codigo}`, codigo })
  }

  if (!codigoTvValido(codigoDaRequisicao(req))) {
    return NextResponse.json({ error: 'Link da TV inválido' }, { status: 401 })
  }

  const hoje = hojeBR()
  const sb = supabaseAdmin
  const [tecs, ords, agenda, caminhos, vinculos] = await Promise.all([
    sb.from('portal_permissoes').select('user_id, mecanico_role, mecanico_tecnico_nome')
      .not('mecanico_role', 'is', null).not('mecanico_tecnico_nome', 'is', null),
    sb.from('Ordem_Servico').select(CAMPOS_OS).eq('Status', 'Execução'),
    sb.from('agenda_visao').select('*').eq('data', hoje).order('ordem_sequencia'),
    sb.from('tecnico_caminhos').select('id, tecnico_nome, destino, cidade, status, created_at')
      .order('created_at', { ascending: false }).limit(50),
    sb.from('tecnico_veiculos').select('id, tecnico_nome, adesao_id, placa, descricao'),
  ])

  const avisos = [tecs, ords, agenda, caminhos, vinculos]
    .map((r) => r.error?.message).filter(Boolean)
  if (avisos.length) console.error('[tv-painel]', avisos)

  return NextResponse.json(
    {
      hoje,
      tecnicos: tecs.data || [],
      ordens: ords.data || [],
      agenda: agenda.data || [],
      caminhos: caminhos.data || [],
      vinculos: vinculos.data || [],
    },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
