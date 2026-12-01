'use client'
import { useState, useEffect, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import { fetchAuth } from '@/lib/auth/client'
import { useAuditLog } from '@/hooks/useAuditLog'
import { Search, X } from 'lucide-react'
import PagamentoProposta, { salvarPagamentoProposta, pagamentoVazio } from './PagamentoProposta'
import ItensProposta from './ItensProposta'
import AcompanhamentoProposta from './AcompanhamentoProposta'
import { resumoCondicoes, PAGAMENTO_VAZIO } from '@/lib/propostas/pagamento'
import { itemVazio, itemDoCatalogo, cabecalhoDosItens, salvarItens, conferirItens, totaisItens, formatBRL } from '@/lib/propostas/itens'
import { gerarPdfProposta } from '@/lib/propostas/pdf-proposta'
import { cadastroTemNumero, clientesDoCadastro } from '@/lib/propostas/clientes-omie'

const semAcento = (s) => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
function Sec({ n, children }) {
  return (
    <div className="flex items-center gap-2.5 mt-7 mb-3">
      <span className="w-[22px] h-[22px] flex items-center justify-center rounded-[7px] bg-red-50 text-red-600 border border-red-200 text-[11px] font-bold shrink-0">{n}</span>
      <span className="text-[14px] font-semibold text-zinc-800">{children}</span>
      <span className="flex-1 h-px bg-zinc-100" />
    </div>
  )
}

const TIPOS_OK = ['trator', 'implemento', 'autopropelido']
const TABELA_CAT = { trator: 'cad_trator', implemento: 'Equipamentos', autopropelido: 'cad_autopropelido' }

// initialData: vem da conversão de um Pedido de Fábrica ({ id, cliente, marca, modelo, vendedor_id }).
// pedido: pedido de proposta feito pelo vendedor no app (aba Pedidos dos vendedores).
export default function FormModal({ onClose, onSaved, initialData, pedido = null }) {
  const { log } = useAuditLog()
  const [loading, setLoading] = useState(false)
  const [erros, setErros] = useState([])
  const [pagamento, setPagamento] = useState(PAGAMENTO_VAZIO)
  const [temValidade, setTemValidade] = useState(true)
  const [listaClientes, setListaClientes] = useState([])
  const [listaVendedores, setListaVendedores] = useState([])
  const [listaTags, setListaTags] = useState([])
  const [buscaCli, setBuscaCli] = useState(pedido?.cliente_nome || initialData?.cliente || '')
  const [showCli, setShowCli] = useState(false)
  const cliRef = useRef(null)
  const [itens, setItens] = useState(() => [pedido
    ? { ...itemVazio(TIPOS_OK.includes(pedido.item_tipo) ? pedido.item_tipo : 'trator'), marca: pedido.item_marca || '', modelo: pedido.item_modelo || '', qtd: pedido.qtd || 1 }
    : { ...itemVazio('trator'), marca: initialData?.marca || '', modelo: initialData?.modelo || '' }])

  // Pedido do catálogo: puxa a ficha técnica e a foto do cadastro escolhido pelo vendedor
  useEffect(() => {
    if (pedido?.origem !== 'catalogo' || !pedido.item_ref || !TABELA_CAT[pedido.item_tipo]) return
    supabase.from(TABELA_CAT[pedido.item_tipo]).select('*').eq('id', Number(pedido.item_ref)).maybeSingle()
      .then(({ data }) => { if (data) setItens(its => [itemDoCatalogo(pedido.item_tipo, data, its[0]), ...its.slice(1)]) })
  }, [pedido])

  const [formData, setFormData] = useState({
    Cliente: pedido?.cliente_nome || initialData?.cliente || '',
    'Cpf/Cpnj': '',
    'inscricao_esta/mun': '',
    Cidade: pedido?.cliente_cidade || '',
    Bairro: '',
    cep: '',
    End_Entrega: '',
    Prazo_Entrega: '',
    tipo_entrega: 'FOB',
    Condicoes: '',
    validade: '',
    status: 'Enviar Proposta',
    vendedor_id: pedido?.vendedor_id || initialData?.vendedor_id || '',
    tag_id: '',
    id_fabrica_ref: initialData?.id || '',
    cliente_id: null,
    cliente_origem: null,
    previsao_fechamento: null,
    proximo_contato: null,
    proximo_contato_tipo: 'visita',
    proximo_contato_obs: '',
  })
  const set = (patch) => setFormData(f => ({ ...f, ...patch }))

  useEffect(() => {
    async function carregarDados() {
      try {
        const fetchAll = async (tableName) => {
          let allData = []
          for (let from = 0; ; from += 1000) {
            const { data, error } = await supabase.from(tableName).select('*').range(from, from + 999)
            if (error) throw error
            allData = [...allData, ...(data || [])]
            if (!data || data.length < 1000) break
          }
          return allData
        }
        // Clientes da Omie: o cadastro que o portal sincroniza (NOVA + CASTRO). Enquanto ele
        // não tiver o número do endereço (sql/clientes-cadastro-endereco-numero.sql + 1 sync),
        // segue na tabela antiga Clientes_Omie, que não recebe mais clientes novos.
        const carregarClientesOmie = async () => {
          try {
            const cad = await fetchAll('portal_nt_clientes_cadastro_omie')
            if (cadastroTemNumero(cad)) return clientesDoCadastro(cad)
          } catch { /* cai na tabela antiga */ }
          return fetchAll('Clientes_Omie')
        }
        const [dataOmie, dataManual, dataVend, dataTags] = await Promise.all([
          carregarClientesOmie(),
          fetchAll('Cliente_Manual'),
          supabase.from('vendedores').select('id,nome').eq('ativo', true).order('nome'),
          supabase.from('proposta_tags').select('*').order('nome'),
        ])
        setListaClientes([
          ...(dataOmie || []).map(c => ({ ...c, origem: 'OMIE' })),
          ...(dataManual || []).map(c => ({ ...c, origem: 'MANUAL' })),
        ])
        if (dataVend.data) setListaVendedores(dataVend.data)
        if (dataTags.data) setListaTags(dataTags.data)
      } catch (err) { console.error('Erro ao carregar dados:', err) }
    }
    carregarDados()
  }, [])

  useEffect(() => {
    const onDoc = (e) => { if (cliRef.current && !cliRef.current.contains(e.target)) setShowCli(false) }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  const handleSelecionarCliente = (c) => {
    const nome = c.nome || 'Sem Nome'
    set({
      Cliente: nome,
      'Cpf/Cpnj': c['cpf/cnpj'] || c.cppf_cnpj || '',
      'inscricao_esta/mun': c['inscricao_estadual/municipal'] || c.inscricao || '',
      Cidade: c.cidade || '',
      Bairro: c.bairro || '',
      End_Entrega: c.endereco || c.endereco_completo || '',
      // vínculo com o cadastro: agrupa as propostas do mesmo cliente
      cliente_id: c.id != null ? String(c.id) : null,
      cliente_origem: c.origem === 'OMIE' ? 'omie' : 'manual',
    })
    setBuscaCli(nome)
    setShowCli(false)
  }

  const handleSalvar = async (e) => {
    e?.preventDefault?.()
    const faltas = []
    if (!String(formData.Cliente || '').trim()) faltas.push('Falta o cliente.')
    if (!formData.vendedor_id) faltas.push('Escolha o vendedor da proposta.')
    if (!formData.tag_id) faltas.push('Escolha de onde veio o cliente (tag: Vendedor, WhatsApp, Instagram, Site…).')
    faltas.push(...conferirItens(itens))
    setErros(faltas)
    if (faltas.length) return
    setLoading(true)

    const payload = { ...formData, ...cabecalhoDosItens(itens) }
    payload.vendedor_id = Number(formData.vendedor_id)
    payload.tag_id = formData.tag_id ? Number(formData.tag_id) : null
    payload.id_fabrica_ref = formData.id_fabrica_ref ? String(formData.id_fabrica_ref) : null
    payload.cliente_doc_norm = String(formData['Cpf/Cpnj'] || '').replace(/\D/g, '') || null
    payload.validade = temValidade ? (String(formData.validade || '').trim() || null) : 'Sem validade'
    if (!payload.Prazo_Entrega) payload.Prazo_Entrega = null
    if (!payload.proximo_contato) { payload.proximo_contato_tipo = null; payload.proximo_contato_obs = null }

    const temPagamento = !pagamentoVazio(pagamento)
    if (temPagamento && !String(payload.Condicoes || '').trim()) payload.Condicoes = resumoCondicoes(pagamento)

    const { data, error } = await supabase.from('Formulario').insert([payload]).select('id').single()
    if (error) {
      const falta = /tipo_entrega|proximo_contato_|enviada_/.test(error.message)
      setErros([falta ? 'Falta rodar o SQL sql/propostas-melhorias-2026-12.sql no Supabase.' : 'Erro ao salvar: ' + error.message])
      setLoading(false)
      return
    }
    const avisos = []
    const ri = await salvarItens(data.id, itens)
    if (!ri.ok) avisos.push('Os itens não foram salvos (' + ri.erro + '). Abra a proposta e salve de novo.')
    if (temPagamento) {
      const r = await salvarPagamentoProposta(data.id, pagamento)
      if (!r.ok) avisos.push('O pagamento não foi salvo: ' + r.erro + '. Abra a proposta e salve o pagamento de novo.')
    }
    if (payload.proximo_contato) {
      const r = await fetchAuth(`/api/propostas/${data.id}/avisar-contato`, { method: 'POST' }).then(x => x.json()).catch(() => null)
      if (!r?.ok) avisos.push('Proposta salva, mas o aviso ao vendedor não saiu' + (r?.erro ? `: ${r.erro}` : '.'))
    }
    // Veio de pedido do vendedor: liga o pedido, manda o PDF para o app e avisa o vendedor
    if (pedido) {
      const fd = new FormData()
      fd.append('pedido_id', String(pedido.id))
      fd.append('proposta_id', String(data.id))
      try {
        const doc = await gerarPdfProposta({ proposta: { ...payload, id: data.id, criado_em: new Date().toISOString() }, itens, obsPagamento: pagamento?.obs || '' })
        fd.append('pdf', doc.output('blob'), `proposta-${data.id}.pdf`)
      } catch (e) { avisos.push('O vendedor foi avisado, mas o PDF não saiu: ' + (e?.message || e) + '. Salve a proposta de novo depois de arrumar.') }
      const r = await fetchAuth('/api/propostas/pedidos', { method: 'POST', body: fd }).then(x => x.json()).catch(() => null)
      if (!r?.ok) avisos.push('Proposta salva, mas não liguei ao pedido do vendedor' + (r?.error ? `: ${r.error}` : '.'))
    }
    await log({ sistema: 'Proposta Comercial', acao: 'criar', entidade: 'proposta', entidade_id: String(data.id), entidade_label: payload.Cliente, detalhes: { itens: itens.length, pedido: pedido?.id } })
    if (avisos.length) alert(avisos.join('\n\n'))
    onSaved?.(data.id)
    onClose()
  }

  const inputStyle = 'w-full bg-white border border-zinc-200 rounded-lg px-3 py-2 text-[14px] text-zinc-900 outline-none transition-all placeholder:text-zinc-400 focus:border-red-400 focus:ring-2 focus:ring-red-500/15'
  const labelStyle = 'text-[11px] font-semibold text-zinc-800'
  const fieldCls = 'flex flex-col gap-1'
  const campo = (label, chave, extra = '') => (
    <div className={fieldCls} key={chave}>
      <span className={labelStyle}>{label}</span>
      <input value={formData[chave] || ''} onChange={e => set({ [chave]: e.target.value })} className={`${inputStyle} ${extra}`} />
    </div>
  )
  const total = totaisItens(itens).liquido

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex justify-center items-center z-[3000] p-2 md:p-4">
      <div className="bg-white w-full max-w-[1040px] h-[94vh] rounded-2xl flex flex-col border border-zinc-200 shadow-2xl overflow-hidden">
        <div className="px-4 md:px-7 py-4 bg-white border-b border-zinc-200 flex justify-between items-center gap-4">
          <div>
            <h2 className="text-[17px] font-bold text-zinc-900">Nova proposta comercial</h2>
            <p className="text-[12.5px] text-zinc-800 mt-0.5">Cliente, itens, condições e quem acompanha</p>
          </div>
          <button onClick={onClose} title="Fechar" className="w-9 h-9 flex items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-800 hover:text-red-600 hover:bg-zinc-100 transition-colors cursor-pointer shrink-0">
            <X size={18} />
          </button>
        </div>

        <div className="px-4 md:px-7 py-5 overflow-y-auto flex-1">
          <form onSubmit={handleSalvar} className="flex flex-col">
            {pedido && (
              <div className="mb-2 border border-amber-200 bg-amber-50/70 rounded-xl px-4 py-3 text-[13px] text-zinc-700">
                <b>Pedido do vendedor</b> · {pedido.cliente_nome}{pedido.cliente_telefone ? ` · ${pedido.cliente_telefone}` : ''} · {pedido.qtd > 1 ? `${pedido.qtd}× ` : ''}{[pedido.item_marca, pedido.item_modelo].filter(Boolean).join(' ')}
                {pedido.obs && <div className="mt-1 text-zinc-800">“{pedido.obs}”</div>}
                <div className="mt-1 text-[12px] text-zinc-800">Ao criar, o vendedor recebe o aviso e o PDF no app.</div>
              </div>
            )}
            {/* I. CLIENTE */}
            <Sec n="1">Cliente</Sec>
            <div className="mb-3">
              <label className="block text-[12px] font-semibold text-zinc-800 mb-1.5">Buscar cliente <span className="text-zinc-700 font-normal">(Omie + manual)</span></label>
              <div className="relative" ref={cliRef}>
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-700 pointer-events-none" />
                <input className={`${inputStyle} pl-9`} value={buscaCli} onFocus={() => setShowCli(true)} onChange={e => { setBuscaCli(e.target.value); setShowCli(true) }} placeholder="Nome ou CPF/CNPJ…" />
                {showCli && (
                  <div className="absolute top-full left-0 right-0 mt-1.5 bg-white border border-zinc-200 z-[100] max-h-[300px] overflow-y-auto rounded-xl shadow-xl">
                    {listaClientes.filter(c => {
                      const termo = semAcento(buscaCli)
                      return !termo || semAcento(c.nome).includes(termo) || semAcento(c['cpf/cnpj']).includes(termo) || semAcento(c.cppf_cnpj).includes(termo)
                    }).slice(0, 100).map((c, idx) => (
                      <div key={`${c.origem}-${c.id}-${idx}`} className="px-3 py-2.5 cursor-pointer border-b border-zinc-100 text-zinc-800 text-[13px] hover:bg-red-50" onClick={() => handleSelecionarCliente(c)}>
                        <div className="font-semibold">{c.nome}</div>
                        <div className="text-[11px] text-zinc-800">{c['cpf/cnpj'] || c.cppf_cnpj} · <span className={`font-semibold ${c.origem === 'OMIE' ? 'text-red-600' : 'text-emerald-600'}`}>{c.origem}</span></div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {campo('Nome *', 'Cliente')}
              {campo('CPF / CNPJ', 'Cpf/Cpnj')}
              {campo('I.E. / Mun.', 'inscricao_esta/mun')}
              {campo('Cidade', 'Cidade')}
              {campo('Bairro', 'Bairro')}
              {campo('CEP', 'cep')}
              <div className={`${fieldCls} md:col-span-3`}>
                <span className={labelStyle}>Endereço completo</span>
                <input value={formData.End_Entrega} onChange={e => set({ End_Entrega: e.target.value })} className={inputStyle} />
              </div>
            </div>

            {/* II. ITENS */}
            <Sec n="2">Itens da proposta</Sec>
            <ItensProposta itens={itens} onChange={setItens} />

            {/* III. CONDIÇÕES */}
            <Sec n="3">Condições</Sec>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className={fieldCls}><span className={labelStyle}>Prazo de entrega</span><input value={formData.Prazo_Entrega} onChange={e => set({ Prazo_Entrega: e.target.value })} placeholder="Ex: 30 dias, imediato…" className={inputStyle} /></div>
              <div className={fieldCls}><span className={labelStyle}>Tipo de entrega</span>
                <select value={formData.tipo_entrega} onChange={e => set({ tipo_entrega: e.target.value })} className={`${inputStyle} cursor-pointer`}>
                  <option value="FOB">FOB (cliente retira)</option><option value="CIF">CIF (entrega na propriedade)</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className={fieldCls}><span className={labelStyle}>Tem validade?</span>
                  <select value={temValidade} onChange={e => setTemValidade(e.target.value === 'true')} className={`${inputStyle} cursor-pointer`}><option value="true">Sim</option><option value="false">Não</option></select>
                </div>
                <div className={fieldCls}><span className={labelStyle}>Validade (dias)</span>
                  {temValidade
                    ? <input type="number" value={formData.validade} onChange={e => set({ validade: e.target.value })} placeholder="Dias" className={inputStyle} />
                    : <div className="text-zinc-700 text-[13px] py-2">Sem validade</div>}
                </div>
              </div>
              <div className={`${fieldCls} md:col-span-3`}>
                <span className={labelStyle}>Condições de pagamento / observações</span>
                <input value={formData.Condicoes} onChange={e => set({ Condicoes: e.target.value })} className={inputStyle} placeholder="Em branco = resumo do pagamento abaixo" />
              </div>
              <div className={`${fieldCls} md:col-span-3`}>
                <span className={labelStyle}>Pagamento (entrada e parcelas)</span>
                <PagamentoProposta valor={pagamento} onChange={setPagamento} valorTotal={total} />
              </div>
            </div>

            {/* IV. ACOMPANHAMENTO */}
            <Sec n="4">Acompanhamento</Sec>
            <AcompanhamentoProposta dados={formData} onChange={(d) => setFormData(d)} vendedores={listaVendedores} tags={listaTags} />
          </form>
        </div>

        <div className="px-4 md:px-7 py-4 bg-white border-t border-zinc-200 flex flex-col gap-2">
          {erros.length > 0 && (
            <div className="text-[13px] text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {erros.map((e, i) => <div key={i}>• {e}</div>)}
            </div>
          )}
          <button onClick={handleSalvar} disabled={loading} className="w-full py-3 bg-red-600 text-white border-none rounded-xl font-semibold text-[15px] cursor-pointer hover:bg-red-700 transition-colors disabled:opacity-50">
            {loading ? 'Salvando…' : `Criar proposta · R$ ${formatBRL(total)}`}
          </button>
        </div>
      </div>
    </div>
  )
}
