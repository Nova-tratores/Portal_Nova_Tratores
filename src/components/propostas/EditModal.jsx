'use client'
import { useState, useEffect, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import { fetchAuth } from '@/lib/auth/client'
import { Copy, Trash2, FileDown, X, History, Search, Link2, Unlink, Send } from 'lucide-react'
import { useAuditLog } from '@/hooks/useAuditLog'
import HistoricoProposta from './HistoricoProposta'
import PagamentoProposta, { carregarPagamentoProposta, salvarPagamentoProposta, pagamentoVazio } from './PagamentoProposta'
import PedidoMaquinaDaProposta from './PedidoMaquinaDaProposta'
import ItensProposta from './ItensProposta'
import AcompanhamentoProposta from './AcompanhamentoProposta'
import EnviarProposta from './EnviarProposta'
import { resumoCondicoes, PAGAMENTO_VAZIO } from '@/lib/propostas/pagamento'
import { STATUS_PERDIDO } from './MotivoPerdaModal'
import { carregarItens, salvarItens, cabecalhoDosItens, conferirItens, totaisItens, formatBRL } from '@/lib/propostas/itens'
import { gerarPdfProposta, nomeArquivoPdf } from '@/lib/propostas/pdf-proposta'

// Colunas que só existem na view v_formulario (aging/cores). NÃO podem ir num
// INSERT/UPDATE da tabela "Formulario" — o PostgREST recusa coluna inexistente.
const COLS_VIEW = ['status_ui', 'dias_na_fase', 'dias_total', 'cor_hex', 'em_aberto', 'status_ordem', 'probabilidade', 'vendedor_nome', 'fabrica_custo', 'fabrica_pedido_id', 'tag_nome', 'tag_cor']
const semColsView = (obj) => { const o = { ...obj }; for (const k of COLS_VIEW) delete o[k]; return o }
const semAcento = (s) => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const dataHora = (iso) => { try { return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(iso)) } catch { return '' } }
const CANAL = { whatsapp: 'WhatsApp', email: 'e-mail', pdf: 'PDF baixado' }
// Fora do componente: declarado dentro, o React remontaria o input a cada letra (perde o foco).
function Campo({ l, children, className = '' }) {
  return <label className={`flex flex-col gap-1 ${className}`}><span className="text-[11px] font-semibold text-zinc-800">{l}</span>{children}</label>
}
function Sec({ n, children }) {
  return (
    <div className="flex items-center gap-2.5 mt-6 mb-3">
      <span className="w-[22px] h-[22px] flex items-center justify-center rounded-[7px] bg-red-50 text-red-600 border border-red-200 text-[11px] font-bold shrink-0">{n}</span>
      <span className="text-[14px] font-semibold text-zinc-800">{children}</span>
      <span className="flex-1 h-px bg-zinc-100" />
    </div>
  )
}

// onSaved(): a lista recarrega (sem recarregar a página). onAbrir(p): abre outra proposta.
export default function EditModal({ proposal, onClose, onSaved, onAbrir, soPdf = false, onPdf = null }) {
  const [formData, setFormData] = useState(proposal || {})
  const [itens, setItens] = useState(null)          // null = carregando
  const [showHist, setShowHist] = useState(false)
  const [showEnviar, setShowEnviar] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [erros, setErros] = useState([])
  const [listaVendedores, setListaVendedores] = useState([])
  const [listaMotivos, setListaMotivos] = useState([])
  const [listaTags, setListaTags] = useState([])
  const [listaPedidos, setListaPedidos] = useState([])
  const [outras, setOutras] = useState([])          // outras propostas do mesmo cliente
  const [doPedido, setDoPedido] = useState(false)   // ligada a pedido do app do vendedor
  const [buscaPed, setBuscaPed] = useState('')
  const [showPed, setShowPed] = useState(false)
  const pedRef = useRef(null)
  const { log } = useAuditLog()
  const [pagamento, setPagamento] = useState(PAGAMENTO_VAZIO)
  const [pagamentoInicial, setPagamentoInicial] = useState(null)
  const [pagMigracao, setPagMigracao] = useState(false)

  useEffect(() => {
    // formData nasce de `proposal` (o pai troca a `key` ao abrir outra proposta)
    if (!proposal) return
    carregarItens(proposal).then(setItens)
    carregarPagamentoProposta(proposal.id).then(({ pagamento: pg, migracaoFaltando }) => {
      setPagMigracao(!!migracaoFaltando)
      setPagamentoInicial(pg)
      setPagamento(pg || PAGAMENTO_VAZIO)
    })
    if (soPdf) return
    // veio de pedido do vendedor? então ao salvar o PDF dele no app é trocado
    fetchAuth(`/api/propostas/pedidos?proposta=${proposal.id}`).then(r => r.json()).then(j => setDoPedido(!!j.ligado)).catch(() => null)
    ;(async () => {
      const [vends, mots, peds, tags] = await Promise.all([
        supabase.from('vendedores').select('id,nome').eq('ativo', true).order('nome'),
        supabase.from('motivo_perda').select('*').eq('ativo', true).order('id'),
        supabase.from('v_proposta_fabrica').select('id,cliente,marca,modelo,status').order('id', { ascending: false }),
        supabase.from('proposta_tags').select('*').order('nome'),
      ])
      if (vends.data) setListaVendedores(vends.data)
      if (mots.data) setListaMotivos(mots.data)
      if (peds.data) setListaPedidos(peds.data)
      if (tags.data) setListaTags(tags.data)
      // mesmo cliente: pelo documento (só dígitos) ou, sem documento, pelo nome
      const doc = String(proposal['Cpf/Cpnj'] || '').replace(/\D/g, '')
      let q = supabase.from('v_formulario').select('id, Cliente, Marca, Modelo, Valor_Total, status, criado_em').is('deleted_at', null).neq('id', proposal.id).order('id', { ascending: false }).limit(20)
      q = doc.length >= 11 ? q.eq('cliente_doc_norm', doc) : q.eq('Cliente', proposal.Cliente || '\u0000')
      const { data: o } = await q
      setOutras(o || [])
    })()
  }, [proposal, soPdf])

  useEffect(() => {
    const onDoc = (e) => { if (pedRef.current && !pedRef.current.contains(e.target)) setShowPed(false) }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  const terminou = () => { onSaved?.(); onClose?.() }

  const pedidoVinculado = listaPedidos.find(p => String(p.id) === String(formData.id_fabrica_ref || ''))

  const vincularPedido = async (ped) => {
    const { error } = await supabase.from('Formulario').update({ id_fabrica_ref: String(ped.id) }).eq('id', proposal.id)
    if (error) { alert('Erro ao vincular: ' + error.message); return }
    await log({ sistema: 'Proposta Comercial', acao: 'editar', entidade: 'proposta', entidade_id: String(proposal.id), entidade_label: formData.Cliente, detalhes: { alteracoes: [{ campo: 'id_fabrica_ref', de: String(formData.id_fabrica_ref || ''), para: String(ped.id) }] } })
    setFormData(f => ({ ...f, id_fabrica_ref: String(ped.id) })); setShowPed(false); onSaved?.()
  }
  const desvincularPedido = async () => {
    const antigo = formData.id_fabrica_ref
    if (!antigo) return
    if (!confirm('Desvincular esta proposta do pedido de fábrica #' + antigo + '?')) return
    const { error } = await supabase.from('Formulario').update({ id_fabrica_ref: '' }).eq('id', proposal.id)
    if (error) { alert('Erro ao desvincular: ' + error.message); return }
    // O trigger só LIGA convertido; ao desvincular, desliga se nenhuma proposta ATIVA referencia mais o pedido.
    const { count } = await supabase.from('Formulario').select('id', { count: 'exact', head: true }).eq('id_fabrica_ref', String(antigo)).is('deleted_at', null)
    if (!count) await supabase.from('Proposta_Fabrica').update({ convertido: false }).eq('id', Number(antigo))
    await log({ sistema: 'Proposta Comercial', acao: 'editar', entidade: 'proposta', entidade_id: String(proposal.id), entidade_label: formData.Cliente, detalhes: { alteracoes: [{ campo: 'id_fabrica_ref', de: String(antigo), para: '' }] } })
    setFormData(f => ({ ...f, id_fabrica_ref: '' })); onSaved?.()
  }

  const handleTrash = async () => {
    if (!confirm('Mover esta proposta para a lixeira?')) return
    const { error } = await supabase.from('Formulario').update({ deleted_at: new Date().toISOString() }).eq('id', proposal.id)
    if (error) { alert('Erro ao mover: ' + error.message); return }
    await log({ sistema: 'Proposta Comercial', acao: 'lixeira', entidade: 'proposta', entidade_id: String(proposal.id), entidade_label: proposal.Cliente })
    terminou()
  }

  const handleDuplicar = async () => {
    if (!itens) return
    if (!confirm("Duplicar esta proposta? A cópia nasce em 'Enviar proposta'.")) return
    const copia = semColsView({ ...formData, ...cabecalhoDosItens(itens) })
    copia.vendedor_id = formData.vendedor_id ? Number(formData.vendedor_id) : null
    for (const k of ['id', 'created_at', 'criado_em', 'atualizado_em', 'status_desde', 'id_fabrica_ref', 'enviada_em', 'enviada_canal', 'fechado_em', 'motivo_perda_id', 'concorrente', 'concorrente_valor', 'motivo_perda_obs']) delete copia[k]
    copia.status = 'Enviar Proposta'
    const { data, error } = await supabase.from('Formulario').insert([copia]).select('id').single()
    if (error) { alert('Erro ao duplicar: ' + error.message); return }
    await salvarItens(data.id, itens)
    await log({ sistema: 'Proposta Comercial', acao: 'criar', entidade: 'proposta', entidade_id: String(data.id), entidade_label: copia.Cliente, detalhes: { origem: proposal.id } })
    onSaved?.()
    if (onAbrir) { const { data: nova } = await supabase.from('v_formulario').select('*').eq('id', data.id).maybeSingle(); if (nova) onAbrir(nova) }
    else onClose?.()
  }

  // PDF: a proposta como está na tela (mesmo sem salvar)
  const handlePrint = async () => {
    const its = itens || await carregarItens(proposal)
    let obs = String(pagamento?.obs || '').trim()
    if (!obs && formData?.id) {
      try { obs = String((await carregarPagamentoProposta(formData.id))?.pagamento?.obs || '').trim() } catch { /* sem obs */ }
    }
    let doc
    try { doc = await gerarPdfProposta({ proposta: formData, itens: its, obsPagamento: obs }) }
    catch (e) { alert('Não foi possível gerar o PDF:\n\n' + (e?.message || e)); return }
    if (soPdf) {
      const url = String(doc.output('bloburl'))
      if (onPdf) onPdf(url); else window.open(url, '_blank')
      return
    }
    doc.save(nomeArquivoPdf(formData))
  }

  const handleUpdate = async () => {
    if (!itens) return
    const faltas = []
    if (!String(formData.Cliente || '').trim()) faltas.push('Falta o nome do cliente.')
    if (!formData.vendedor_id) faltas.push('Escolha o vendedor da proposta.')
    faltas.push(...conferirItens(itens))
    if (formData.status === STATUS_PERDIDO && !formData.motivo_perda_id) faltas.push('Proposta perdida: escolha o motivo da perda (seção 6).')
    setErros(faltas)
    if (faltas.length) return
    setSalvando(true)

    const cab = cabecalhoDosItens(itens)
    const novo = { ...formData, ...cab }
    // Diff para o histórico
    const IGN = new Set(['id', 'created_at', 'id_fabrica_ref', 'Imagem_Equipamento', 'atualizado_em', ...COLS_VIEW])
    const corta = (v) => { const s = String(v ?? ''); return s.length > 300 ? s.slice(0, 300) + '…' : s }
    const alteracoes = Object.keys(novo).filter(k => !IGN.has(k)).reduce((acc, k) => {
      if (String(proposal?.[k] ?? '') !== String(novo[k] ?? '')) acc.push({ campo: k, de: corta(proposal?.[k]), para: corta(novo[k]) })
      return acc
    }, [])

    const payload = semColsView(novo)
    payload.vendedor_id = Number(formData.vendedor_id)
    payload.motivo_perda_id = formData.motivo_perda_id ? Number(formData.motivo_perda_id) : null
    payload.concorrente_valor = formData.concorrente_valor ? Number(formData.concorrente_valor) : null
    payload.termometro = (formData.termometro === '' || formData.termometro == null) ? null : Number(formData.termometro)
    payload.tag_id = formData.tag_id ? Number(formData.tag_id) : null
    payload.cliente_doc_norm = String(formData['Cpf/Cpnj'] || '').replace(/\D/g, '') || null
    payload.previsao_fechamento = formData.previsao_fechamento || null
    payload.proximo_contato = formData.proximo_contato || null
    if (!payload.proximo_contato) { payload.proximo_contato_tipo = null; payload.proximo_contato_obs = null }
    else if (!payload.proximo_contato_tipo) payload.proximo_contato_tipo = 'visita'

    const mudouPagamento = JSON.stringify(pagamento) !== JSON.stringify(pagamentoInicial || PAGAMENTO_VAZIO)
    const salvarPag = !pagMigracao && mudouPagamento && !(pagamentoVazio(pagamento) && !pagamentoInicial)
    if (salvarPag && !pagamentoVazio(pagamento)) {
      const resumoAntigo = pagamentoInicial ? resumoCondicoes(pagamentoInicial) : ''
      const atual = String(formData.Condicoes || '').trim()
      if (!atual || atual === resumoAntigo) payload.Condicoes = resumoCondicoes(pagamento)
    }

    const { error } = await supabase.from('Formulario').update(payload).eq('id', proposal.id)
    if (error) {
      const falta = /tipo_entrega|proximo_contato_|enviada_/.test(error.message)
      setErros([falta ? 'Falta rodar o SQL sql/propostas-melhorias-2026-12.sql no Supabase.' : 'Erro: ' + error.message])
      setSalvando(false)
      return
    }
    const avisos = []
    const ri = await salvarItens(proposal.id, itens)
    if (!ri.ok) avisos.push('A proposta foi salva, mas os itens não: ' + ri.erro)
    if (salvarPag) {
      const r = await salvarPagamentoProposta(proposal.id, pagamento)
      if (!r.ok) avisos.push('A proposta foi salva, mas o pagamento não: ' + r.erro)
    }
    // Próximo contato novo/alterado (ou trocou o vendedor) -> avisa o vendedor no app
    const mudouContato = payload.proximo_contato && (
      payload.proximo_contato !== (proposal.proximo_contato || null)
      || (payload.proximo_contato_tipo || '') !== (proposal.proximo_contato_tipo || '')
      || (payload.proximo_contato_obs || '') !== (proposal.proximo_contato_obs || '')
      || String(payload.vendedor_id) !== String(proposal.vendedor_id ?? ''))
    if (mudouContato) {
      const r = await fetchAuth(`/api/propostas/${proposal.id}/avisar-contato`, { method: 'POST' }).then(x => x.json()).catch(() => null)
      if (!r?.ok) avisos.push('Salvo, mas o aviso ao vendedor não saiu' + (r?.erro ? `: ${r.erro}` : '.'))
    }
    if (doPedido) {
      try {
        const doc = await gerarPdfProposta({ proposta: { ...formData, ...cab }, itens, obsPagamento: pagamento?.obs || '' })
        const fd = new FormData()
        fd.append('proposta_id', String(proposal.id))
        fd.append('pdf', doc.output('blob'), `proposta-${proposal.id}.pdf`)
        await fetchAuth('/api/propostas/pedidos', { method: 'POST', body: fd })
      } catch (e) { avisos.push('Salvo, mas o PDF do vendedor não foi atualizado: ' + (e?.message || e)) }
    }
    if (alteracoes.length) await log({ sistema: 'Proposta Comercial', acao: 'editar', entidade: 'proposta', entidade_id: String(proposal.id), entidade_label: formData.Cliente || proposal.Cliente, detalhes: { alteracoes } })
    setSalvando(false)
    if (avisos.length) alert(avisos.join('\n\n'))
    terminou()
  }

  // modo só o PDF (tela do diretor): gera quando os itens carregarem e fecha
  const pdfFeito = useRef(false)
  useEffect(() => {
    if (!soPdf || pdfFeito.current || !formData?.id || !itens) return
    pdfFeito.current = true
    handlePrint().finally(() => onClose?.())
  }, [soPdf, formData?.id, itens]) // eslint-disable-line react-hooks/exhaustive-deps
  if (soPdf) return null

  const input = 'w-full bg-white border border-zinc-200 rounded-lg px-3 py-2 text-[14px] text-zinc-900 outline-none focus:border-red-400 focus:ring-2 focus:ring-red-500/15'
  const label = 'text-[11px] font-semibold text-zinc-800'
  const txt = (chave) => <input value={formData[chave] || ''} onChange={e => setFormData({ ...formData, [chave]: e.target.value })} className={input} />
  const total = itens ? totaisItens(itens).liquido : 0
  const termo = formData.termometro != null && formData.termometro !== '' ? Number(formData.termometro) : Math.round((Number(formData.probabilidade) || 0) * 100)
  const btn = 'flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium cursor-pointer transition-colors border'

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex justify-center items-center z-[9999]">
      <div className="bg-white w-[95%] max-w-[1100px] h-[95vh] rounded-2xl flex flex-col border border-zinc-200 shadow-2xl overflow-hidden">
        <div className="px-4 md:px-8 py-4 bg-white border-b border-zinc-200 flex flex-wrap justify-between items-center gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-zinc-900">Proposta <span className="text-red-600">#{formData.id}</span> · <span className="font-normal">{formData.Cliente}</span></h2>
            <p className="text-[12.5px] text-zinc-800">
              {formData.enviada_em ? `Enviada em ${dataHora(formData.enviada_em)} por ${CANAL[formData.enviada_canal] || formData.enviada_canal}` : 'Ainda não enviada ao cliente pelo portal'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => setShowHist(true)} className={`${btn} bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100`}><History size={15} /> Histórico</button>
            <button onClick={handleDuplicar} className={`${btn} bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100`}><Copy size={15} /> Duplicar</button>
            <button onClick={handleTrash} className={`${btn} bg-zinc-50 text-red-600 border-zinc-200 hover:bg-red-50`}><Trash2 size={15} /> Lixeira</button>
            <button onClick={handlePrint} className={`${btn} bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100`}><FileDown size={15} /> PDF</button>
            <button onClick={() => itens && setShowEnviar(true)} className={`${btn} bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700`}><Send size={15} /> Enviar ao cliente</button>
            <button onClick={onClose} title="Fechar" className="flex items-center justify-center w-9 h-9 rounded-lg text-zinc-700 hover:bg-zinc-100 hover:text-red-600 cursor-pointer"><X size={20} /></button>
          </div>
        </div>

        <div className="px-4 md:px-8 py-5 overflow-y-auto flex-1">
          {/* Termômetro: chance de fechar (padrão = da fase). Entra na previsão de faturamento. */}
          <div className="flex items-center gap-4 bg-white border border-zinc-200 rounded-xl px-4 py-3">
            <span className="text-[13px] font-semibold text-zinc-700 whitespace-nowrap">Chance de fechar</span>
            <input type="range" min="0" max="100" step="5" value={termo}
              onChange={e => setFormData({ ...formData, termometro: Number(e.target.value) })}
              className={`flex-1 ${termo >= 60 ? 'accent-emerald-600' : termo >= 30 ? 'accent-amber-500' : 'accent-sky-500'} cursor-pointer`} />
            <span className="text-lg font-bold text-zinc-800 w-14 text-right">{termo}%</span>
            {formData.termometro == null && <span className="text-[11px] text-zinc-700">(padrão da fase)</span>}
          </div>

          {outras.length > 0 && (
            <div className="mt-3 border border-amber-200 bg-amber-50/60 rounded-xl px-4 py-2.5 text-[13px] text-zinc-700">
              <b>{outras.length} outra{outras.length > 1 ? 's' : ''} proposta{outras.length > 1 ? 's' : ''} deste cliente:</b>{' '}
              {outras.map((o, i) => (
                <span key={o.id}>{i > 0 && ' · '}
                  <button type="button" onClick={() => onAbrir?.(o)} className="text-red-700 font-semibold hover:underline cursor-pointer">#{o.id}</button>
                  {' '}{o.Modelo || ''} <span className="text-zinc-800">(R$ {formatBRL(o.Valor_Total)}, {o.status === 'Concluida-Vendido' ? 'vendida' : o.status === STATUS_PERDIDO ? 'perdida' : 'em aberto'})</span>
                </span>
              ))}
            </div>
          )}

          <Sec n="1">Cliente</Sec>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Campo l="Nome *">{txt('Cliente')}</Campo>
            <Campo l="CPF / CNPJ">{txt('Cpf/Cpnj')}</Campo>
            <Campo l="I.E. / Mun.">{txt('inscricao_esta/mun')}</Campo>
            <Campo l="Cidade">{txt('Cidade')}</Campo>
            <Campo l="Bairro">{txt('Bairro')}</Campo>
            <Campo l="CEP">{txt('cep')}</Campo>
            <Campo l="Endereço completo" className="md:col-span-3">{txt('End_Entrega')}</Campo>
          </div>

          <Sec n="2">Itens da proposta</Sec>
          {itens ? <ItensProposta itens={itens} onChange={setItens} /> : <div className="text-sm text-zinc-700 py-6 text-center">Carregando itens…</div>}

          <Sec n="3">Condições</Sec>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Campo l="Prazo de entrega">{txt('Prazo_Entrega')}</Campo>
            <Campo l="Tipo de entrega">
              <select value={formData.tipo_entrega || ''} onChange={e => setFormData({ ...formData, tipo_entrega: e.target.value || null })} className={`${input} cursor-pointer`}>
                <option value="">não informado</option><option value="FOB">FOB (cliente retira)</option><option value="CIF">CIF (entrega na propriedade)</option>
              </select>
            </Campo>
            <Campo l="Validade (dias)">{txt('validade')}</Campo>
            <Campo l="Condições de pagamento / observações" className="md:col-span-3">
              <input value={formData.Condicoes || ''} onChange={e => setFormData({ ...formData, Condicoes: e.target.value })} className={input} placeholder="Preenchido sozinho pelo bloco Pagamento abaixo" />
            </Campo>
          </div>
          <div className="text-[12px] font-medium text-zinc-800 mt-3 mb-1">Pagamento (entrada e parcelas) — o Pedido de Máquinas importa daqui</div>
          <PagamentoProposta valor={pagamento} onChange={setPagamento} valorTotal={total} migracaoFaltando={pagMigracao} />
          <PedidoMaquinaDaProposta propostaId={proposal.id} />

          <Sec n="4">Acompanhamento</Sec>
          <AcompanhamentoProposta dados={formData} onChange={setFormData} vendedores={listaVendedores} tags={listaTags} />

          <Sec n="5">Pedido de fábrica</Sec>
          <div className="border border-zinc-200 rounded-xl bg-white p-3">
            {pedidoVinculado ? (
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2 text-sm text-zinc-700">
                  <Link2 size={16} className="text-emerald-600 shrink-0" />
                  Vinculada ao pedido <span className="font-bold">#{pedidoVinculado.id}</span>
                  <span className="text-zinc-800">— {pedidoVinculado.cliente} · {pedidoVinculado.marca} {pedidoVinculado.modelo}</span>
                </div>
                <button onClick={desvincularPedido} className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-red-50 text-red-600 border border-red-200 text-xs font-semibold hover:bg-red-100 cursor-pointer"><Unlink size={14} /> Desvincular</button>
              </div>
            ) : (
              <div className="relative" ref={pedRef}>
                <span className={label}>Vincular a um pedido de fábrica existente</span>
                <div className="relative mt-1">
                  <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-700 pointer-events-none" />
                  <input className={`${input} pl-9`} value={buscaPed} onFocus={() => setShowPed(true)} onChange={e => { setBuscaPed(e.target.value); setShowPed(true) }} placeholder="Buscar pedido por cliente, modelo ou #ID…" />
                </div>
                {showPed && (
                  <div className="absolute top-full left-0 right-0 mt-1.5 bg-white border border-zinc-200 z-[100] max-h-[240px] overflow-y-auto rounded-xl shadow-xl">
                    {listaPedidos.filter(p => { const t = semAcento(buscaPed); return !t || semAcento(p.cliente).includes(t) || semAcento(p.modelo).includes(t) || semAcento(p.marca).includes(t) || String(p.id).includes(t) }).slice(0, 50).map(p => (
                      <div key={p.id} className="px-3 py-2.5 cursor-pointer border-b border-zinc-100 hover:bg-red-50 text-sm" onClick={() => vincularPedido(p)}>
                        <span className="font-bold text-zinc-700">#{p.id}</span> <span className="text-zinc-800">{p.cliente || 'sem cliente'}</span>
                        <div className="text-[11px] text-zinc-800">{p.marca} {p.modelo} · {p.status}</div>
                      </div>
                    ))}
                    {listaPedidos.length === 0 && <div className="px-3 py-3 text-sm text-zinc-700">Nenhum pedido de fábrica.</div>}
                  </div>
                )}
              </div>
            )}
          </div>

          {formData.status === STATUS_PERDIDO && (
            <>
              <Sec n="6">Motivo da perda</Sec>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <Campo l="Motivo *">
                  <select value={formData.motivo_perda_id ?? ''} onChange={e => setFormData({ ...formData, motivo_perda_id: e.target.value })} className={`${input} cursor-pointer ${!formData.motivo_perda_id ? 'border-amber-300 bg-amber-50/40' : ''}`}>
                    <option value="">Escolha…</option>
                    {listaMotivos.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}
                  </select>
                </Campo>
                <Campo l="Concorrente">{txt('concorrente')}</Campo>
                <Campo l="Valor deles (R$)"><input type="number" value={formData.concorrente_valor ?? ''} onChange={e => setFormData({ ...formData, concorrente_valor: e.target.value })} className={input} /></Campo>
                <Campo l="Observações" className="md:col-span-3">
                  <textarea value={formData.motivo_perda_obs || ''} onChange={e => setFormData({ ...formData, motivo_perda_obs: e.target.value })} className={`${input} min-h-[70px] resize-y`} placeholder="Mais informações sobre a perda…" />
                </Campo>
              </div>
            </>
          )}
        </div>

        <div className="px-4 md:px-8 py-4 bg-white border-t border-zinc-200 flex flex-col gap-2">
          {erros.length > 0 && (
            <div className="text-[13px] text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {erros.map((e, i) => <div key={i}>• {e}</div>)}
            </div>
          )}
          <button onClick={handleUpdate} disabled={salvando || !itens} className="w-full py-3 bg-red-600 text-white border-none rounded-xl text-[15px] font-semibold cursor-pointer hover:bg-red-700 transition-colors disabled:opacity-50">
            {salvando ? 'Salvando…' : `Salvar alterações · R$ ${formatBRL(total)}`}
          </button>
        </div>
      </div>

      {showHist && <HistoricoProposta propostaId={proposal.id} onClose={() => setShowHist(false)} />}
      {showEnviar && itens && (
        <EnviarProposta proposta={formData} itens={itens} obsPagamento={pagamento?.obs || ''} onClose={() => setShowEnviar(false)}
          onEnviado={({ canal, mudouStatus }) => {
            setFormData(f => ({ ...f, enviada_em: new Date().toISOString(), enviada_canal: canal, ...(mudouStatus ? { status: 'AGUARDANDO RESPOSTA CLIENTE' } : {}) }))
            onSaved?.()
          }} />
      )}
    </div>
  )
}
