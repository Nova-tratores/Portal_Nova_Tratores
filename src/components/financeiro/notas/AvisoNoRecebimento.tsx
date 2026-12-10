'use client';
// "Onde está esta nota?" (10/12/2026): a busca de /financeiro/notas não achou, mas a nota está
// no Recebimento (ainda sem entrada, cancelada, ou recebida e ainda não indexada aqui).
// Regras em lib/notas/no-recebimento.ts. Celular: cartão em largura cheia, botões ≥ 40 px.
import Link from 'next/link';
import { fmtRS } from '@/components/estoque/ui';
import { linkRecebimentos, type NotaNoRecebimento } from '@/lib/notas/no-recebimento';

const TITULO: Record<NotaNoRecebimento['situacao'], string> = {
  pendente: 'Chegou e ainda não deu entrada',
  recebida_atraso: 'Já deu entrada, ainda não chegou aqui',
  recebida_aqui: 'Está aqui, mas fora do filtro',
  cancelada: 'Cancelada no Recebimento',
};

function explicacao(n: NotaNoRecebimento, contaTela: string): string {
  if (n.situacao === 'pendente') {
    const ha = n.dias == null ? '' : n.dias === 0 ? ' (emitida hoje)' : ` há ${n.dias} dia${n.dias === 1 ? '' : 's'}`;
    return n.contaEmNotas
      ? `Está em Recebimentos esperando a entrada${ha}. Aqui ela aparece como "Em recebimento" (aba Entrada).`
      : `Está em Recebimentos esperando a entrada${ha}. Aqui só aparecem notas com a entrada feita.`;
  }
  if (n.situacao === 'recebida_atraso') return `Entrada feita${n.recebidoEm ? ` em ${n.recebidoEm}` : ''}. Ela aparece aqui depois da atualização da noite.`;
  if (n.situacao === 'recebida_aqui') {
    return n.contaEmNotas && n.contaEmNotas !== contaTela
      ? `Está guardada na ${n.contaEmNotas === 'CASTRO' ? 'Castro' : 'Nova'}: troque a empresa no topo.`
      : 'Está guardada aqui; a aba, o período ou os filtros estão escondendo. Use a aba Todas e o período Tudo.';
  }
  return 'Foi cancelada no Recebimento de NF-e da Omie, por isso não virou nota de entrada.';
}

export default function AvisoNoRecebimento({ itens, contaTela, podeRecebimentos }: { itens: NotaNoRecebimento[]; contaTela: string; podeRecebimentos: boolean }) {
  if (!itens.length) return null;
  return (
    <div role="status" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-2, 8px)', textAlign: 'left' }}>
      {itens.map((n) => {
        const cor = n.situacao === 'pendente' ? 'warning' : n.situacao === 'cancelada' ? 'danger' : 'info';
        return (
          <div key={`${n.conta}-${n.idReceb}`} style={{
            background: `var(--c-${cor}-bg)`, color: `var(--c-${cor}-fg)`, border: '1px solid var(--c-border)', borderRadius: 10,
            padding: 'var(--sp-3, 12px) var(--sp-4, 16px)', display: 'flex', gap: 'var(--sp-3, 12px)', alignItems: 'center', flexWrap: 'wrap',
          }}>
            <div style={{ flex: '1 1 280px', minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 'var(--fs-sm)' }}>
                NF {n.numero}{n.serie ? `/${n.serie}` : ''} · {TITULO[n.situacao]}
                {n.conta !== contaTela && <span> · {n.conta === 'CASTRO' ? 'Castro' : 'Nova'}</span>}
              </div>
              <div style={{ fontSize: 'var(--fs-sm)', marginTop: 2 }}>
                {n.fornecedor}{n.valor ? ` · ${fmtRS(n.valor)}` : ''}{n.emissao ? ` · emitida ${n.emissao}` : ''}
              </div>
              <div style={{ fontSize: 'var(--fs-sm)', marginTop: 2 }}>{explicacao(n, contaTela)}</div>
            </div>
            {podeRecebimentos && n.situacao !== 'recebida_aqui' && (
              <Link href={linkRecebimentos(n)} style={{
                minHeight: 40, display: 'inline-flex', alignItems: 'center', padding: '0 var(--sp-4, 16px)', borderRadius: 8,
                background: 'var(--c-surface)', color: 'var(--c-text)', border: '1px solid var(--c-border-strong)', fontWeight: 600,
                fontSize: 'var(--fs-sm)', textDecoration: 'none', whiteSpace: 'nowrap',
              }}>
                {n.situacao === 'pendente' ? 'Abrir em Recebimentos →' : 'Ver em Recebimentos →'}
              </Link>
            )}
          </div>
        );
      })}
    </div>
  );
}
