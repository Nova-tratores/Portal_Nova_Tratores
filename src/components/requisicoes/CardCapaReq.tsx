'use client';
import React, { useState, useMemo, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { HardHat, Printer, Paperclip, Clock, MoreHorizontal } from 'lucide-react';
import CamadaFechar from './CamadaFechar';
import { pendenciaPrincipal, tituloSemTipo } from '@/lib/requisicoes/pendencia';
import HistoricoModal from './HistoricoModal';
import DialogoImprimirReq from './DialogoImprimirReq';
import { useIsMobile } from '@/hooks/useIsMobile';
import { IconeQuadrado } from './visualReq';
import { brl, diasAberta, normalizarTipo, valorReq, visualTipo } from '@/lib/requisicoes/inteligencia';
import { statusCobranca, temCobranca } from '@/components/pos/CobrancaRequisicao';

// Carrega CardReq completo só quando o modal abre
const CardReq = dynamic(() => import('./CardReq'), { ssr: false });

export default function CardCapaReq({ req, onUpdate, onPrint, dadosCompartilhados, onCardFechado, podeEditar = true, podeMoverFase = true, podeImprimir = true, podeExcluir = true, grupos = [], usuarioAtual = '', onGruposChange, onExpandirGrupo, abrirAoMontar = false, modoComparar = false, escolhidoParaComparar = false, onEscolherComparar, notaAchada = false, onVerNotaAchada }: any) {
  // abrirAoMontar: deep-link (?req=<id> na URL) — outros módulos (ex.: Frota >
  // Manutenções) linkam direto pra requisição e o card já abre expandido.
  const isMobile = useIsMobile();
  const [modalAberto, setModalAberto] = useState(!!abrirAoMontar);
  useEffect(() => { if (abrirAoMontar) setModalAberto(true); }, [abrirAoMontar]);
  const [histAberto, setHistAberto] = useState(false);
  // Arquivo arrastado do computador para o cartão (09/12/2026): abre o detalhe e ele pergunta
  // se é nota, boleto ou recibo. "Files" no dataTransfer = arquivo; sem isso é o cartão mudando de fase.
  const [arquivosSoltos, setArquivosSoltos] = useState<File[] | null>(null);
  const [recebendoArq, setRecebendoArq] = useState(false);
  const ehArquivo = (e: React.DragEvent) => Array.from(e.dataTransfer?.types || []).includes('Files');

  // Sem permissão de editar: bloqueia a escrita do CardReq (única via é onUpdate).
  // Silencioso (no-op) pra não gerar alerta em writes automáticos ao abrir o card.
  const onUpdateCardReq = podeEditar ? onUpdate : () => {};

  const veioDoApp = req.origem === 'app_tecnico' || req.obs?.includes('[APPSHEET_ID:');
  const tipoNome = normalizarTipo(req.tipo || req.ReqTipo);
  const visual = visualTipo(tipoNome);
  // dias parada: calculado uma vez por render (a tela já relê sozinha)
  const dias = diasAberta(req, new Date());
  const cobravel = temCobranca(req);

  // Subtítulo contextual baseado no tipo
  const subtituloContextual = useMemo(() => {
    const tipo = (req.tipo || req.ReqTipo || '').toLowerCase();
    const veiculos = dadosCompartilhados?.veiculos || [];
    if (['veicular abastecimento', 'veicular manutenção'].includes(tipo) && req.veiculo) {
      const v = veiculos.find((x: any) => String(x.IdPlaca) === String(req.veiculo));
      const litros = req.litros_combustivel ? ` · ${req.litros_combustivel}L` : '';
      return v ? (v.NumPlaca + litros) : null;
    }
    if (['trator abastecimento', 'quadri abastecimento'].includes(tipo) && req.litros_combustivel) {
      return `${req.litros_combustivel}L`;
    }
    if (tipo === 'ferramenta') {
      return req.quem_ferramenta || req.ferramenta_quem || null;
    }
    if ((req.setor || '').toLowerCase().includes('trator') && (req.setor || '').toLowerCase().includes('cliente')) {
      return req.cliente || null;
    }
    return null;
  }, [req, dadosCompartilhados?.veiculos]);

  // Traduz email->nome usando dados locais
  const nomeExibicao = useMemo(() => {
    const usuarios = dadosCompartilhados?.usuarios || [];
    if (req.solicitante && req.solicitante.includes('@')) {
      const usuario = usuarios.find((u: any) => u.email === req.solicitante.trim());
      return usuario?.nome || req.solicitante;
    }
    return req.solicitante;
  }, [req.solicitante, dadosCompartilhados?.usuarios]);

  // Cartão enxuto (07/12/2026): UMA pendência, a mais importante (regra em lib/requisicoes/pendencia)
  const pendencia = useMemo(() => pendenciaPrincipal(req, {
    notaAchada,
    aCobrar: cobravel && statusCobranca(req) === 'a_cobrar',
  }), [req, notaAchada, cobravel]);
  const anexos = useMemo(() => ([
    ['foto_nf', 'NF'], ['foto_nf2', 'NF 2'], ['foto_nf3', 'NF 3'], ['foto_nf4', 'NF 4'], ['foto_nf5', 'NF 5'],
    ['boleto_fornecedor', 'Boleto'], ['recibo_fornecedor', 'Recibo'],
  ] as const).filter(([c]) => !!req[c]).map(([, n]) => n), [req]);
  const titulo = tituloSemTipo(req.titulo, tipoNome) || 'Sem título';
  // Histórico e Imprimir num menu "⋯"; a lixeira saiu do cartão (fica no detalhe, com confirmação)
  const [menuAberto, setMenuAberto] = useState(false);
  const fecharMenu = useCallback(() => setMenuAberto(false), []);

  // Igual ao botão do modal: se tiver anexo, pergunta o que entra; senão imprime direto.
  const [dlgImprimir, setDlgImprimir] = useState(false);
  const imprimir = (folhas: { label: string; dataUrl: string }[] = [], comCotacao?: boolean) => {
    onPrint({ ...req, solicitante: nomeExibicao, impresso_por: 'MANUAL', ...(comCotacao === undefined ? {} : { mostrar_cotacao_pdf: comCotacao }) }, folhas);
  };
  const handlePrintClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    // No celular abre a página dedicada /imprimir (o window.print() da página sai como
    // "print da tela" no mobile). No PC segue o fluxo normal (com diálogo de anexos).
    if (isMobile) { window.open(`/requisicoes/imprimir/${req.id}`, '_blank'); return; }
    // Sempre abre a janela: anexos + "mapa de cotações (com valores)".
    setDlgImprimir(true);
  };

  return (
    <>
      {/* CAPA DO CARD NO QUADRO — 3 linhas (07/12/2026):
          1) tipo + nº + título · 2) quem · data · setor (+ veículo/cliente) · 3) valor + UMA pendência */}
      <div
        draggable={podeMoverFase && !modoComparar && !menuAberto}
        onDragStart={(e) => { if (podeMoverFase && !modoComparar) e.dataTransfer.setData("idRequisicao", req.id.toString()); }}
        onClick={() => (modoComparar ? onEscolherComparar?.(req) : setModalAberto(true))}
        onDragOver={(e) => { if (modoComparar || !ehArquivo(e)) return; e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = 'copy'; setRecebendoArq(true); }}
        onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setRecebendoArq(false); }}
        onDrop={(e) => {
          if (modoComparar || !ehArquivo(e)) return;
          e.preventDefault(); e.stopPropagation(); setRecebendoArq(false);
          const files = Array.from(e.dataTransfer.files || []);
          if (!files.length) return;
          setArquivosSoltos(files); setModalAberto(true);
        }}
        className={`rq-card rq-req clicavel ${modoComparar ? '' : podeMoverFase ? 'cursor-grab active:cursor-grabbing' : ''}`}
        title={`${tipoNome} · REQ ${req.id}`}
        style={{
          ['--c' as any]: visual.cor,
          padding: '12px 14px 11px',
          // menu aberto: sem o "levantar" do hover (o transform prenderia a camada de fechar dentro do cartão)
          ...(menuAberto ? { transform: 'none', zIndex: 5 } : {}),
          ...(escolhidoParaComparar ? { borderColor: '#D97706', boxShadow: '0 0 0 2px #fde68a' } : {}),
          ...(recebendoArq ? { borderColor: '#ea580c', boxShadow: '0 0 0 3px #fed7aa', background: '#fff7ed' } : {}),
        }}
      >
        {/* LINHA 1 */}
        <div className="rq-req3-l1">
          <IconeQuadrado icone={visual.icone} cor={visual.cor} tamanho={30} />
          <div className="rq-req3-titulo">
            <span className="rq-req3-num">REQ {req.id}</span>{' '}{titulo}
          </div>
          {!modoComparar && (
            <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
              <button type="button" className="rq-req3-mais" title="Mais ações" aria-haspopup="menu" aria-expanded={menuAberto}
                onClick={() => setMenuAberto((v) => !v)}><MoreHorizontal size={16} /></button>
              {menuAberto && <CamadaFechar onFechar={fecharMenu} />}
              {menuAberto && (
                <div role="menu" className="absolute right-0 top-full mt-1 z-[60] w-44 rounded-xl border border-zinc-200 bg-white shadow-xl p-1">
                  <button type="button" role="menuitem" onClick={() => { setMenuAberto(false); setHistAberto(true); }}
                    className="w-full flex items-center gap-2.5 h-10 px-2.5 rounded-lg text-[13.5px] text-zinc-800 hover:bg-zinc-50"><Clock size={14} /> Histórico</button>
                  {podeImprimir && (
                    <button type="button" role="menuitem" onClick={(e) => { setMenuAberto(false); handlePrintClick(e); }}
                      className="w-full flex items-center gap-2.5 h-10 px-2.5 rounded-lg text-[13.5px] text-zinc-800 hover:bg-zinc-50"><Printer size={14} /> Imprimir</button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* LINHA 2 */}
        <div className="rq-req3-l2">
          {veioDoApp && <HardHat size={12} className="inline -mt-0.5 mr-1" aria-label="Criada pelo técnico no aplicativo" />}
          <span>{nomeExibicao || req.criado_por || '—'}</span>
          <span className="rq-req3-sep">·</span>
          <span title={dias != null && dias > 7 ? `Aberta há ${dias} dias` : undefined}
            style={dias != null && dias > 7 ? { color: dias > 30 ? '#DC2626' : '#D97706' } : undefined}>
            {req.data ? new Date(req.data + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : '—'}
            {dias != null && dias > 7 ? ` · ${dias}d` : ''}
          </span>
          {(req.setor || req.ReqQuem) && <><span className="rq-req3-sep">·</span><span>{req.setor || req.ReqQuem}</span></>}
          {subtituloContextual && <><span className="rq-req3-sep">·</span><span>{subtituloContextual}</span></>}
        </div>

        {/* LINHA 3 */}
        <div className="rq-req3-l3">
          <div className="rq-num" style={{ fontSize: 18 }}>{brl(valorReq(req))}</div>
          <div className="flex items-center justify-end gap-1.5 min-w-0">
            {anexos.length > 0 && (
              <span className="rq-req3-anexo" title={`Anexado: ${anexos.join(', ')}`}>
                <Paperclip size={12} /><i className="fa-solid fa-check" />
              </span>
            )}
            {pendencia && (pendencia.chave === 'nota_achada' ? (
              <button type="button" className="rq-pilula rq-pulsa" style={{ ['--c' as any]: pendencia.cor, cursor: 'pointer' }}
                title="Achei no Omie uma nota de entrada que parece ser desta requisição — clique para conferir"
                onClick={(e) => { e.stopPropagation(); onVerNotaAchada?.(req.id); }}>
                <i className={`fa-solid ${pendencia.icone}`} /><span>{pendencia.texto}</span>
              </button>
            ) : (
              <span className="rq-pilula" style={{ ['--c' as any]: pendencia.cor }}
                title={pendencia.chave === 'nao_autorizada' && req.autorizacao_obs ? `Motivo: ${req.autorizacao_obs}` : pendencia.chave === 'esperando_diretor' && req.autorizacao_motivo ? `Explicação: ${req.autorizacao_motivo}` : undefined}>
                <i className={`fa-solid ${pendencia.icone}`} /><span>{pendencia.texto}</span>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* CardReq COMPLETO - só monta quando abre o modal */}
      {modalAberto && (
        <CardReq
          req={req}
          onUpdate={onUpdateCardReq}
          onPrint={onPrint}
          dadosCompartilhados={dadosCompartilhados}
          aberto={true}
          onFechar={() => { setModalAberto(false); setArquivosSoltos(null); onCardFechado?.(req.id); }}
          arquivosSoltos={arquivosSoltos}
          onArquivosRecebidos={() => setArquivosSoltos(null)}
          podeEditar={podeEditar}
          podeExcluir={podeExcluir}
          podeMoverFase={podeMoverFase}
          grupos={grupos}
          usuarioAtual={usuarioAtual}
          onGruposChange={onGruposChange}
          onExpandirGrupo={(id: number) => { onExpandirGrupo?.(id); setModalAberto(false); }}
        />
      )}

      <HistoricoModal reqId={req.id} titulo={req.titulo} open={histAberto} onClose={() => setHistAberto(false)} />
      {dlgImprimir && (
        <DialogoImprimirReq req={req} onFechar={() => setDlgImprimir(false)} onImprimir={(folhas, opcoes) => imprimir(folhas, opcoes?.comCotacao)} />
      )}
    </>
  );
}
