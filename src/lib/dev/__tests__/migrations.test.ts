import { describe, expect, it } from 'vitest'
import { conferirArquivo, indiceDoOpenApi, objetosDoSql, ordenarResultados } from '../migrations'

const idx = indiceDoOpenApi({
  paths: { '/rpc/fazer_coisa': {}, '/tab_a': {} },
  definitions: {
    tab_a: { properties: { id: {}, nome: {}, nova: {} } },
    Ordem_Servico: { properties: { Id_Ordem: {}, faturando_desde: {} } },
    vw_x: { properties: { id: {} } },
  },
})

describe('objetosDoSql', () => {
  it('acha tabela, coluna, função e view; ignora schema que não é public e TEMP', () => {
    const sql = `
      create table if not exists public.tab_a (id bigint);
      CREATE TEMP TABLE rascunho (x int);
      create table storage.qualquer (x int);
      alter table tab_a add column if not exists nova text, add column outra int, add constraint ck check (true);
      alter table "Ordem_Servico" add column faturando_desde timestamptz;
      create or replace function public.fazer_coisa(p int) returns void language sql as $$ select 1 $$;
      create or replace function tg_algo() returns trigger language plpgsql as $$ begin return new; end $$;
      create or replace view vw_x as select 1 as id;
    `
    const nomes = objetosDoSql(sql).map((o) => `${o.tipo}:${o.nome}`).sort()
    expect(nomes).toEqual([
      'coluna:Ordem_Servico.faturando_desde',
      'coluna:tab_a.nova',
      'coluna:tab_a.outra',
      'funcao:fazer_coisa',
      'tabela:tab_a',
      'view:vw_x',
    ])
  })

  it('comentário não conta (limpeza opcional comentada)', () => {
    const sql = `create table tab_a (id int);
      -- drop table tab_a;
      /* alter table tab_a drop column nome; */`
    expect(objetosDoSql(sql)).toEqual([{ tipo: 'tabela', nome: 'tab_a', existe: true }])
  })

  it('a última ação vale: drop + create = deve existir', () => {
    const sql = `drop function if exists fazer_coisa(); create function fazer_coisa() returns int as $$ select 1 $$ language sql;`
    expect(objetosDoSql(sql)).toEqual([{ tipo: 'funcao', nome: 'fazer_coisa', existe: true }])
  })
})

describe('conferirArquivo', () => {
  it('aplicada quando tudo existe', () => {
    const r = conferirArquivo('a.sql', 'alter table tab_a add column nova text;', idx)
    expect(r.situacao).toBe('aplicada')
  })
  it('faltando quando nada existe', () => {
    const r = conferirArquivo('b.sql', 'create table tab_b (id int); alter table tab_b add column x int;', idx)
    expect(r.situacao).toBe('faltando')
    expect(r.faltam.map((o) => o.nome)).toEqual(['tab_b', 'tab_b.x'])
  })
  it('parcial quando parte existe', () => {
    const r = conferirArquivo('c.sql', 'alter table tab_a add column nova text, add column outra int;', idx)
    expect(r.situacao).toBe('parcial')
    expect(r.faltam.map((o) => o.nome)).toEqual(['tab_a.outra'])
  })
  it('drop: deve ter sumido', () => {
    expect(conferirArquivo('d.sql', 'drop table tab_velha;', idx).situacao).toBe('aplicada')
    expect(conferirArquivo('e.sql', 'drop table tab_a;', idx).situacao).toBe('faltando')
  })
  it('rollback, teste e limpeza não são para aplicar', () => {
    expect(conferirArquivo('rollback-treinamento.sql', 'drop table tab_a;', idx).situacao).toBe('nao_aplicar')
    expect(conferirArquivo('teste-autorizacoes.sql', 'create table t (x int);', idx).situacao).toBe('nao_aplicar')
    expect(conferirArquivo('propostas-assinatura-vendedor-limpeza.sql', 'alter table v drop column a;', idx).situacao).toBe('nao_aplicar')
    expect(conferirArquivo('frota-limpeza-x.sql', '', idx).situacao).toBe('nao_aplicar')
  })
  it('só gatilho/índice/insert = sem conferência', () => {
    const r = conferirArquivo('f.sql', `create index i on tab_a(id); insert into tab_a values (1);`, idx)
    expect(r.situacao).toBe('sem_conferencia')
  })
})

describe('ordenarResultados', () => {
  it('faltando e parcial primeiro', () => {
    const rs = ordenarResultados([
      { arquivo: 'z.sql', situacao: 'aplicada', conferidos: 1, ok: 1, faltam: [] },
      { arquivo: 'y.sql', situacao: 'parcial', conferidos: 2, ok: 1, faltam: [] },
      { arquivo: 'x.sql', situacao: 'faltando', conferidos: 1, ok: 0, faltam: [] },
    ])
    expect(rs.map((r) => r.arquivo)).toEqual(['x.sql', 'y.sql', 'z.sql'])
  })
})
