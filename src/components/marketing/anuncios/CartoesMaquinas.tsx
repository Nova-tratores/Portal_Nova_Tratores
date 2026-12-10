'use client';
// Opção 1 · Cartões por máquina: foto, preço, cobertura da meta e os canais de cada máquina.
import { ROTULO_TIPO, alertasDaMaquina, ativosDaMaquina, cobertura, moeda, type Contexto, type Maquina } from '@/lib/marketing/anuncios/regras';
import { BarraCobertura, CanaisDaMaquina, Foto, Selo, SeloAlerta, SeloMaquina, type Acoes } from './kit';

export default function CartoesMaquinas({ lista, ctx, acoes }: { lista: Maquina[]; ctx: Contexto; acoes: Acoes }) {
  if (!lista.length) return <div className="anu-vazio">Nenhuma máquina com esse filtro.</div>;
  return (
    <div className="anu-grade">
      {lista.map((m) => {
        const cob = cobertura(m, ctx);
        const alertas = alertasDaMaquina(m, ctx).filter((a) => a !== 'abaixo_meta');
        const ativos = ativosDaMaquina(m, ctx);
        return (
          <button type="button" key={m.id} className={`anu-card${m.status === 'vendida' ? ' vendida' : ''}`} onClick={() => acoes.abrirMaquina(m.id)}>
            <div className="anu-foto">
              <Foto src={m.foto} alt={m.nome} />
              <div className="anu-foto-selos">
                <SeloMaquina m={m} />
                {m.empresas.map((e) => <Selo key={e} cor="cinza">{e}</Selo>)}
              </div>
            </div>
            <div className="anu-card-corpo">
              <span className="anu-sub">{ROTULO_TIPO[m.tipo]}{m.unidade === 'unidade' ? ` · ${m.codigos[0]}` : ` · ${m.qtd} un.`} · {m.dias} dias {m.status === 'vendida' ? 'desde a venda' : 'no estoque'}</span>
              <span className="anu-nome">{m.nome}</span>
              <span className="anu-preco">{m.status === 'vendida' ? 'Vendida' : m.preco != null ? moeda(m.preco) : <Selo cor="amarelo">Falta preço</Selo>}</span>
              {m.status !== 'vendida' && (
                <div>
                  <span className="anu-sub">{ativos} anúncio{ativos === 1 ? '' : 's'} no ar · meta {cob.feitos.length}/{cob.meta.length}</span>
                  <BarraCobertura pct={cob.pct} />
                </div>
              )}
              <CanaisDaMaquina m={m} ctx={ctx} />
              {alertas.length > 0 && <div className="anu-alertas">{alertas.map((a) => <SeloAlerta key={a} a={a} />)}</div>}
            </div>
          </button>
        );
      })}
    </div>
  );
}
