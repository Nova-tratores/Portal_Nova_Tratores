import { describe, expect, it } from 'vitest';
import { tipoPorConteudo } from '@/lib/parceiros-app/tipo-arquivo';

const bytes = (...partes: (number[] | string)[]) =>
  new Uint8Array(partes.flatMap((p) => (typeof p === 'string' ? [...p].map((c) => c.charCodeAt(0)) : p)));

describe('tipo real do arquivo pelos primeiros bytes', () => {
  it('reconhece JPG, PNG, WEBP, PDF, MP4 e MOV', () => {
    expect(tipoPorConteudo(bytes([0xff, 0xd8, 0xff, 0xe0]))?.mime).toBe('image/jpeg');
    expect(tipoPorConteudo(bytes([0x89], 'PNG', [0x0d, 0x0a]))?.mime).toBe('image/png');
    expect(tipoPorConteudo(bytes('RIFF', [0, 0, 0, 0], 'WEBP'))?.mime).toBe('image/webp');
    expect(tipoPorConteudo(bytes('%PDF-1.7'))?.tipo).toBe('pdf');
    expect(tipoPorConteudo(bytes([0, 0, 0, 0x18], 'ftyp', 'isom'))?.mime).toBe('video/mp4');
    expect(tipoPorConteudo(bytes([0, 0, 0, 0x14], 'ftyp', 'qt  '))?.mime).toBe('video/quicktime');
  });

  it('recusa programa disfarçado, HTML e SVG (podem levar código)', () => {
    expect(tipoPorConteudo(bytes('MZ', [0x90, 0]))).toBeNull();          // .exe renomeado
    expect(tipoPorConteudo(bytes('<html><script>'))).toBeNull();
    expect(tipoPorConteudo(bytes('<svg onload='))).toBeNull();
  });
});
