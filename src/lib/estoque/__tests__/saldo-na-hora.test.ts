import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { criarFilaSaldo } from '../saldo-na-hora';
import type { Conta } from '../conta';

describe('saldo na hora (aviso do Omie)', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('vários avisos seguidos viram UMA rodada, 1 min depois do último', async () => {
    const rodar = vi.fn(async (_c: Conta[]) => ({}));
    const fila = criarFilaSaldo(rodar, 60_000);
    fila.pedir('NOVA');
    await vi.advanceTimersByTimeAsync(30_000);
    fila.pedir('NOVA');
    fila.pedir('CASTRO');
    await vi.advanceTimersByTimeAsync(59_000);
    expect(rodar).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(rodar).toHaveBeenCalledTimes(1);
    expect(rodar.mock.calls[0][0].sort()).toEqual(['CASTRO', 'NOVA']);
  });

  it('aviso durante a rodada faz mais uma rodada no fim (não duas ao mesmo tempo)', async () => {
    let terminar: () => void = () => {};
    const rodar = vi.fn((_c: Conta[]) => new Promise<object>((ok) => { terminar = () => ok({}); }));
    const fila = criarFilaSaldo(rodar, 1_000);
    fila.pedir('NOVA');
    await vi.advanceTimersByTimeAsync(1_000);
    expect(fila.estado().rodando).toBe(true);
    fila.pedir('NOVA');
    await vi.advanceTimersByTimeAsync(5_000);
    expect(rodar).toHaveBeenCalledTimes(1);
    terminar();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(rodar).toHaveBeenCalledTimes(2);
  });

  it('se o robô de 30 min estava rodando (pulado), tenta de novo depois', async () => {
    const rodar = vi.fn()
      .mockResolvedValueOnce({ pulado: true })
      .mockResolvedValueOnce({ pulado: false });
    const fila = criarFilaSaldo(rodar, 1_000);
    fila.pedir('CASTRO');
    await vi.advanceTimersByTimeAsync(1_000);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(rodar).toHaveBeenCalledTimes(2);
    expect(rodar.mock.calls[1][0]).toEqual(['CASTRO']);
  });

  it('erro na rodada não trava a fila', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const rodar = vi.fn().mockRejectedValueOnce(new Error('Omie fora')).mockResolvedValue({});
    const fila = criarFilaSaldo(rodar, 1_000);
    fila.pedir('NOVA');
    await vi.advanceTimersByTimeAsync(1_000);
    fila.pedir('NOVA');
    await vi.advanceTimersByTimeAsync(1_000);
    expect(rodar).toHaveBeenCalledTimes(2);
  });
});
