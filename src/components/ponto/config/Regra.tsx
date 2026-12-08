'use client'
// Ponto › Configuração › Regra: tolerâncias e limites que o motor usa, por empresa e com vigência (de/até).
// Salvar cria uma regra nova "a partir de" uma data; o passado continua com a regra antiga. Tem que ser igual ao Pontotel.
import { useState } from 'react'
import type { Regra as TRegra, TelaConfig } from '@/lib/ponto/tipos'
import { dataBR, dataSP } from '@/lib/ponto/formato'
import { Botao, campo } from '@/components/ponto/comum'
import { cartao, Retorno, rotulo, useAcao } from './acao'

type Campo = keyof Pick<TRegra, 'tolerancia_marcacao_min' | 'tolerancia_diaria_min' | 'intervalo_minimo_min' | 'intervalo_tolerancia_min'
  | 'intervalo_maximo_min' | 'interjornada_minima_min' | 'jornada_maxima_min' | 'dedup_seg' | 'excecao_atraso_min'>

const CAMPOS: { k: Campo; nome: string; un: string; ajuda: string }[] = [
  { k: 'tolerancia_marcacao_min', nome: 'Tolerância por batida', un: 'min', ajuda: 'Diferença em cada batida que não conta como atraso/extra.' },
  { k: 'tolerancia_diaria_min', nome: 'Tolerância por dia', un: 'min', ajuda: 'Soma das diferenças do dia que ainda é ignorada.' },
  { k: 'intervalo_minimo_min', nome: 'Almoço mínimo', un: 'min', ajuda: 'Normalmente 60.' },
  { k: 'intervalo_tolerancia_min', nome: 'Tolerância do almoço', un: 'min', ajuda: 'Almoço um pouco curto que ainda é aceito.' },
  { k: 'intervalo_maximo_min', nome: 'Almoço máximo', un: 'min', ajuda: 'Normalmente 120.' },
  { k: 'interjornada_minima_min', nome: 'Descanso mínimo entre um dia e outro', un: 'min', ajuda: 'Normalmente 660 (11h).' },
  { k: 'jornada_maxima_min', nome: 'Jornada máxima no dia', un: 'min', ajuda: 'Normalmente 600 (10h).' },
  { k: 'dedup_seg', nome: 'Batida repetida: juntar se até', un: 'seg', ajuda: 'Duas batidas dentro desse tempo viram uma.' },
  { k: 'excecao_atraso_min', nome: 'Atraso vira pendência a partir de', un: 'min', ajuda: 'Abaixo disso o atraso só aparece, sem pendência.' },
]

const vigente = (rs: TRegra[], hoje: string) =>
  rs.find((r) => r.de <= hoje && (!r.ate || r.ate >= hoje)) ?? rs[0] ?? null

function FormRegra({ empresa, r }: { empresa: 'NOVA' | 'CASTRO'; r: TRegra | null }) {
  const [vals, setVals] = useState<Record<string, string>>(() => Object.fromEntries(CAMPOS.map((c) => [c.k, r ? String(r[c.k]) : ''])))
  const [desde, setDesde] = useState(dataSP())
  const [conferido, setConferido] = useState(r?.conferido_pontotel_em ?? '')
  const { rodar, ocupado, erroDe, okDe } = useAcao()
  const chave = 'regra-' + empresa

  return (
    <div className={cartao}>
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <h3 className="text-[16px]" style={{ fontWeight: 650 }}>{empresa}</h3>
        <p className="text-[13px] text-zinc-600">
          {r ? <>Vale de <b>{dataBR(r.de)}</b> {r.ate ? <>até <b>{dataBR(r.ate)}</b></> : 'em diante'} · conferido com o Pontotel em <b>{dataBR(r.conferido_pontotel_em)}</b></> : 'Sem regra cadastrada.'}
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {CAMPOS.map((c) => {
          const mudou = r && vals[c.k] !== String(r[c.k])
          return (
            <label key={c.k} className="block">
              <span className={rotulo}>{c.nome}</span>
              <div className="flex items-center gap-2">
                <input type="number" min={0} max={1440} inputMode="numeric" value={vals[c.k]}
                  onChange={(e) => setVals((v) => ({ ...v, [c.k]: e.target.value }))}
                  className={`${campo} w-[110px] tabular-nums ${mudou ? 'border-amber-500 bg-amber-50' : ''}`} />
                <span className="text-[13px] text-zinc-500">{c.un}</span>
              </div>
              <span className="block text-[12px] text-zinc-500 mt-0.5">{c.ajuda}</span>
            </label>
          )
        })}
      </div>
      <div className="flex flex-wrap items-end gap-3 mt-4 pt-4 border-t border-zinc-100">
        <label><span className={rotulo}>Vale a partir de</span>
          <input type="date" className={campo} value={desde} onChange={(e) => setDesde(e.target.value)} /></label>
        <label><span className={rotulo}>Conferido com o Pontotel em</span>
          <input type="date" className={campo} value={conferido} onChange={(e) => setConferido(e.target.value)} /></label>
        <Botao tipo="principal" carregando={ocupado === chave}
          onClick={() => rodar(chave, {
            acao: 'regra_salvar', empresa, desde, conferido_em: conferido || null,
            valores: Object.fromEntries(CAMPOS.map((c) => [c.k, vals[c.k] === '' ? null : Number(vals[c.k])])),
          }, 'Regra salva. Os dias a partir dessa data serão recalculados.')}>
          Salvar regra de {empresa}
        </Botao>
      </div>
      <Retorno erro={erroDe(chave)} ok={okDe(chave)} />
    </div>
  )
}

export default function Regra({ cfg }: { cfg: TelaConfig }) {
  const hoje = dataSP()
  return (
    <div className="space-y-5">
      <p className="rounded-xl bg-amber-50 border border-amber-300 px-4 py-3 text-[14px] text-amber-950" style={{ fontWeight: 600 }}>
        Atenção: estes valores devem ser idênticos aos do Pontotel. Se forem diferentes, os saldos daqui não vão bater com a folha.
      </p>
      {(['NOVA', 'CASTRO'] as const).map((emp) => {
        const rs = cfg.regras.filter((r) => r.empresa_ponto === emp).sort((a, b) => b.de.localeCompare(a.de))
        const v = vigente(rs, hoje)
        const antigas = rs.filter((r) => r !== v)
        return (
          <div key={emp} className="space-y-3">
            <FormRegra key={(v?.id ?? 'nova') + emp} empresa={emp} r={v} />
            {antigas.length > 0 && (
              <details className="rounded-2xl border border-zinc-200 bg-white px-4 py-3">
                <summary className="cursor-pointer text-[13.5px] min-h-[28px]" style={{ fontWeight: 600 }}>Outras regras de {emp} ({antigas.length})</summary>
                <ul className="mt-2 divide-y divide-zinc-100">
                  {antigas.map((r) => (
                    <li key={r.id} className="py-2 text-[13px]">
                      <p style={{ fontWeight: 600 }}>{dataBR(r.de)} {r.ate ? `a ${dataBR(r.ate)}` : 'em diante'}{r.de > hoje ? ' (futura)' : ''}</p>
                      <p className="text-zinc-600 tabular-nums">
                        {CAMPOS.map((c) => `${c.nome}: ${r[c.k]} ${c.un}`).join(' · ')}
                      </p>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        )
      })}
    </div>
  )
}
