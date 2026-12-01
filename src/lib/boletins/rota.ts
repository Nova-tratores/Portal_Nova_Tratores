// Casca comum das rotas /api/boletins/*: quem vê, quem publica, quem marca campanha, e o erro em JSON.
import { NextResponse } from 'next/server';
import type { OpcaoAcesso, UsuarioRota } from '@/lib/ajustes/permissao-server';
import { ErroBoletim, type Autor } from './server';
import { MODULOS_VER_BOLETINS } from './acesso';

/** Ver = o módulo ou quem trabalha no pós-vendas/peças (mesma régua da tela). */
export const VER: OpcaoAcesso[] = MODULOS_VER_BOLETINS.map((modulo) => ({ modulo }));
export const PUBLICAR: OpcaoAcesso[] = [{ modulo: 'boletins', acao: 'publicar' }];
export const CAMPANHAS: OpcaoAcesso[] = [{ modulo: 'boletins', acao: 'campanhas' }, { modulo: 'boletins', acao: 'publicar' }];

export function podeAcao(u: UsuarioRota, acao: 'publicar' | 'campanhas'): boolean {
  if (u.isAdmin || u.modulos.includes('boletins') || u.modulos.includes(`boletins:${acao}`)) return true;
  return acao === 'campanhas' && u.modulos.includes('boletins:publicar');
}

export const autor = (u: UsuarioRota): Autor => ({ id: u.id, nome: u.nome, email: u.email });

export function respostaErro(e: unknown) {
  if (e instanceof ErroBoletim) return NextResponse.json({ ok: false, error: e.message, ...e.extra }, { status: e.status });
  console.error('[boletins]', e);
  return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : 'erro' }, { status: 500 });
}
