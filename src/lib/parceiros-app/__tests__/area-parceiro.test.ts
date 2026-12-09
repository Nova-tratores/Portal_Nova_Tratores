// Travas da ÁREA DO PARCEIRO (/parceiros). Ela mora dentro do portal, então o risco é
// um arquivo dela usar, sem querer, algo do portal interno com poder total.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const RAIZ = join(__dirname, '..', '..', '..');            // src/
const APP = join(RAIZ, 'app', 'parceiros');
const LIB = join(RAIZ, 'lib', 'parceiros-app');

function* arquivos(dir: string): Generator<string> {
  for (const nome of readdirSync(dir)) {
    const p = join(dir, nome);
    if (statSync(p).isDirectory()) { if (nome !== '__tests__') yield* arquivos(p); }
    else if (/\.(ts|tsx)$/.test(nome)) yield p;
  }
}
const rel = (p: string) => relative(RAIZ, p).split(sep).join('/');

// Telas/ações que abrem sem login, com o motivo
const PUBLICAS: Record<string, string> = {
  'app/parceiros/page.tsx': 'só redireciona para /parceiros/inicio',
  'app/parceiros/layout.tsx': 'casca visual, sem dados',
  'app/parceiros/(auth)/entrar/page.tsx': 'tela de login',
  'app/parceiros/(auth)/entrar/actions.ts': 'é o próprio login',
  'app/parceiros/(auth)/esqueci-senha/page.tsx': 'recuperação de senha',
  'app/parceiros/(auth)/esqueci-senha/actions.ts': 'pede o link por e-mail (resposta sempre igual, com limite)',
  'app/parceiros/(auth)/convite/page.tsx': 'protegida pelo link de uso único',
  'app/parceiros/(auth)/convite/actions.ts': 'confere o link de uso único de novo no servidor',
  'app/parceiros/(auth)/redefinir/page.tsx': 'protegida pelo link de uso único',
  'app/parceiros/(auth)/redefinir/actions.ts': 'confere o link de uso único de novo no servidor',
  'app/parceiros/termos/page.tsx': 'texto público dos termos de uso',
  'app/parceiros/(app)/acoes.ts': 'sair: só apaga a sessão, funciona mesmo sem sessão válida',
};

describe('área do parceiro (/parceiros)', () => {
  it('toda page e server action chama exigirSessao() (ou está na lista de públicas)', () => {
    const sem: string[] = [];
    for (const a of arquivos(APP)) {
      const r = rel(a);
      const t = readFileSync(a, 'utf8');
      const precisa = /\/(page|route)\.tsx?$/.test(r) || /^\s*['"]use server['"]/m.test(t);
      if (!precisa || r in PUBLICAS) continue;
      if (!/exigirSessao\(/.test(t)) sem.push(r);
    }
    expect(sem).toEqual([]);
  });

  it('a lista de públicas só tem arquivos que existem', () => {
    const existem = new Set([...arquivos(APP)].map(rel));
    expect(Object.keys(PUBLICAS).filter((p) => !existem.has(p))).toEqual([]);
  });

  it('NÃO importa nada do portal interno com poder total (service role, Omie, supabase)', () => {
    // a área do parceiro só pode usar lib/parceiros-app, o envio de e-mail do portal e o catálogo de
    // peças do portal (o mesmo do link público /carrinho/[token]: só código/nome, GET aberto, sem preço)
    const PERMITIDOS = /^@\/lib\/parceiros-app\/|^@\/lib\/ajustes\/email$|^@\/components\/ppv\/CatalogoNovo$/;
    const ruins: string[] = [];
    for (const a of [...arquivos(APP), ...arquivos(LIB)]) {
      const t = readFileSync(a, 'utf8');
      for (const m of t.matchAll(/from\s+['"](@\/[^'"]+)['"]/g)) {
        if (!PERMITIDOS.test(m[1])) ruins.push(`${rel(a)} → ${m[1]}`);
      }
      // exceção ÚNICA: lib/parceiros-app/arquivos.ts lê/grava no balde privado parceiros-midias
      const storage = rel(a) === 'lib/parceiros-app/arquivos.ts';
      if (/supabaseAdmin|@supabase\/|OMIE_/.test(t) || (!storage && /SUPABASE_SERVICE_ROLE/.test(t))) ruins.push(`${rel(a)} → usa supabase/Omie`);
      if (storage && !/const BALDE = 'parceiros-midias'/.test(t)) ruins.push(`${rel(a)} → balde diferente de parceiros-midias`);
    }
    expect(ruins).toEqual([]);
  });

  it('nenhuma consulta fala de preço, custo, CMC ou estoque', () => {
    const ruins: string[] = [];
    for (const a of [...arquivos(APP), ...arquivos(LIB)]) {
      const t = readFileSync(a, 'utf8');
      for (const m of t.matchAll(/sql(?:<[^>]*>)?\(\s*`([^`]*)`/g)) {
        if (/(preco|custo|cmc|valor_|margem|desconto|estoque)/i.test(m[1])) ruins.push(rel(a));
      }
    }
    expect(ruins).toEqual([]);
  });
});
