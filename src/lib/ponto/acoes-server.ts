// ============================================================================
// Ponto: ações das telas (POST /api/ponto/acao). Aqui decide QUEM pode; as regras de negócio
// (termo, mês fechado, sobreposição, almoço ≥ 1h, não a si mesmo, motivo) ficam no banco
// (sql/ponto-07-acoes.sql). Só servidor (service role).
// ============================================================================
import { supabaseAdmin } from '@/lib/server/supabase-admin'
import { pessoaEhLiderOuRh, podeVerPessoa, type AcessoPonto } from './acesso'
import { ErroPonto } from './telas-server'
import { somaDias } from './formato'

type Corpo = Record<string, unknown>
const txt = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
const dataOk = (v: unknown, campo = 'data') => {
  const s = txt(v)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new ErroPonto(`Informe ${campo}.`)
  return s
}
const dataOuNull = (v: unknown) => (txt(v) ? dataOk(v) : null)
const horaOk = (v: unknown) => {
  const s = txt(v)
  if (!/^\d{2}:\d{2}$/.test(s)) throw new ErroPonto('Informe o horário (HH:MM).')
  return s
}
const intOuNull = (v: unknown) => (v === null || v === undefined || v === '' ? null : Math.round(Number(v)))
const id = (v: unknown) => {
  const s = txt(v)
  if (!/^[0-9a-f-]{36}$/i.test(s)) throw new ErroPonto('Registro inválido.')
  return s
}
const empresa = (v: unknown) => {
  if (v === 'NOVA' || v === 'CASTRO') return v
  throw new ErroPonto('Escolha a empresa.')
}

async function rpc<T = unknown>(nome: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabaseAdmin.rpc(nome, args)
  if (error) throw new ErroPonto(error.message.replace(/^ponto: /, ''))
  return data as T
}

function soRh(a: AcessoPonto) {
  if (!a.rh) throw new ErroPonto('Só o RH faz isso.', 403)
}

/** Líder do setor da pessoa, ou RH. */
async function exigirLiderOuRh(a: AcessoPonto, funcionarioId: string) {
  const v = await podeVerPessoa(a, funcionarioId)
  if (!v.ok) throw new ErroPonto('Essa pessoa não é do seu setor.', 403)
  if (!a.rh && !(v.setor && a.lider.includes(v.setor))) throw new ErroPonto('Só o líder do setor ou o RH.', 403)
  return v
}

async function excecao(exId: string) {
  const { data } = await supabaseAdmin.from('ponto_excecao').select('funcionario_id, dono, setor').eq('id', exId).maybeSingle()
  if (!data) throw new ErroPonto('Pendência não encontrada.', 404)
  return data as { funcionario_id: string | null; dono: 'lider' | 'rh'; setor: string | null }
}

async function exigirDonoDaExcecao(a: AcessoPonto, exId: string) {
  const e = await excecao(exId)
  if (e.dono === 'rh') soRh(a)
  else if (!a.rh && !(e.setor && a.lider.includes(e.setor))) throw new ErroPonto('Só o líder do setor ou o RH.', 403)
  return e
}

async function trocaDona(trocaId: string) {
  const { data } = await supabaseAdmin.from('ponto_troca').select('funcionario_id').eq('id', trocaId).maybeSingle()
  if (!data) throw new ErroPonto('Troca não encontrada.', 404)
  return data.funcionario_id as string
}

export async function executarAcao(a: AcessoPonto, b: Corpo): Promise<unknown> {
  const u = a.userId
  switch (b.acao) {
    // ── Trocas ──
    case 'troca_conceder': {
      const f = id(b.funcionario_id)
      const v = await podeVerPessoa(a, f)
      if (!v.ok) throw new ErroPonto('Essa pessoa não é do seu setor.', 403)
      const alvoChefe = await pessoaEhLiderOuRh(v.portalUserId)
      const lider = !!v.setor && a.lider.includes(v.setor)
      if (alvoChefe ? !(a.rh || a.diretoria) : !(a.rh || lider)) {
        throw new ErroPonto(alvoChefe ? 'Troca de líder ou de RH só o RH ou a diretoria concede.' : 'Só o líder do setor ou o RH.', 403)
      }
      const tipo = txt(b.tipo)
      const isodows = Array.isArray(b.isodows) ? (b.isodows as unknown[]).map(Number).filter((n) => n >= 1 && n <= 7) : null
      return {
        id: await rpc('ponto_troca_conceder', {
          p_func: f, p_tipo: tipo, p_de: dataOk(b.de), p_ate: dataOuNull(b.ate), p_isodows: tipo === 'recorrente' ? isodows : null,
          p_minutos: intOuNull(b.minutos) ?? 20, p_motivo: txt(b.motivo), p_origem: a.rh ? 'rh' : 'pedido', p_excecao: null, p_usuario: u,
        }),
      }
    }
    case 'troca_revogar': {
      const t = id(b.id)
      await exigirLiderOuRh(a, await trocaDona(t))
      return rpc('ponto_troca_revogar', { p_id: t, p_a_partir: dataOk(b.a_partir, 'a partir de quando'), p_motivo: txt(b.motivo), p_usuario: u })
    }
    case 'troca_cancelar': {
      const t = id(b.id)
      await exigirLiderOuRh(a, await trocaDona(t))
      return rpc('ponto_troca_cancelar', { p_id: t, p_motivo: txt(b.motivo), p_usuario: u })
    }

    // ── Pendências ──
    case 'excecao_decidir_troca': {
      const e = id(b.id)
      await exigirDonoDaExcecao(a, e)
      if (b.decisao !== 'aprovar' && b.decisao !== 'nao_autorizar') throw new ErroPonto('Decisão inválida.')
      return rpc('ponto_excecao_decidir_troca', { p_exc: e, p_decisao: b.decisao, p_motivo: txt(b.motivo), p_usuario: u })
    }
    case 'excecao_resolver': {
      const e = id(b.id)
      await exigirDonoDaExcecao(a, e)
      return rpc('ponto_excecao_resolver', { p_exc: e, p_acao: txt(b.acao_excecao), p_resolucao: txt(b.resolucao), p_usuario: u })
    }
    case 'excecao_ignorar': {
      const e = id(b.id)
      await exigirDonoDaExcecao(a, e)
      return rpc('ponto_excecao_ignorar', { p_exc: e, p_motivo: txt(b.motivo), p_usuario: u })
    }

    // ── Pedido de ajuste (o RH faz no Pontotel; a importação confirma) ──
    case 'pedido_ajuste_criar': {
      const f = id(b.funcionario_id)
      await exigirLiderOuRh(a, f)
      const d = dataOk(b.data)
      const tipo = txt(b.tipo)
      const hora = tipo === 'desconsiderar' ? null : horaOk(b.hora)
      // Hora depois da meia-noite pertence ao dia seguinte no relógio (corte das 04:00).
      const diaDaHora = hora && hora < '04:00' ? somaDias(d, 1) : d
      return {
        id: await rpc('ponto_pedido_ajuste_criar', {
          p_func: f, p_data: d, p_tipo: tipo, p_hora: hora ? `${diaDaHora}T${hora}:00-03:00` : null,
          p_marcacao: intOuNull(b.marcacao_id), p_motivo: txt(b.motivo), p_usuario: u,
        }),
      }
    }
    case 'pedido_ajuste_decidir':
      soRh(a)
      return rpc('ponto_pedido_ajuste_decidir', { p_id: id(b.id), p_status: txt(b.status), p_resolucao: txt(b.resolucao), p_usuario: u })

    // ── Configuração (RH) ──
    case 'ocorrencia_salvar':
      soRh(a)
      return {
        id: await rpc('ponto_ocorrencia_salvar', {
          p_id: b.id ? id(b.id) : null, p_func: id(b.funcionario_id), p_tipo: txt(b.tipo), p_de: dataOk(b.de, 'o início'),
          p_ate: dataOk(b.ate || b.de, 'o fim'), p_minutos: intOuNull(b.minutos), p_obs: txt(b.observacao),
          p_registrada: b.registrada_no_pontotel === true, p_usuario: u,
        }),
      }
    case 'ocorrencia_excluir':
      soRh(a)
      return rpc('ponto_ocorrencia_excluir', { p_id: id(b.id), p_usuario: u })
    case 'feriado_salvar':
      soRh(a)
      return rpc('ponto_feriado_salvar', {
        p_empresa: b.empresa === 'NOVA' || b.empresa === 'CASTRO' ? b.empresa : null, p_data: dataOk(b.data),
        p_descricao: txt(b.descricao), p_tipo: txt(b.tipo) || 'municipal', p_excluir: b.excluir === true,
      })
    case 'regra_salvar': {
      soRh(a)
      const campos = ['tolerancia_marcacao_min', 'tolerancia_diaria_min', 'intervalo_minimo_min', 'intervalo_tolerancia_min',
        'intervalo_maximo_min', 'interjornada_minima_min', 'jornada_maxima_min', 'dedup_seg', 'excecao_atraso_min']
      const valores: Record<string, number> = {}
      const v = (b.valores || {}) as Record<string, unknown>
      for (const c of campos) {
        const n = intOuNull(v[c])
        if (n !== null) {
          if (n < 0 || n > 1440) throw new ErroPonto(`Valor fora do normal em ${c}.`)
          valores[c] = n
        }
      }
      return { id: await rpc('ponto_regra_salvar', { p_empresa: empresa(b.empresa), p_desde: dataOk(b.desde, 'a partir de quando'), p_valores: valores, p_conferido_em: dataOuNull(b.conferido_em) }) }
    }
    case 'jornada_modelo_salvar':
      soRh(a)
      return {
        id: await rpc('ponto_jornada_modelo_salvar', {
          p_id: b.id ? id(b.id) : null, p_empresa: empresa(b.empresa), p_nome: txt(b.nome),
          p_contrato_min: intOuNull(b.contrato_min), p_ativo: b.ativo !== false, p_copiar_de: b.copiar_de ? id(b.copiar_de) : null,
        }),
      }
    case 'jornada_dia_salvar': {
      soRh(a)
      const folga = b.folga === true
      return rpc('ponto_jornada_dia_salvar', {
        p_modelo: id(b.modelo_id), p_isodow: intOuNull(b.isodow),
        p_entrada: folga ? null : horaOk(b.entrada), p_saida_intervalo: folga ? null : horaOk(b.saida_intervalo),
        p_volta_intervalo: folga ? null : horaOk(b.volta_intervalo), p_saida: folga ? null : horaOk(b.saida), p_folga: folga,
      })
    }
    case 'jornada_atribuir':
      soRh(a)
      return rpc('ponto_jornada_atribuir', { p_func: id(b.funcionario_id), p_modelo: id(b.modelo_id), p_desde: dataOk(b.desde, 'a partir de quando') })

    // ── Competência ──
    case 'competencia_fechar':
      soRh(a)
      return rpc('ponto_competencia_fechar', { p_empresa: empresa(b.empresa), p_mes: dataOk(b.mes, 'o mês'), p_usuario: u })
    case 'competencia_reabrir':
      soRh(a)
      return rpc('ponto_competencia_reabrir', { p_empresa: empresa(b.empresa), p_mes: dataOk(b.mes, 'o mês'), p_motivo: txt(b.motivo), p_usuario: u })
    case 'conciliacao_salvar':
      soRh(a)
      return rpc('ponto_conciliacao_salvar', {
        p_empresa: empresa(b.empresa), p_mes: dataOk(b.mes, 'o mês'), p_func: id(b.funcionario_id),
        p_trabalhado: intOuNull(b.trabalhado_min), p_saldo: intOuNull(b.saldo_min), p_obs: txt(b.observacao), p_usuario: u,
      })

    // ── Saúde ──
    case 'recalcular': {
      soRh(a)
      // Um pedaço de até 7 dias por chamada; a tela chama em sequência e mostra o progresso.
      const de = dataOk(b.de, 'o início')
      const ate = dataOk(b.ate, 'o fim')
      if (ate < de || somaDias(de, 6) < ate) throw new ErroPonto('Recalcule de 7 em 7 dias.')
      return { dias: Number(await rpc<number>('ponto_materializar', { p_de: de, p_ate: ate })) || 0 }
    }
    case 'ligar_orfas':
      soRh(a)
      return { ligadas: await rpc<number>('ponto_ligar_orfas', {}) }

    default:
      throw new ErroPonto('Ação desconhecida.')
  }
}
