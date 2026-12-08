// Saldo do estoque NA HORA: quando o Omie avisa (webhook) que saiu nota, pedido ou OS,
// roda a mesma atualização do robô 'estoque-saldos-rapido' (sincronizarSaldosRapido),
// sem esperar os 30 min. O robô de 30 min continua como reserva.
//
// - Espera 1 min depois do ÚLTIMO aviso: o Omie leva alguns segundos para baixar o estoque,
//   e um faturamento gera vários avisos seguidos (pedido + nota) — vira uma rodada só.
// - Uma rodada por vez neste processo; aviso que chega durante a rodada marca "de novo" no fim.
// - Fica no cron_runs como 'estoque-saldos-rapido' com disparado_por = 'webhook'
//   (o selo "atualizado há X" das telas de estoque enxerga).
// - Desliga com ESTOQUE_SALDO_NA_HORA=off.
import type { Conta } from './conta';

export const ESPERA_MS = 60_000;

export interface FilaSaldo {
  pedir(conta: Conta): void;
  /** só para teste/diagnóstico */
  estado(): { esperando: Conta[]; rodando: boolean; deNovo: boolean };
}

/** Fila com espera (debounce) — `rodar` recebe as contas juntadas.
 *  Se `rodar` devolver `{ pulado: true }` (o robô de 30 min estava rodando), tenta de novo depois da espera. */
export function criarFilaSaldo(rodar: (contas: Conta[]) => Promise<{ pulado?: boolean } | unknown>, esperaMs = ESPERA_MS): FilaSaldo {
  const esperando = new Set<Conta>();
  let timer: ReturnType<typeof setTimeout> | null = null;
  let rodando = false;
  let deNovo = false;

  const agendar = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(disparar, esperaMs);
  };

  async function disparar() {
    timer = null;
    if (rodando) { deNovo = true; return; }
    const contas = [...esperando];
    esperando.clear();
    if (!contas.length) return;
    rodando = true;
    try {
      const r = await rodar(contas);
      if ((r as { pulado?: boolean } | undefined)?.pulado) for (const c of contas) esperando.add(c);
    } catch (e) {
      console.error('[saldo-na-hora] erro:', e instanceof Error ? e.message : e);
    } finally {
      rodando = false;
      if (deNovo || esperando.size) { deNovo = false; agendar(); }
    }
  }

  return {
    pedir(conta) {
      esperando.add(conta);
      if (rodando) { deNovo = true; return; }
      agendar();
    },
    estado: () => ({ esperando: [...esperando], rodando, deNovo }),
  };
}

async function rodarSaldos(contas: Conta[]) {
  const { comCronRun } = await import('@/lib/cron/observar');
  const { sincronizarSaldosRapido } = await import('./produtos-sync');
  const { capturarSnapshotMensal, capturarSnapshotTipoMensal } = await import('./cruzamento-familia');
  // lockMinutos: se o robô de 30 min estiver rodando agora, esta rodada pula (ele já traz tudo).
  return comCronRun('estoque-saldos-rapido', async () => {
    const partes: string[] = [];
    const erros: string[] = [];
    for (const conta of contas) {
      try {
        const r = await sincronizarSaldosRapido(conta);
        if (r.atualizados > 0) {
          await capturarSnapshotMensal(conta).catch(() => null);
          await capturarSnapshotTipoMensal(conta).catch(() => null);
        }
        partes.push(`${conta} ${r.atualizados} mudaram${r.zerados ? ` (${r.zerados} zeradas)` : ''}`);
        // Movimentação dos últimos dias (tela de movimentação de produto em dia na hora)
        if (process.env.ESTOQUE_MOVIMENTOS !== 'off') {
          const { sincronizarRecentes } = await import('./movimentos-sync');
          await sincronizarRecentes(conta, 2).catch(() => null);
        }
      } catch (e) {
        erros.push(`${conta}: ${(e as Error).message}`);
      }
    }
    if (erros.length && !partes.length) throw new Error(erros.join(' | '));
    return { resumo: ['aviso do Omie', ...partes, ...erros.map((x) => 'erro ' + x)].join(' · ') };
  }, { lockMinutos: 5, disparadoPor: 'webhook', fechamento: (r) => ({ detalhe: r.resumo }) });
}

const G = globalThis as unknown as { __saldoNaHora?: FilaSaldo };

/** Chamado pelo webhook do Omie. `nomeConta` = "Nova Tratores" / "Castro Pecas". */
export function pedirSaldoNaHora(nomeConta: string): void {
  if (process.env.ESTOQUE_SALDO_NA_HORA === 'off') return;
  const conta: Conta = /castro/i.test(nomeConta) ? 'CASTRO' : 'NOVA';
  (G.__saldoNaHora ??= criarFilaSaldo(rodarSaldos)).pedir(conta);
}
