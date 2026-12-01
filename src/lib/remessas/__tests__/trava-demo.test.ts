import { describe, it, expect } from 'vitest';
import { demosQueSeguram, mensagemDemoAberta, type DemoComProdutos } from '../regras';

const demo = (o: Partial<DemoComProdutos> = {}): DemoComProdutos => ({
  conta: 'nova', idRemessa: 2556256420, numero: '3807', destinatario: 'MAURICIO ANTONIO MEDA', situacao: 'em_demonstracao',
  tipo: 'demonstracao', produtos: ['2542093235'], ...o,
});

describe('trava do faturamento: máquina em demonstração', () => {
  it('segura quando o produto do pedido está numa demonstração aberta da mesma empresa', () => {
    expect(demosQueSeguram([demo()], 'nova', [2542093235])).toHaveLength(1);
    expect(demosQueSeguram([demo({ situacao: 'vencida' })], 'nova', ['2542093235'])).toHaveLength(1);
    expect(demosQueSeguram([demo({ situacao: 'conferir' })], 'nova', [2542093235])).toHaveLength(1);
  });
  it('não segura depois da volta, da venda no cliente, da renovação ou sem NF', () => {
    for (const situacao of ['devolvida', 'virou_venda', 'renovada', 'cancelada', 'sem_nota'] as const) {
      expect(demosQueSeguram([demo({ situacao })], 'nova', [2542093235])).toHaveLength(0);
    }
  });
  it('outra empresa, outro produto, outro tipo ou pedido sem código não seguram', () => {
    expect(demosQueSeguram([demo()], 'castro', [2542093235])).toHaveLength(0);
    expect(demosQueSeguram([demo()], 'nova', [111])).toHaveLength(0);
    expect(demosQueSeguram([demo({ tipo: 'os' })], 'nova', [2542093235])).toHaveLength(0);
    expect(demosQueSeguram([demo()], 'nova', [null, 0, undefined])).toHaveLength(0);
  });
  it('mensagem cita a remessa e o caminho para liberar', () => {
    expect(mensagemDemoAberta([])).toBe('');
    const m = mensagemDemoAberta([demo()]);
    expect(m).toMatch(/remessa nº 3807/);
    expect(m).toMatch(/registre a volta/);
    expect(m).toMatch(/Vendeu — fica com o cliente/);
  });
});
