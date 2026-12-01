'use client'
// Trabalhe na Nova Tratores — portal.novatratores.../vagas (José, 30/11/2026).
// Página PÚBLICA (fora do (portal), sem login): o candidato preenche em 4 passos e anexa o currículo.
// O arquivo sobe direto no bucket privado com link assinado (rota /api/vagas); os dados caem em
// rh_curriculos com origem 'site' e aparecem em Administração → Currículos.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { FileText, Upload, Check } from 'lucide-react'
import { CSS } from './estilo'
import { supabase } from '@/lib/supabase'
import { AREAS, CNH, COMO_SOUBE, ESCOLARIDADE, MAX_ARQUIVO_MB, TIPOS_ARQUIVO, VAGAS } from '@/lib/rh/vagas'

const PASSOS = ['Você', 'Vaga', 'Experiência', 'Currículo']
const UFS = ['SP', 'MG', 'PR', 'MS', 'GO', 'RJ', 'SC', 'RS', 'MT', 'BA', 'Outro']

const mascaraCel = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 11)
  if (d.length <= 2) return d ? `(${d}` : ''
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}

type Form = {
  nome: string; celular: string; email: string; cidade: string; estado: string; nascimento: string
  vaga: string; escolaridade: string; cnh: string; areas: string[]; anos_experiencia: string
  ultima_empresa: string; ultimo_cargo: string; pretensao: string; disponivel_imediato: string
  como_soube: string; sobre: string; consentimento: boolean; hp: string
  indicado_por: string; conhece_alguem: string; conhece_quem: string
}
const INICIO: Form = { nome: '', celular: '', email: '', cidade: '', estado: 'SP', nascimento: '', vaga: '', escolaridade: '',
  cnh: '', areas: [], anos_experiencia: '', ultima_empresa: '', ultimo_cargo: '', pretensao: '', disponivel_imediato: '',
  como_soube: '', sobre: '', consentimento: false, hp: '', indicado_por: '', conhece_alguem: '', conhece_quem: '' }

export default function VagasPage() {
  const [passo, setPasso] = useState(0)
  const [f, setF] = useState<Form>(INICIO)
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [arrastando, setArrastando] = useState(false)
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState('')
  const [pronto, setPronto] = useState(false)
  const t0 = useRef(Date.now())
  const quemEditado = useRef(false) // o candidato mexeu no "Quem?": a indicação para de copiar para lá
  const topo = useRef<HTMLDivElement>(null)

  // etiqueta "Vagas para ___": troca a cada 2,2 s; o fundo vermelho anima até a largura da palavra nova
  const [iVaga, setIVaga] = useState(0)
  const [largRoda, setLargRoda] = useState<number | null>(null)
  const medidor = useRef<HTMLElement>(null)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = setInterval(() => setIVaga((i) => (i + 1) % VAGAS.length), 2200)
    return () => clearInterval(t)
  }, [])
  useLayoutEffect(() => {
    const medir = () => { if (medidor.current) setLargRoda(medidor.current.offsetWidth) }
    medir()
    document.fonts?.ready.then(medir) // a fonte do site carrega depois e muda a largura
  }, [iVaga])

  // /vagas?previa (ou rodando no computador, localhost) → para a equipe ver todos os passos: sem campos obrigatórios e o "Enviar" não grava nada
  const [previa, setPrevia] = useState(false)
  useEffect(() => { document.title = 'Trabalhe conosco · Nova Tratores'; setPrevia(new URLSearchParams(location.search).has('previa') || location.hostname === 'localhost') }, [])
  useEffect(() => { topo.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }, [passo, pronto])

  const set = <K extends keyof Form>(k: K, v: Form[K]) => { setF((x) => ({ ...x, [k]: v })); setErro('') }
  const marcaArea = (a: string) => set('areas', f.areas.includes(a) ? f.areas.filter((x) => x !== a) : [...f.areas, a])

  const escolherArquivo = (file: File | undefined | null) => {
    if (!file) return
    if (!TIPOS_ARQUIVO.includes(file.type)) return setErro('Envie em PDF, Word ou foto.')
    if (file.size > MAX_ARQUIVO_MB * 1024 * 1024) return setErro(`O arquivo passa de ${MAX_ARQUIVO_MB} MB.`)
    setArquivo(file); setErro('')
  }

  const conferir = (p: number): string => {
    if (previa) return ''
    if (p === 0) {
      if (f.nome.trim().split(/\s+/).length < 2) return 'Coloque seu nome e sobrenome.'
      if (f.celular.replace(/\D/g, '').length < 10) return 'Coloque seu WhatsApp com DDD.'
      if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) return 'Confira o e-mail.'
      if (!f.cidade.trim()) return 'Em qual cidade você mora?'
    }
    if (p === 1 && !f.vaga) return 'Escolha uma vaga.'
    if (p === 3 && !arquivo) return 'Anexe seu currículo.'
    if (p === 3 && !f.consentimento) return 'Marque que concorda em guardarmos seus dados.'
    return ''
  }
  const avancar = () => { const e = conferir(passo); if (e) return setErro(e); setPasso((p) => p + 1) }

  const enviar = async () => {
    const e = conferir(3); if (e) return setErro(e)
    setErro('')
    if (previa) { setPronto(true); return } // prévia: só mostra a tela final
    try {
      let arquivo_path: string | null = null
      if (arquivo) {
        setEnviando('Enviando o currículo...')
        const r = await fetch('/api/vagas', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ acao: 'upload', nome: arquivo.name, tipo: arquivo.type, tamanho: arquivo.size }) })
        const j = await r.json()
        if (!r.ok) throw new Error(j.error)
        const up = await supabase.storage.from('rh-documentos').uploadToSignedUrl(j.path, j.token, arquivo, { contentType: arquivo.type })
        if (up.error) throw new Error('O arquivo não subiu. Confira sua internet e tente de novo.')
        arquivo_path = j.path
      }
      setEnviando('Enviando seus dados...')
      const r = await fetch('/api/vagas', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ acao: 'enviar', ...f, arquivo_path, arquivo_nome: arquivo?.name, t0: t0.current }) })
      const j = await r.json()
      if (!r.ok) throw new Error(j.error)
      setPronto(true)
    } catch (err) {
      setErro(err instanceof Error && err.message ? err.message : 'Não deu certo. Tente de novo.')
    }
    setEnviando('')
  }

  const primeiroNome = f.nome.trim().split(/\s+/)[0] || ''

  return (
    <div className="vg">
      <style>{CSS}</style>
      {/* metade da foto (no celular vira o topo): trator Mahindra 86-110P ao pôr do sol (foto do consórcio Supersafra), foto do site novo */}
      <aside className="vg-foto">
        <img className="vg-foto-img" src="/vagas/trator-por-do-sol.jpg" alt="Trator Mahindra 86-110P no campo ao pôr do sol" />
        <div className="vg-foto-sombra" />
        <a href="https://novatratores.com.br" aria-label="Nova Tratores, página inicial" className="vg-logo-link"><img src="/vagas/logo-branco.png" alt="Nova Tratores" className="vg-logo" /></a>
        <div className="vg-foto-txt">
          <p className="vg-sobre">Trabalhe conosco</p>
          <h1>Faça parte do time</h1>
          <div className="vg-roda-linha" aria-hidden>
            <span>Vagas para</span>
            {/* a largura do fundo vermelho acompanha a palavra (medida no "medidor" escondido) */}
            <div className="vg-roda" style={largRoda ? { width: largRoda } : undefined}>
              <b key={iVaga} className="vg-roda-palavra">{VAGAS[iVaga].nome}</b>
              <b ref={medidor} className="vg-roda-medidor">{VAGAS[iVaga].nome}</b>
            </div>
          </div>
        </div>
      </aside>

      <div className="vg-lado">
      <div ref={topo} />
      {previa && <p className="vg-previa">Modo prévia: clique em qualquer passo. Nada é gravado.</p>}
      <p className="vg-lead">Preencha em 4 passos e anexe seu currículo. Leva uns 3 minutos.</p>
      <main className="vg-caixa">
        {pronto ? (
          <div className="vg-fim">
            <div className="vg-ok"><Check size={36} strokeWidth={3} /></div>
            <h2>Recebemos, {primeiroNome}!</h2>
            <p>Seu currículo para <b>{f.vaga}</b> está com a nossa equipe. Se o seu perfil combinar, chamamos você no WhatsApp <b>{f.celular}</b>.</p>
            <p className="vg-mudo">Boa sorte!</p>
            <a className="vg-bt vg-bt-sec" href="https://novatratores.com.br">Conhecer a Nova Tratores</a>
          </div>
        ) : (
          <>
            <ol className="vg-passos">
              {PASSOS.map((p, i) => (
                <li key={p} className={i < passo ? 'feito' : i === passo ? 'atual' : ''}>
                  <button type="button" disabled={!previa && i > passo} onClick={() => (previa || i < passo) && setPasso(i)}>
                    <span>{i < passo ? '✓' : i + 1}</span><em>{p}</em>
                  </button>
                </li>
              ))}
            </ol>
            <div className="vg-barra"><i style={{ width: `${((passo + 1) / PASSOS.length) * 100}%` }} /></div>

            <div className="vg-tela" key={passo}>
              {passo === 0 && (
                <>
                  <h2>Conta pra gente quem é você</h2>
                  <div className="vg-grade">
                    <label className="vg-campo largo">Nome completo *<input autoComplete="name" value={f.nome} onChange={(e) => set('nome', e.target.value)} placeholder="Seu nome e sobrenome" /></label>
                    <label className="vg-campo">WhatsApp *<input inputMode="tel" autoComplete="tel" value={f.celular} onChange={(e) => set('celular', mascaraCel(e.target.value))} placeholder="(14) 99999-1234" /></label>
                    <label className="vg-campo">E-mail<input type="email" autoComplete="email" value={f.email} onChange={(e) => set('email', e.target.value)} placeholder="opcional" /></label>
                    <label className="vg-campo">Cidade *<input autoComplete="address-level2" value={f.cidade} onChange={(e) => set('cidade', e.target.value)} /></label>
                    <label className="vg-campo curto">Estado<select value={f.estado} onChange={(e) => set('estado', e.target.value)}>{UFS.map((u) => <option key={u}>{u}</option>)}</select></label>
                    <label className="vg-campo">Data de nascimento<input type="date" value={f.nascimento} onChange={(e) => set('nascimento', e.target.value)} /></label>
                    {/* campo escondido: pessoa não vê; robô preenche */}
                    <input className="vg-hp" tabIndex={-1} autoComplete="off" value={f.hp} onChange={(e) => set('hp', e.target.value)} aria-hidden />
                  </div>
                </>
              )}

              {passo === 1 && (
                <>
                  <h2>Qual vaga você quer?</h2>
                  <div className="vg-vagas">
                    {VAGAS.map((v) => (
                      <button type="button" key={v.nome} className={`vg-vaga ${f.vaga === v.nome ? 'on' : ''}`} onClick={() => set('vaga', v.nome)}>
                        <b>{v.nome}</b><small>{v.frase}</small>
                        <span className="vg-check">✓</span>
                      </button>
                    ))}
                  </div>
                </>
              )}

              {passo === 2 && (
                <>
                  <h2>Sua experiência</h2>
                  <p className="vg-dica">Nada aqui é obrigatório, mas ajuda a gente a te encontrar quando abrir a vaga certa.</p>
                  <div className="vg-campo largo">Já trabalhou com
                    <div className="vg-chips">{AREAS.map((a) => <button type="button" key={a} className={`vg-chip ${f.areas.includes(a) ? 'on' : ''}`} onClick={() => marcaArea(a)}>{a}</button>)}</div>
                  </div>
                  <div className="vg-grade">
                    <label className="vg-campo">Anos de experiência<input inputMode="numeric" value={f.anos_experiencia} onChange={(e) => set('anos_experiencia', e.target.value.replace(/\D/g, '').slice(0, 2))} placeholder="Ex.: 5" /></label>
                    <label className="vg-campo">Escolaridade<select value={f.escolaridade} onChange={(e) => set('escolaridade', e.target.value)}><option value="">Escolha...</option>{ESCOLARIDADE.map((v) => <option key={v}>{v}</option>)}</select></label>
                    <label className="vg-campo">Último emprego<input value={f.ultima_empresa} onChange={(e) => set('ultima_empresa', e.target.value)} placeholder="Empresa" /></label>
                    <label className="vg-campo">Cargo<input value={f.ultimo_cargo} onChange={(e) => set('ultimo_cargo', e.target.value)} placeholder="O que você fazia" /></label>
                  </div>
                  <div className="vg-campo largo">CNH
                    <div className="vg-chips">{CNH.map((c) => <button type="button" key={c} className={`vg-chip ${f.cnh === c ? 'on' : ''}`} onClick={() => set('cnh', f.cnh === c ? '' : c)}>{c}</button>)}</div>
                  </div>
                  <div className="vg-grade">
                    <label className="vg-campo">Pretensão salarial (R$)<input inputMode="decimal" value={f.pretensao} onChange={(e) => set('pretensao', e.target.value)} placeholder="Ex.: 2.500" /></label>
                    <div className="vg-campo">Pode começar logo?
                      <div className="vg-chips">{[['sim', 'Sim'], ['nao', 'Não']].map(([k, n]) => <button type="button" key={k} className={`vg-chip ${f.disponivel_imediato === k ? 'on' : ''}`} onClick={() => set('disponivel_imediato', f.disponivel_imediato === k ? '' : k)}>{n}</button>)}</div>
                    </div>
                  </div>
                </>
              )}

              {passo === 3 && (
                <>
                  <h2>Agora o seu currículo</h2>
                  <label className={`vg-drop ${arrastando ? 'arrasta' : ''} ${arquivo ? 'tem' : ''}`}
                    onDragOver={(e) => { e.preventDefault(); setArrastando(true) }} onDragLeave={() => setArrastando(false)}
                    onDrop={(e) => { e.preventDefault(); setArrastando(false); escolherArquivo(e.dataTransfer.files?.[0]) }}>
                    <input type="file" hidden accept=".pdf,.doc,.docx,image/*" onChange={(e) => escolherArquivo(e.target.files?.[0])} />
                    {arquivo ? (
                      <><span className="vg-drop-ic"><FileText size={30} /></span><b>{arquivo.name}</b><small>{(arquivo.size / 1024 / 1024).toFixed(1)} MB · toque para trocar</small></>
                    ) : (
                      <><span className="vg-drop-ic"><Upload size={30} /></span><b>Toque para anexar</b><small>PDF, Word ou foto do currículo · até {MAX_ARQUIVO_MB} MB</small></>
                    )}
                  </label>
                  <label className="vg-campo largo">Quer contar algo mais? <textarea rows={3} value={f.sobre} onChange={(e) => set('sobre', e.target.value)} placeholder="Ex.: tenho curso de hidráulica, moro perto da loja..." /></label>
                  <div className="vg-campo largo">Como soube da vaga?
                    <div className="vg-chips">{COMO_SOUBE.map((c) => <button type="button" key={c} className={`vg-chip ${f.como_soube === c ? 'on' : ''}`} onClick={() => set('como_soube', f.como_soube === c ? '' : c)}>{c}</button>)}</div>
                  </div>
                  {f.como_soube === 'Indicação' && (
                    <label className="vg-campo largo vg-surge">Quem indicou você?
                      <input value={f.indicado_por} placeholder="Nome de quem indicou"
                        onChange={(e) => { const v = e.target.value; setF((x) => ({ ...x, indicado_por: v, conhece_quem: quemEditado.current ? x.conhece_quem : v })); setErro('') }} />
                    </label>
                  )}
                  <div className="vg-campo largo">Conhece alguém que trabalha na Nova Tratores?
                    <div className="vg-chips">{[['sim', 'Sim'], ['nao', 'Não']].map(([k, n]) => (
                      <button type="button" key={k} className={`vg-chip ${f.conhece_alguem === k ? 'on' : ''}`}
                        onClick={() => setF((x) => ({ ...x, conhece_alguem: x.conhece_alguem === k ? '' : k,
                          // ao marcar Sim, já vem com o nome da indicação (se o candidato ainda não escreveu outro)
                          conhece_quem: k === 'sim' && !x.conhece_quem ? x.indicado_por : x.conhece_quem }))}>{n}</button>
                    ))}</div>
                  </div>
                  {f.conhece_alguem === 'sim' && (
                    <label className="vg-campo largo vg-surge">Quem?
                      <input value={f.conhece_quem} placeholder="Nome (e setor, se souber)"
                        onChange={(e) => { quemEditado.current = true; set('conhece_quem', e.target.value) }} />
                    </label>
                  )}
                  <label className="vg-aceite">
                    <input type="checkbox" checked={f.consentimento} onChange={(e) => set('consentimento', e.target.checked)} />
                    <span>Concordo que a Nova Tratores guarde meus dados e meu currículo para processos seletivos e entre em contato comigo.</span>
                  </label>
                </>
              )}
            </div>

            {erro && <div className="vg-erro">{erro}</div>}

            <div className="vg-nav">
              {passo > 0 ? <button type="button" className="vg-volta" onClick={() => { setErro(''); setPasso((p) => p - 1) }} disabled={!!enviando}>Voltar</button> : <span />}
              {passo < PASSOS.length - 1
                ? <button type="button" className="vg-bt" onClick={avancar}>Continuar →</button>
                : <button type="button" className="vg-bt" onClick={enviar} disabled={!!enviando}>{enviando || 'Enviar candidatura'}</button>}
            </div>
          </>
        )}
      </main>
      <footer className="vg-rodape">Nova Tratores · Concessionária Mahindra · Piraju/SP</footer>
      </div>
    </div>
  )
}

