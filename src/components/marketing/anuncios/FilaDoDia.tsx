'use client';
// Opção 2 · Fila de tarefas do dia: o que fazer hoje, do mais urgente ao menos, com o botão da ação em cada linha.
import { useState } from 'react';
import { ROTULO_TAREFA, type Contexto, type Tarefa, type TipoTarefa } from '@/lib/marketing/anuncios/regras';
import { Foto, Selo, podeMexer, type Acoes } from './kit';

const ORDEM: TipoTarefa[] = ['remover', 'pausar', 'anunciar', 'renovar', 'completar_ficha', 'definir_preco', 'trocar_conta', 'corrigir_preco', 'completar_meta'];
const EXPLICA: Record<TipoTarefa, string> = {
  remover: 'Máquina vendida: tire o anúncio do ar e confirme aqui.',
  pausar: 'Reservada há muito tempo: pause até o negócio fechar.',
  anunciar: 'No estoque há dias sem nenhum anúncio.',
  renovar: 'Passou do prazo do canal sem subir o anúncio.',
  completar_ficha: 'Usado só anuncia com a ficha e as fotos do roteiro.',
  definir_preco: 'Sem preço anunciado (quem tem a permissão define).',
  trocar_conta: 'Anúncio na conta de quem saiu da empresa.',
  corrigir_preco: 'O anúncio está com um preço diferente do da máquina.',
  completar_meta: 'Já tem anúncio, mas faltam canais da meta do tipo.',
};

function BotaoDaTarefa({ t, ctx, acoes }: { t: Tarefa; ctx: Contexto; acoes: Acoes }) {
  const [preco, setPreco] = useState('');
  const m = ctx.maquinas.find((x) => x.id === t.maquinaId);
  const a = t.anuncioId ? ctx.anuncios.find((x) => x.id === t.anuncioId) : undefined;
  if (a && !podeMexer(a, acoes)) return <span className="anu-sub">Tarefa de {a.dono}</span>;
  switch (t.tipo) {
    case 'remover': return <button type="button" className="anu-btn prim" onClick={() => acoes.remover(t.anuncioId!)}>Já removi</button>;
    case 'pausar': return <button type="button" className="anu-btn" onClick={() => acoes.pausar(t.anuncioId!)}>Pausei</button>;
    case 'renovar': return <button type="button" className="anu-btn" onClick={() => acoes.renovar(t.anuncioId!)}>Renovado hoje</button>;
    case 'anunciar': case 'completar_meta': return <button type="button" className="anu-btn prim" onClick={() => acoes.registrar(t.maquinaId)}>Registrar anúncio</button>;
    case 'trocar_conta': return <button type="button" className="anu-btn" onClick={() => acoes.remover(t.anuncioId!)}>Já tirei do ar</button>;
    case 'corrigir_preco': return <button type="button" className="anu-btn" onClick={() => acoes.corrigirPreco(t.anuncioId!)}>Corrigi no anúncio</button>;
    case 'definir_preco': if (!acoes.poderes.preco) return <span className="anu-sub">Quem tem &quot;Definir preço&quot;</span>; return (
      <span className="anu-acoes">
        <input className="anu-select" inputMode="numeric" style={{ width: '8.5rem' }} value={preco} onChange={(e) => setPreco(e.target.value.replace(/[^\d]/g, ''))} placeholder={m?.valorOmie ? String(m.valorOmie) : 'R$'} aria-label={`Preço de ${m?.nome}`} />
        <button type="button" className="anu-btn" disabled={!preco} onClick={() => acoes.definirPreco(t.maquinaId, Number(preco))}>Salvar</button>
      </span>
    );
    case 'completar_ficha': return <button type="button" className="anu-btn" onClick={() => acoes.abrirFicha(t.maquinaId)}>Preencher ficha</button>;
  }
}

export default function FilaDoDia({ tarefas, ctx, acoes }: { tarefas: Tarefa[]; ctx: Contexto; acoes: Acoes }) {
  if (!tarefas.length) return <div className="anu-vazio">Nada para fazer hoje com esse filtro. 🎉</div>;
  return (
    <div className="anu-fila">
      {ORDEM.map((tipo) => {
        const doTipo = tarefas.filter((t) => t.tipo === tipo);
        if (!doTipo.length) return null;
        return (
          <section key={tipo} className="anu-grupo">
            <h3>{ROTULO_TAREFA[tipo]} <Selo cor={tipo === 'remover' ? 'vermelho' : 'cinza'} pulsa={tipo === 'remover'}>{doTipo.length}</Selo></h3>
            <p className="anu-sub" style={{ margin: '0 0 var(--sp-2)' }}>{EXPLICA[tipo]}</p>
            {doTipo.map((t) => {
              const m = ctx.maquinas.find((x) => x.id === t.maquinaId);
              return (
                <div key={t.id} className={`anu-tarefa u${t.urgencia}`}>
                  <button type="button" className="anu-mini" onClick={() => acoes.abrirMaquina(t.maquinaId)} aria-label={`Abrir ${m?.nome}`} style={{ border: 0, padding: 0, cursor: 'pointer' }}>
                    <Foto src={m?.foto || null} alt={m?.nome || ''} mini />
                  </button>
                  <div className="anu-tarefa-txt">
                    <b>{t.titulo}</b>
                    <span>{m?.nome}{m?.unidade === 'unidade' ? ` · ${m.codigos[0]}` : ''}</span>
                    <div className="anu-sub">{t.detalhe}{t.dono ? ` · de ${t.dono}` : ' · Marketing / responsável'}</div>
                  </div>
                  <div className="anu-tarefa-acoes"><BotaoDaTarefa t={t} ctx={ctx} acoes={acoes} /></div>
                </div>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}
