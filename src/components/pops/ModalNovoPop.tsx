'use client'
// POPs — criar POP (v1 em rascunho) numa área onde sou dono (ou qualquer, se admin).
// 01/12/2026 (José: "melhora isso e para criar POPs que geram tarefas a cada 1 mês ou a cada 3 meses"):
// o modal pergunta QUANDO o POP acontece. Se for rotina, já cria o agendamento junto
// (POST /api/pops/[id]/agendamentos, o mesmo do Painel): o robô gera a tarefa para o responsável
// em cada data. O agendamento só gera tarefa depois que o POP estiver valendo.
import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Modal, botao, botaoClaro, campo, chamar, rotulo, COR_POPS, br, type Area } from './comum'

type Quando = 'demanda' | 'semanal' | 'm1' | 'm3' | 'm6' | 'm12' | 'outro'
const OPCOES: { id: Quando; label: string; sub: string }[] = [
  { id: 'demanda', label: 'Quando precisar', sub: 'A pessoa faz quando o trabalho aparece' },
  { id: 'semanal', label: 'Toda semana', sub: 'No mesmo dia da semana' },
  { id: 'm1', label: 'Todo mês', sub: 'No mesmo dia do mês' },
  { id: 'm3', label: 'A cada 3 meses', sub: 'Trimestral' },
  { id: 'm6', label: 'A cada 6 meses', sub: 'Semestral' },
  { id: 'm12', label: 'Todo ano', sub: 'Uma vez por ano' },
  { id: 'outro', label: 'Outro intervalo', sub: '2, 4 meses…' },
]
const MESES: Record<string, number> = { m1: 1, m3: 3, m6: 6, m12: 12 }
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

function daquiA(dias: number) {
  const d = new Date(); d.setDate(d.getDate() + dias)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export default function ModalNovoPop({ areas, admin, modeloInicial = false, usuarios = [], onFechar }: {
  areas: Area[]; admin: boolean; modeloInicial?: boolean; usuarios?: { id: string; nome: string }[]; onFechar: () => void
}) {
  const router = useRouter()
  const [area, setArea] = useState(areas[0]?.id || '')
  const [titulo, setTitulo] = useState('')
  const [quando, setQuando] = useState<Quando>('demanda')
  const [outroMeses, setOutroMeses] = useState(2)
  const [inicio, setInicio] = useState(daquiA(7))
  const [responsavel, setResponsavel] = useState('')
  const [periodo, setPeriodo] = useState('365')
  const [modelo, setModelo] = useState(modeloInicial)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  const rotina = !modelo && quando !== 'demanda'
  const meses = quando === 'outro' ? outroMeses : MESES[quando] || 0
  const dataInicio = useMemo(() => new Date(`${inicio}T12:00:00`), [inicio])
  const resumo = !rotina ? '' : quando === 'semanal'
    ? `Toda ${DIAS[dataInicio.getDay()]}, a partir de ${br(inicio)}`
    : `${meses === 1 ? 'Todo mês' : meses === 12 ? 'Todo ano' : `A cada ${meses} meses`}, no dia ${dataInicio.getDate()}, a partir de ${br(inicio)}`
  const nomeResp = usuarios.find((u) => u.id === responsavel)?.nome
  const pronto = !!titulo.trim() && !!area && (!rotina || (!!responsavel && !!inicio))

  const criar = async () => {
    setSalvando(true); setErro('')
    try {
      const r = await chamar<{ pop_id: string; versao_id: string }>('/api/pops', {
        json: { area_id: area, titulo, periodicidade_revisao_dias: Number(periodo), template: modelo },
      })
      if (rotina) {
        const ag = quando === 'semanal'
          ? { recorrencia: 'semanal', dia_semana: dataInicio.getDay(), responsavel_padrao_id: responsavel, inicio_em: inicio }
          : { recorrencia: 'mensal', dia_mes: dataInicio.getDate(), intervalo_meses: meses, responsavel_padrao_id: responsavel, inicio_em: inicio }
        try {
          await chamar(`/api/pops/${r.pop_id}/agendamentos`, { json: ag })
        } catch (e) {
          // O POP já foi criado: segue para o editor e avisa que a rotina ficou para o Painel do POP.
          window.alert(`O POP foi criado, mas a repetição não foi salva: ${(e as Error).message}\nConfigure em "Quando executar", dentro do POP.`)
        }
      }
      router.push(`/pops/${r.pop_id}/editar?versao=${r.versao_id}`)
    } catch (e) { setErro((e as Error).message); setSalvando(false) }
  }

  const pilula = (ativo: boolean) => ({
    font: 'inherit', textAlign: 'left' as const, cursor: 'pointer', borderRadius: 12, padding: '9px 12px', display: 'grid', gap: 2,
    border: `1px solid ${ativo ? COR_POPS : 'var(--portal-border,#e2e8f0)'}`,
    background: ativo ? `color-mix(in srgb, ${COR_POPS} 8%, var(--portal-surface,#fefefe))` : 'var(--portal-surface,#fefefe)',
    color: 'inherit', transition: 'border-color .15s, background .15s',
  })

  return (
    <Modal titulo={modelo ? 'Novo modelo de POP' : 'Novo POP'} onFechar={onFechar}>
      <div style={{ display: 'grid', gap: 16, width: 'min(560px, 100%)' }}>
        <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.6fr)' }}>
          <label><span style={rotulo}>Área</span>
            <select value={area} onChange={(e) => setArea(e.target.value)} style={campo}>
              {areas.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
            </select>
          </label>
          <label><span style={rotulo}>O que é este POP</span>
            <input value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={160} autoFocus style={campo}
              placeholder="Ex.: Manutenção do compressor de ar" />
          </label>
        </div>

        {!modelo && (
          <div>
            <span style={rotulo}>Quando acontece</span>
            <div style={{ display: 'grid', gap: 8, gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
              {OPCOES.map((o) => (
                <button key={o.id} type="button" style={pilula(quando === o.id)} aria-pressed={quando === o.id} onClick={() => setQuando(o.id)}>
                  <span style={{ fontSize: 14, fontWeight: 500 }}>{o.label}</span>
                  <span style={{ fontSize: 12 }}>{o.sub}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {rotina && (
          <div style={{ display: 'grid', gap: 12, padding: 14, borderRadius: 14, background: `color-mix(in srgb, ${COR_POPS} 5%, var(--portal-surface,#fefefe))`,
            border: `1px solid color-mix(in srgb, ${COR_POPS} 25%, transparent)` }}>
            <div style={{ display: 'grid', gap: 12, gridTemplateColumns: quando === 'outro' ? '1fr 1fr 1fr' : '1fr 1fr' }}>
              {quando === 'outro' && (
                <label><span style={rotulo}>A cada</span>
                  <select value={outroMeses} onChange={(e) => setOutroMeses(Number(e.target.value))} style={campo}>
                    {[2, 4, 5, 8, 9, 18, 24].map((n) => <option key={n} value={n}>{n} meses</option>)}
                  </select>
                </label>
              )}
              <label><span style={rotulo}>Primeira vez</span>
                <input type="date" value={inicio} min={daquiA(0)} onChange={(e) => setInicio(e.target.value)} style={campo} />
              </label>
              <label><span style={rotulo}>Quem recebe a tarefa</span>
                <select value={responsavel} onChange={(e) => setResponsavel(e.target.value)} style={campo}>
                  <option value="">Escolha</option>
                  {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
                </select>
              </label>
            </div>
            <div style={{ fontSize: 14, lineHeight: 1.5 }}>
              <span style={{ fontWeight: 500 }}>{resumo}</span>
              {nomeResp ? `, o portal cria a tarefa para ${nomeResp.split(' ')[0]}` : ', o portal cria a tarefa para quem você escolher'}.
              {' '}Começa a valer quando o POP for colocado em prática.
            </div>
          </div>
        )}

        <details>
          <summary style={{ cursor: 'pointer', fontSize: 13.5, color: COR_POPS }}>Mais opções</summary>
          <div style={{ display: 'grid', gap: 12, paddingTop: 12 }}>
            <label><span style={rotulo}>Conferir se o POP ainda está certo a cada</span>
              <select value={periodo} onChange={(e) => setPeriodo(e.target.value)} style={campo}>
                <option value="90">3 meses</option><option value="180">6 meses</option>
                <option value="365">1 ano</option><option value="730">2 anos</option>
              </select>
            </label>
            {admin && (
              <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 14 }}>
                <input type="checkbox" checked={modelo} onChange={(e) => setModelo(e.target.checked)} style={{ marginTop: 3 }} />
                <span>Modelo da biblioteca: não é feito por ninguém, serve de ponto de partida para as áreas copiarem.</span>
              </label>
            )}
            {!modeloInicial && (
              <Link href="/pops/modelos" onClick={onFechar} style={{ fontSize: 14, color: COR_POPS }}>Ou comece de um modelo pronto</Link>
            )}
          </div>
        </details>

        <div style={{ fontSize: 13 }}>O código (ex.: OFI-004) sai sozinho. O POP nasce em rascunho e só vale depois de colocado em prática.</div>
        {erro && <div style={{ color: '#dc2626', fontSize: 13 }}>{erro}</div>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button onClick={onFechar} style={botaoClaro()}>Cancelar</button>
          <button onClick={criar} disabled={salvando || !pronto} style={{ ...botao(COR_POPS), opacity: salvando || !pronto ? .5 : 1 }}>
            {salvando ? 'Criando…' : 'Criar e escrever os passos'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
