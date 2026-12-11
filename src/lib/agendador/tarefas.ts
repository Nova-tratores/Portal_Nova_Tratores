// Registro das tarefas do agendador: `agendamentos.handler` → função que roda.
// Cada tarefa devolve um resumo curto (vai para cron_runs.detalhe) ou lança erro.
// Devolver `{ pular: 'motivo' }` = não havia o que fazer/desligada; não conta como erro.
//
// Regra: a tarefa NÃO se registra no cron_runs sozinha — quem registra é o motor
// (src/lib/agendador/motor.ts). Os interruptores por variável de ambiente que
// existiam no instrumentation.ts continuam valendo aqui.
// Imports dinâmicos: só carrega o módulo da tarefa quando ela roda.

export type ResultadoTarefa = { resumo?: string; pular?: string; progresso?: Record<string, string> };
export type ContextoTarefa = { chave: string };
export type Tarefa = (parametros: Record<string, unknown>, ctx: ContextoTarefa) => Promise<ResultadoTarefa>;

const desligada = (env: string) => process.env[env] === 'off';
const baseInterna = () => `http://127.0.0.1:${process.env.PORT || 3000}`;

/**
 * Chama uma rota do próprio portal (dentro do servidor) com a senha dos agendamentos,
 * esperando a resposta. Usa node:http e não fetch: o fetch do Node desiste em 300 s
 * e há rota que leva 15 min (oportunidades, fechar o dia da frota).
 */
async function chamarRotaInterna(metodo: string, caminho: string, timeoutMin: number): Promise<{ status: number; corpo: string }> {
  const http = await import('node:http');
  const segredo = process.env.CRON_SECRET || '';
  if (!segredo) throw new Error('CRON_SECRET não configurado — a rota recusaria a chamada.');
  return new Promise((resolve, reject) => {
    const req = http.request({
      host: '127.0.0.1', port: Number(process.env.PORT || 3000), path: caminho, method: metodo,
      headers: { authorization: `Bearer ${segredo}`, 'x-cron-secret': segredo, 'x-agendador': '1', 'content-length': 0 },
    }, (res) => {
      let corpo = '';
      res.setEncoding('utf8');
      res.on('data', (c: string) => { if (corpo.length < 20_000) corpo += c; });
      res.on('end', () => resolve({ status: res.statusCode || 0, corpo }));
    });
    req.setTimeout(timeoutMin * 60_000, () => req.destroy(new Error(`a rota não respondeu em ${timeoutMin} min`)));
    req.on('error', reject);
    req.end();
  });
}

/** Resumo curto da resposta JSON da rota (sem listas grandes). */
function resumirResposta(corpo: string): string {
  try {
    const j = JSON.parse(corpo);
    const enxuto = JSON.stringify(j, (_k, v) => (Array.isArray(v) ? `[${v.length} itens]` : v));
    return enxuto.length > 400 ? enxuto.slice(0, 400) + '…' : enxuto;
  } catch {
    return corpo.slice(0, 200) || 'ok';
  }
}

const resumoJson = (v: unknown) => resumirResposta(JSON.stringify(v ?? {}));

export const TAREFAS: Record<string, Tarefa> = {
  // Agendamentos trazidos do GitHub que não usam a Omie (etapa 3): cada um chama a
  // própria rota de cron, como o GitHub fazia — parametros { metodo, caminho, timeout_min }.
  'rota-interna': async (p) => {
    const metodo = String(p.metodo || 'POST').toUpperCase();
    const caminho = String(p.caminho || '');
    if (!caminho.startsWith('/api/')) throw new Error('parametros.caminho precisa começar com /api/');
    const { status, corpo } = await chamarRotaInterna(metodo, caminho, Number(p.timeout_min) || 20);
    if (status >= 400) throw new Error(`a rota respondeu HTTP ${status}: ${corpo.slice(0, 300)}`);
    try {
      const j = JSON.parse(corpo);
      if (j && (j.pulado === true || typeof j.pulado === 'string')) return { pular: typeof j.pulado === 'string' ? j.pulado : 'nada a fazer' };
      if (j && j.sucesso === false) throw new Error(String(j.erro || j.error || 'a rota devolveu sucesso: false'));
    } catch (e) {
      if (e instanceof SyntaxError) { /* resposta não-JSON: segue com o texto */ } else throw e;
    }
    return { resumo: resumirResposta(corpo) };
  },

  // Inspetor do Portal (José, 30/11/2026): 4 vezes por dia lê uma etapa da jornada da empresa (código, números,
  // uso, OPAs) e aponta bugs, fluxos mal feitos, design fora do padrão e ideias. Só lê. INSPETOR_PORTAL=off desliga.
  // parametros.etapa (opcional) força uma etapa (ids em src/lib/inspetor/frentes.ts).
  // Opa de departamento sem andamento em 24h → avisa o Diretor, uma vez por Opa (José, 01/12/2026).
  // OPA_COBRANCA=off desliga. Ver src/lib/opa/cobranca-server.ts.
  'opa-cobranca-24h': async () => {
    if (desligada('OPA_COBRANCA')) return { pular: 'desligada (OPA_COBRANCA=off)' }
    const { cobrarOpasParados } = await import('@/lib/opa/cobranca-server')
    return cobrarOpasParados()
  },

  // Ponto (José, 08/12/2026): toda noite copia os funcionários do RH para ponto_pessoa, liga a jornada
  // padrão em quem não tem e calcula os últimos 7 dias (a falta aparece). PONTO_PESSOAS=off desliga.
  'ponto-pessoas': async () => {
    if (desligada('PONTO_PESSOAS')) return { pular: 'desligada (PONTO_PESSOAS=off)' };
    const { sincronizarPessoasPonto } = await import('@/lib/ponto/pessoas-server');
    const x = await sincronizarPessoasPonto();
    return {
      resumo: `${x.gravadas} pessoas · ${x.jornadas_ligadas} jornadas ligadas · ${x.dias_calculados} dias calculados`
        + (x.sem_setor.length ? ` · sem setor: ${x.sem_setor.join(', ')}` : '')
        + (x.sem_cpf.length ? ` · sem CPF: ${x.sem_cpf.join(', ')}` : ''),
    };
  },

  'inspetor-portal': async (p) => {
    const { rodarInspetor } = await import('@/lib/inspetor/inspetor-server');
    return rodarInspetor(p);
  },

  // Novidades do dia (José, 22/10/2026): às 07:00, o que mudou ontem em cada módulo
  // vira aviso publicado + sino para quem tem acesso ao módulo. NOVIDADES_DIARIAS=off desliga.
  'novidades-diarias': async () => {
    if (desligada('NOVIDADES_DIARIAS')) return { pular: 'NOVIDADES_DIARIAS=off' };
    const { publicarNovidadesDoDia } = await import('@/lib/conhecimento/novidades-diarias-server');
    const r = await publicarNovidadesDoDia();
    if (!r.versoes) return { pular: 'nenhuma versão nova desde o último aviso' };
    return { resumo: `${r.versoes} versão(ões) · ${r.novidades.length} módulo(s): ${r.novidades.map((n) => n.modulo).join(', ') || '—'} · ${r.avisados} pessoa(s) avisada(s)` };
  },

  // Tratorilson organiza a semana de tickets de cada pessoa (José, 29/10/2026): às 07:00 dá um dia aos
  // tickets sem prazo; na dúvida de prioridade pergunta num popup. Chave geral + opt-out por pessoa na Central.
  'tratorilson-tickets': async () => {
    if (desligada('TRATORILSON_TICKETS')) return { pular: 'TRATORILSON_TICKETS=off' };
    const { organizarTickets } = await import('@/lib/tickets/tratorilson-server');
    const r = await organizarTickets();
    if (r.pulado) return { pular: r.pulado };
    return { resumo: `${r.pessoas} pessoa(s) · ${r.marcados} ticket(s) com dia · ${r.perguntas} pergunta(s)` };
  },

  // CRM automático (José, 23/10/2026): toda OS faturada há 3–15 dias vira uma ligação
  // de satisfação no /feedbacks/crm, já preenchida. FEEDBACKS_CRM_AUTO=off desliga.
  'feedbacks-crm-automatico': async () => {
    if (desligada('FEEDBACKS_CRM_AUTO')) return { pular: 'FEEDBACKS_CRM_AUTO=off' };
    const { gerarCrmDasOS } = await import('@/lib/feedbacks/crm-automatico-server');
    const r = await gerarCrmDasOS({ gravar: true });
    if ('pulado' in r) return { pular: r.pulado };
    const pul = Object.entries(r.puladas).map(([m, n]) => `${m} ${n}`).join(', ');
    if (!r.criadas) return { pular: `nenhuma OS nova para o CRM (${r.candidatas} na janela${pul ? ` · ${pul}` : ''})` };
    return { resumo: `${r.criadas} ligação(ões) criada(s) de ${r.candidatas} OS na janela${pul ? ` · puladas: ${pul}` : ''}` };
  },

  // Características das peças (espelho produtos_caracteristicas: locação, "Tipo:"…),
  // as duas contas. Veio do GitHub (ajustes-sync-caracteristicas.yml), que disparava
  // as 03:00 da madrugada só no papel (rodava 9h–12h e morria em deploy).
  // Retomada por conta: interrompida no meio da CASTRO, a próxima rodada do dia pula a NOVA.
  'ajustes-sync-caracteristicas': async (_p, ctx) => {
    const { iniciarSyncCaracteristicas } = await import('@/lib/ajustes/caracteristicas');
    const { getContasOmie } = await import('@/lib/ajustes/conta');
    const { lerRetomada, marcarFeito, limparRetomada } = await import('./retomada');
    const feitas = await lerRetomada(ctx.chave);
    const faltam = getContasOmie().map((c) => c.label as string).filter((l) => !feitas.includes(l));
    if (!faltam.length) { await limparRetomada(ctx.chave); return { pular: `já feito hoje (${feitas.join(', ')})` }; }
    // Completa aos domingos (limpa produto excluído da Omie) ou sem rodada certa recente;
    // nos outros dias lê da Omie só o que foi alterado desde a última certa (1 página por
    // conta em vez de ~60). Conferido 22/10: editar característica muda a data de alteração.
    const { decidirModo } = await import('@/lib/ajustes/caracteristicas-diff');
    const { supabaseAdmin } = await import('@/lib/server/supabase-admin');
    const { data: ok } = await supabaseAdmin.from('cron_runs').select('iniciado_em')
      .eq('job', ctx.chave).eq('status', 'ok').order('iniciado_em', { ascending: false }).limit(1);
    const decisao = decidirModo(ok?.[0]?.iniciado_em ? new Date(ok[0].iniciado_em) : null, new Date());
    const r = await iniciarSyncCaracteristicas('agendador', {
      aguardar: true,
      contas: faltam,
      aoConcluirConta: (label: string) => marcarFeito(ctx.chave, label),
      incrementalDesde: decisao.modo === 'incremental' ? decisao.desde : undefined,
    });
    if (r.jaRodando) return { pular: 'sync já em andamento (botão da tela)' };
    if (!r.ok) throw new Error(r.erro || 'sync falhou');
    // Terminou inteira: a próxima rodada (ex.: a das 20:00 depois de um "Rodar agora") é completa.
    await limparRetomada(ctx.chave);
    type Det = { lidos: number; novas: number; alteradas: number; removidas: number; iguais: number; remocaoSuspensa?: number };
    const detalhe = (r.resumo?.detalhe || {}) as Record<string, Det>;
    const progresso: Record<string, string> = Object.fromEntries(Object.entries(detalhe).map(([k, d]) =>
      [k, `${d.lidos} lidas · ${d.novas} novas · ${d.alteradas} alteradas · ${d.removidas} removidas${d.remocaoSuspensa ? ` · ⚠ ${d.remocaoSuspensa} remoções SUSPENSAS (leitura suspeita)` : ''}`]));
    for (const l of feitas) progresso[l] = 'já feito antes (retomada)';
    const soma = (c: Exclude<keyof Det, 'remocaoSuspensa'>) => Object.values(detalhe).reduce((a, d) => a + d[c], 0);
    const modoTxt = decisao.modo === 'incremental' ? `incremental desde ${decisao.desde}` : `completa (${decisao.motivo})`;
    return { resumo: `Leitura ${modoTxt}: ${soma('lidos')} lidas · gravadas ${soma('novas') + soma('alteradas')} (${soma('novas')} novas, ${soma('alteradas')} alteradas) · ${soma('removidas')} removidas${feitas.length ? ` · retomada: ${feitas.join(', ')} já feitas` : ''}`, progresso };
  },

  'pecas-alocacao-rapido': async () => {
    if (desligada('ALOCACAO_RAPIDO')) return { pular: 'desligado (ALOCACAO_RAPIDO=off)' };
    const { verificarAlocacaoRapido } = await import('@/lib/pecas/alocacao-rapido');
    const res = await verificarAlocacaoRapido();
    const erros = res.sync.filter((s) => s.erro).map((s) => `${s.conta}: ${s.erro}`);
    if (erros.length === res.sync.length && erros.length > 0) throw new Error(erros.join(' | '));
    const a = res.alocacao;
    // fretes (CT-e) pendentes ligados sozinhos à nota da carga pela transportadora (10/12/2026)
    const fretes = await ligarFretesDasContas();
    if (a.pulado) return { resumo: `${a.pulado}${fretes}` };
    return { resumo: `abertas ${a.abertas} (${a.pecasNovas} peças) · fechadas ${a.fechadas}${fretes}${erros.length ? ` · ${erros.join(' | ')}` : ''}` };
  },

  // Marketing (Fase 2, 23/11/2026): desliga promoção vencida, avisa a que vence em 3 dias e a campanha parada.
  'marketing-diario': async () => {
    if (desligada('MARKETING_DIARIO')) return { pular: 'desligado (MARKETING_DIARIO=off)' };
    const { cronMarketingDiario } = await import('@/lib/marketing/diario');
    const { gerarIdeiasDePost } = await import('@/lib/marketing/pautas');
    const r = await cronMarketingDiario();
    // Fase 6.1 (24/11/2026): ideias de post que nascem de venda, revisão, aniversário de compra e busca sem resultado
    const id = await gerarIdeiasDePost().catch((e) => ({ pulado: (e as Error).message, criadas: 0 }));
    const resumo = `promoções desligadas ${r.promocoesDesligadas} · avisadas ${r.promocoesAvisadas} · campanhas paradas ${r.campanhasAvisadas} · ${id.pulado ? `ideias: ${id.pulado}` : `${id.criadas} ideia(s) de post`}`;
    if (r.erros.length === 3) throw new Error(r.erros.join(' | '));
    return { resumo: r.erros.length ? `${resumo} · ${r.erros.join(' | ')}` : resumo };
  },

  // Marketing (25/11/2026): números do Instagram (alcance, visualizações, interações, toques no link, seguidores)
  // dos últimos 3 dias, pela conta ligada em Conteúdo e publicar → Contas (lib/marketing/redes/meta.ts).
  'marketing-redes-numeros': async () => {
    if (desligada('MARKETING_REDES_NUMEROS')) return { pular: 'desligado (MARKETING_REDES_NUMEROS=off)' };
    const { coletarInstagram, coletarFacebook } = await import('@/lib/marketing/redes/meta');
    // Uma rede com erro não impede a outra (25/11/2026: Facebook entrou)
    const rs: { resumo: string; pulado?: string }[] = await Promise.all([coletarInstagram(3), coletarFacebook(3)]
      .map((p) => p.catch((e: Error) => ({ resumo: `erro: ${e.message}` }))));
    const feitos = rs.filter((r) => !r.pulado).map((r) => r.resumo);
    return feitos.length ? { resumo: feitos.join(' | ') } : { pular: rs.map((r) => r.pulado).join(' · ') };
  },

  // Marketing (30/11/2026, José: "deixei para as 17 horas mas não postou"): publica no Instagram/Facebook os posts
  // "Pronto" cuja hora chegou (lib/marketing/redes/publicar.ts). MARKETING_POSTAR_AGENDADOS=off desliga.
  'marketing-postar-agendados': async () => {
    if (desligada('MARKETING_POSTAR_AGENDADOS')) return { pular: 'desligado (MARKETING_POSTAR_AGENDADOS=off)' };
    const { postarAgendados } = await import('@/lib/marketing/redes/publicar');
    return postarAgendados();
  },

  // Marketing (26/11/2026): robô de posts — preenche o calendário 30 dias à frente (lib/marketing/robo/robo.ts).
  'marketing-robo-posts': async () => {
    if (desligada('MARKETING_ROBO_POSTS')) return { pular: 'desligado (MARKETING_ROBO_POSTS=off)' };
    const { rodarRobo, arteDasPautas } = await import('@/lib/marketing/robo/robo');
    const r = await rodarRobo();
    // 07/12/2026 (plano do gerador, Fase 3): as pautas que chegaram perto da data ganham a arte agora
    const a = await arteDasPautas().catch((e: Error) => ({ resumo: `pautas: erro ${e.message}` }));
    const resumo = [r.resumo, a.resumo].filter(Boolean).join(' · ');
    return resumo ? { resumo } : { pular: r.pulado || 'nada a fazer' };
  },

  // Marketing (02/12/2026): 1 post de cada máquina do estoque (lib/marketing/robo/maquinasEstoque.ts).
  'marketing-maquinas-estoque': async () => {
    if (desligada('MARKETING_MAQUINAS_ESTOQUE')) return { pular: 'desligado (MARKETING_MAQUINAS_ESTOQUE=off)' };
    const { rodarMaquinas } = await import('@/lib/marketing/robo/maquinasEstoque');
    return rodarMaquinas();
  },

  // Marketing (02/12/2026): 5 stories por dia das máquinas do estoque, em roda (prepara os de amanhã).
  // 07/12/2026 (José): todo dia testa se OpenAI e Claude têm crédito; se não, avisa só o T.I.
  'ti-saude-ia': async () => {
    const { saudeIA } = await import('@/lib/ti/saudeIA');
    return saudeIA();
  },
  // 07/12/2026 (José): toda sexta, tarefa para ele tirar fotos novas dos implementos que mais precisam
  'marketing-fotos-da-semana': async () => {
    const { tarefaFotosDaSemana } = await import('@/lib/marketing/robo/fotosDaSemana');
    return tarefaFotosDaSemana();
  },
  'marketing-stories-estoque': async () => {
    if (desligada('MARKETING_STORIES_ESTOQUE')) return { pular: 'desligado (MARKETING_STORIES_ESTOQUE=off)' };
    // 02/12/2026: prepara o dia seguinte inteiro: 5 stories do estoque + o feed Mahindra das 09:00 (animado seg/qua/sex)
    const { storiesDoEstoque } = await import('@/lib/marketing/robo/maquinasEstoque');
    const { feedMahindraDoDia } = await import('@/lib/marketing/robo/robo');
    type R = { resumo?: string; pular?: string };
    const st: R = await storiesDoEstoque().catch((e: Error) => ({ resumo: `stories: erro ${e.message}` }));
    const fd: R = desligada('MARKETING_FEED_MAHINDRA') ? { pular: 'feed desligado' } : await feedMahindraDoDia().catch((e: Error) => ({ resumo: `feed: erro ${e.message}` }));
    return { resumo: [st.resumo || st.pular, fd.resumo || fd.pular].filter(Boolean).join(' · ') };
  },

  // Marketing (27/11/2026): radar dos concorrentes no Instagram — coleta todo dia; análise da IA uma vez por semana.
  'marketing-rivais': async () => {
    if (desligada('MARKETING_RIVAIS')) return { pular: 'desligado (MARKETING_RIVAIS=off)' };
    const { rodarRadar } = await import('@/lib/marketing/rivais/rivais');
    return { resumo: (await rodarRadar()).resumo };
  },

  // Marketing (Fase 4.3, 23/11/2026): conversa que começou com o código de um post conta como contato dele.
  'marketing-contatos-posts': async () => {
    if (desligada('MARKETING_CONTATOS_POSTS')) return { pular: 'desligado (MARKETING_CONTATOS_POSTS=off)' };
    const { cronContatosPosts } = await import('@/lib/marketing/contatos-posts');
    const { alertarLeadsSemResposta } = await import('@/lib/marketing/leads-alerta');
    // Fase 5.3 (23/11/2026): no mesmo ritmo, avisa lead "novo" há mais de 1 h de horário comercial
    const [r, al] = await Promise.all([cronContatosPosts(), alertarLeadsSemResposta()]);
    const partes = [r.pulado ? `posts: ${r.pulado}` : `${r.lidas} conversas lidas · ${r.achadas} vieram de post`,
      al.pulado ? `leads: ${al.pulado}` : `${al.avisados} lead(s) sem resposta avisados`];
    if (r.pulado && al.pulado) return { pular: partes.join(' · ') };
    return { resumo: partes.join(' · ') };
  },

  // Central de Trabalho: resumo de fim de dia no sino (melhorias 6.1; sql/central-resumo-dia.sql).
  'central-resumo-dia': async () => {
    if (desligada('CENTRAL_RESUMO_DIA')) return { pular: 'desligado (CENTRAL_RESUMO_DIA=off)' };
    const { resumoDoDia } = await import('@/lib/trabalho/painel-server');
    return resumoDoDia();
  },

  // Reuniões: gravações agora ficam PARA SEMPRE (José, 02/12/2026). O robô ficou sem trabalho; continua
  // aqui só para não dar erro se o agendamento ainda estiver ativo no banco.
  'reunioes-gravacoes-limpar': async () => ({ pular: 'gravações das reuniões ficam para sempre (02/12/2026)' }),

  // Portal de Parceiros (08/12/2026): copia as peças (só código/descrição/unidade, SEM preço) para o
  // schema parceiros. Roda dentro do banco (função par_admin_sync_produtos); leva segundos.
  'parceiros-sync-produtos': async () => {
    if (desligada('PARCEIROS_SYNC_PRODUTOS')) return { pular: 'desligado (PARCEIROS_SYNC_PRODUTOS=off)' };
    const { sincronizarProdutosParceiros } = await import('@/lib/parceiros/admin-server');
    const r = await sincronizarProdutosParceiros();
    return { resumo: `${r.ativos} peças no portal · ${r.novos} novas · ${r.mudados} mudaram · ${r.desativados} saíram · ${r.retidos} retidas` };
  },

  'ppv-precos-sync': async () => {
    if (desligada('PPV_PRECOS_SYNC')) return { pular: 'desligado (PPV_PRECOS_SYNC=off)' };
    const { sincronizarPrecosAlterados } = await import('@/lib/ppv/precos-sync');
    const res = await sincronizarPrecosAlterados();
    const erros = res.filter((c) => c.erro).map((c) => `${c.conta}: ${c.erro}`);
    if (erros.length === res.length && erros.length > 0) throw new Error(erros.join(' | '));
    return { resumo: res.map((c) => `${c.conta} ${c.erro ? 'erro: ' + c.erro : `${c.alterados} preços · ${c.cadastro ?? 0} no cadastro`}`).join(' · ') };
  },

  // Saldo e custo (CMC) da tabela `produtos` — só as peças com saldo, grava só o que mudou
  // (~6 s por conta; antes 13 min a cada 3 h pelo GitHub). Ver lib/estoque/saldos-diff.ts.
  'estoque-saldos-rapido': async () => {
    if (desligada('ESTOQUE_SALDOS_RAPIDO')) return { pular: 'desligado (ESTOQUE_SALDOS_RAPIDO=off)' };
    const { sincronizarSaldosRapido } = await import('@/lib/estoque/produtos-sync');
    const { getContasOmie } = await import('@/lib/estoque/conta');
    const { capturarSnapshotMensal, capturarSnapshotTipoMensal } = await import('@/lib/estoque/cruzamento-familia');
    const partes: string[] = [];
    const erros: string[] = [];
    const progresso: Record<string, string> = {};
    for (const { id } of getContasOmie()) {
      try {
        const r = await sincronizarSaldosRapido(id);
        // o retrato do mês (por família e por Tipo) só lê o banco: refaz quando algo mudou
        if (r.atualizados > 0) {
          await capturarSnapshotMensal(id).catch(() => null);
          await capturarSnapshotTipoMensal(id).catch(() => null);
        }
        progresso[id] = `${r.lidos} com saldo · ${r.atualizados} gravadas`;
        partes.push(`${id} ${r.atualizados} mudaram${r.zerados ? ` (${r.zerados} zeradas)` : ''}${r.semLinha ? ` · ${r.semLinha} sem cadastro` : ''}`);
      } catch (e) {
        erros.push(`${id}: ${(e as Error).message}`);
      }
    }
    if (erros.length && !partes.length) throw new Error(erros.join(' | '));
    return { resumo: [...partes, ...erros.map((x) => 'erro ' + x)].join(' · '), progresso };
  },

  // Sync COMPLETO da tabela `produtos` (famílias + todos os produtos + estoque) e o retrato
  // do mês. Veio do GitHub (estoque-sync-produtos.yml: 03:00 no papel, 06h20–07h50 de fato).
  // À noite vira só conferência: no dia o incremental (ppv-precos-sync) e o saldo rápido cuidam.
  'estoque-sync-produtos': async () => {
    if (desligada('ESTOQUE_SYNC_PRODUTOS')) return { pular: 'desligado (ESTOQUE_SYNC_PRODUTOS=off)' };
    const { cronSyncProdutos } = await import('@/lib/estoque/cron');
    const r = await cronSyncProdutos() as Record<string, { ok?: boolean; totalProdutos?: number; errosEstoque?: number; mensagem?: string; erro?: string }>;
    const contas = Object.entries(r);
    const resumo = contas.map(([k, v]) => (v.ok === false ? `${k} erro: ${v.mensagem || v.erro}` : `${k} ${v.totalProdutos} produtos${v.errosEstoque ? ` (${v.errosEstoque} sem estoque)` : ''}`)).join(' · ');
    // Uma conta que falhou já marca a rodada como erro: com "ok" a reserva do GitHub
    // (rota sync-produtos) pulava a manhã seguinte — visto 28/10, chave da NOVA recusada.
    if (contas.some(([, v]) => v.ok === false)) throw new Error(resumo);
    return { resumo };
  },

  // Razão de estoque POR PERÍODO (ListarMovimentoEstoque, todos os produtos; sempre mês a mês
  // porque a Omie corta janelas longas sem avisar). Ver lib/estoque/movimentos-sync.ts.
  // Contas em paralelo (chaves diferentes = limites diferentes na Omie).
  'estoque-movimentos-recentes': async (p) => {
    if (desligada('ESTOQUE_MOVIMENTOS')) return { pular: 'desligado (ESTOQUE_MOVIMENTOS=off)' };
    const { sincronizarRecentes, resumoJanela } = await import('@/lib/estoque/movimentos-sync');
    const { getContasOmie } = await import('@/lib/estoque/conta');
    const dias = Math.min(31, Math.max(1, Number(p.dias) || 3));
    const rs = await Promise.all(getContasOmie().map(({ id }) => sincronizarRecentes(id, dias)
      .catch((e) => ({ conta: id, meses: 0, recebidos: 0, inseridos: 0, atualizados: 0, apagados: 0, recusados: [], erro: (e as Error).message }))));
    if (rs.every((r) => r.erro)) throw new Error(rs.map(resumoJanela).join(' | '));
    return { resumo: rs.map(resumoJanela).join(' · ') };
  },

  'estoque-movimentos-noite': async (p) => {
    if (desligada('ESTOQUE_MOVIMENTOS')) return { pular: 'desligado (ESTOQUE_MOVIMENTOS=off)' };
    const { sincronizarNoite, resumoJanela } = await import('@/lib/estoque/movimentos-sync');
    const { getContasOmie } = await import('@/lib/estoque/conta');
    const dias = Math.min(400, Math.max(30, Number(p.dias) || 120));
    const maxMs = Math.min(40, Math.max(2, Number(p.max_min) || 15)) * 60_000;
    const rs = await Promise.all(getContasOmie().map(({ id }) => sincronizarNoite(id, dias, maxMs)
      .catch((e) => ({ conta: id, meses: 0, recebidos: 0, inseridos: 0, atualizados: 0, apagados: 0, recusados: [], erro: (e as Error).message }))));
    if (rs.every((r) => r.erro)) throw new Error(rs.map(resumoJanela).join(' | '));
    return { resumo: rs.map(resumoJanela).join(' · ') };
  },

  // Histórico inteiro, mês a mês desde `desde` (2022-11-01), retomável; parametros: { desde, max_min (50) }.
  'estoque-movimentos-completo': async (p) => {
    if (desligada('ESTOQUE_MOVIMENTOS')) return { pular: 'desligado (ESTOQUE_MOVIMENTOS=off)' };
    const { sincronizarCompleto, resumoJanela } = await import('@/lib/estoque/movimentos-sync');
    const { getContasOmie } = await import('@/lib/estoque/conta');
    const desde = /^\d{4}-\d{2}-\d{2}$/.test(String(p.desde || '')) ? String(p.desde) : '2022-11-01';
    const maxMs = Math.min(170, Math.max(5, Number(p.max_min) || 50)) * 60_000;
    const progresso: Record<string, string> = {};
    const rs = await Promise.all(getContasOmie().map(async ({ id }) => {
      try {
        const r = await sincronizarCompleto(id, desde, maxMs);
        const txt = `${resumoJanela(r)}${r.terminou ? ' · terminou' : r.proximoMes ? ` · continua em ${r.proximoMes.slice(0, 7)}` : ''}`;
        progresso[id] = txt;
        return { txt, erro: r.erro };
      } catch (e) { return { txt: `${id} erro: ${(e as Error).message}`, erro: (e as Error).message }; }
    }));
    if (rs.every((r) => r.erro)) throw new Error(rs.map((r) => r.txt).join(' | '));
    return { resumo: rs.map((r) => r.txt).join(' · '), progresso };
  },

  // Livro-razão de estoque (estoque_movimentos): janela recente das peças que se moveram
  // no mês, as duas contas (~11 min). Veio do GitHub (estoque-sync-movimentos.yml: 02:20
  // no papel, 07h–08h de fato, e morria no deploy do site). Retomada por conta.
  // parametros: { dias (60), max_min (13) }.
  'estoque-sync-movimentos': async () => ({ pular: 'aposentada em 04/12/2026: substituída por estoque-movimentos-recentes/-noite/-completo (por período)' }),

  // Custo (CMC) das vendas_itens que ainda não têm, em lotes até esgotar (~45 min).
  // Veio do GitHub (estoque-backfill-cmc.yml: 02:45 no papel, 07h–08h de fato, e morria
  // no deploy do site). Retomada por conta; o que já foi enriquecido não volta pra fila.
  'estoque-backfill-cmc': async (_p, ctx) => {
    if (desligada('ESTOQUE_BACKFILL_CMC')) return { pular: 'desligado (ESTOQUE_BACKFILL_CMC=off)' };
    const { cronBackfillCmc } = await import('@/lib/estoque/cron');
    const { getContasOmie } = await import('@/lib/estoque/conta');
    const { lerRetomada, marcarFeito, limparRetomada } = await import('./retomada');
    const feitas = await lerRetomada(ctx.chave);
    const faltam = getContasOmie().map((c) => c.id).filter((c) => !feitas.includes(c));
    if (!faltam.length) { await limparRetomada(ctx.chave); return { pular: `já feito hoje (${feitas.join(', ')})` }; }
    const r = await cronBackfillCmc({ contas: faltam, aoConcluirConta: (c) => marcarFeito(ctx.chave, c) });
    const bloqueio = Object.values(r).find((v) => v.paradoPor?.startsWith('bloqueio'));
    if (!bloqueio) await limparRetomada(ctx.chave);
    const progresso: Record<string, string> = Object.fromEntries(Object.entries(r).map(([k, v]) => [k,
      `${v.tentados}/${v.pares} tentados · ${v.enriquecidos} com custo · ${v.semCusto} sem custo (tenta de novo) · ${v.desistidos} desistidos · ${v.foraCadastro} fora do cadastro`
      + ` · ${v.adiados} esperando · ${v.erros} erros · ${v.chamadasOmie} chamadas${v.pausas ? ` · ${v.pausas} pausas do freio` : ''}`
      + (v.restantes ? ` · ${v.restantes} ficaram pra amanhã` : '')]));
    for (const c of feitas) progresso[c] = 'já feito antes (retomada)';
    const resumo = Object.entries(r).map(([k, v]) => `${k} ${v.enriquecidos} com custo de ${v.tentados} tentados (${v.chamadasOmie} chamadas)`).join(' · ')
      + (feitas.length ? ` · retomada: ${feitas.join(', ')} já feitas` : '')
      + (Object.values(r).some((v) => v.semTabelaTentativas) ? ' · sem controle de tentativas: aplicar sql/vendas-cmc-tentativas.sql' : '');
    if (bloqueio) throw new Error(`${resumo} — parou: ${bloqueio.paradoPor}`);
    return { resumo, progresso };
  },

  // Recebimentos de NF-e (ListarRecebimentos -> recebimentos_nfe), TODAS as páginas das
  // duas contas (~20 min) + demanda de alocação. Veio do GitHub (estoque-sync-recebimentos.yml:
  // "a cada 15 min" no papel, 3–4x/dia de fato, no web, morrendo no deploy). Decisão de
  // 13/10: o RECENTE (45 dias) roda de 10 em 10 min (pecas-alocacao-rapido); o completo
  // fica para a noite. Retomada por conta.
  'estoque-sync-recebimentos': async (_p, ctx) => {
    if (desligada('ESTOQUE_SYNC_RECEBIMENTOS')) return { pular: 'desligado (ESTOQUE_SYNC_RECEBIMENTOS=off)' };
    const { sincronizarRecebimentos } = await import('@/lib/estoque/recebimentos');
    const { getContasOmie } = await import('@/lib/estoque/conta');
    const { sincronizarAlocacao } = await import('@/lib/pecas/alocacao-server');
    const { lerRetomada, marcarFeito, limparRetomada } = await import('./retomada');
    const feitas = await lerRetomada(ctx.chave);
    const faltam = getContasOmie().map((c) => c.id).filter((c) => !feitas.includes(c));
    if (!faltam.length) { await limparRetomada(ctx.chave); return { pular: `já feito hoje (${feitas.join(', ')})` }; }
    const partes: string[] = [];
    const erros: string[] = [];
    const progresso: Record<string, string> = {};
    for (const c of faltam) {
      const r = await sincronizarRecebimentos(c);
      if (r.erro) { erros.push(`${c}: ${r.erro}`); progresso[c] = `erro: ${r.erro}`; continue; }
      progresso[c] = `${r.paginas ?? 0} páginas · ${r.upserts ?? 0} notas`;
      partes.push(`${c} ${r.paginas ?? 0} pág., ${r.upserts ?? 0} notas`);
      await marcarFeito(ctx.chave, c);
    }
    for (const c of feitas) progresso[c] = 'já feito antes (retomada)';
    // Depois do espelho: abre demanda de alocação para peça recebida sem locação. Erro
    // aqui não derruba o sync (mesma regra da rota do cron).
    try {
      const a = await sincronizarAlocacao();
      if (!a.pulado && (a.abertas || a.fechadas)) partes.push(`alocação: ${a.abertas} abertas, ${a.fechadas} fechadas`);
    } catch (e) { erros.push(`alocação: ${(e as Error).message}`); }
    if (erros.length && !partes.length) throw new Error(erros.join(' | '));
    if (!erros.length) await limparRetomada(ctx.chave);
    return { resumo: [...partes, ...erros.map((x) => 'erro ' + x)].join(' · '), progresso };
  },

  // Sync COMPLETO da Pasta Clientes (clientes, projetos/máquinas com o último cliente,
  // OS e PV do ano, NFs) nas duas contas (~16 min). Veio do GitHub (clientes-sync-omie.yml:
  // 05:30 no papel, ~13h de fato, no web). Mesmo código do botão "Sincronizar" da Pasta.
  'clientes-sync-omie': async () => {
    if (desligada('CLIENTES_SYNC_OMIE')) return { pular: 'desligado (CLIENTES_SYNC_OMIE=off)' };
    const { executarSyncCompleto } = await import('@/lib/clientes/sync-completo');
    const r = await executarSyncCompleto(null);
    const partes = Object.entries(r.resultado).map(([k, v]) => `${k}: ${v.clientes} clientes · ${v.os} OS · ${v.pv} PV · ${v.nfse} NFS-e`);
    return { resumo: `${r.periodo} · ${partes.join(' · ')}` };
  },

  // ---------------------------------------------------------------------------
  // Syncs da Omie que ainda rodavam no WEB pelo GitHub (Etapa 3, 05/11/2026). Cada um
  // chama a MESMA função da rota de cron; a rota do GitHub virou reserva (pula se o
  // agendador rodou bem há pouco). Resumo = resposta da função, encurtada.
  // ---------------------------------------------------------------------------

  // NFS-e de saída (portal_nt_notas_saida) — ~1 min, a cada 3 h o dia todo.
  'ajustes-sync-notas': async () => {
    if (desligada('AJUSTES_SYNC_NOTAS')) return { pular: 'desligado (AJUSTES_SYNC_NOTAS=off)' };
    const { cronSyncNotasSaida } = await import('@/lib/ajustes/cron');
    return { resumo: resumoJson(await cronSyncNotasSaida()) };
  },

  // Vendas incrementais (vendas_itens) — ~20 s, de 30 em 30 min no horário comercial.
  'estoque-sync-incremental': async () => {
    if (desligada('ESTOQUE_SYNC_INCREMENTAL')) return { pular: 'desligado (ESTOQUE_SYNC_INCREMENTAL=off)' };
    const { cronSyncIncremental } = await import('@/lib/estoque/cron');
    return { resumo: resumoJson(await cronSyncIncremental()) };
  },

  // Notas de entrada (notas_entrada + itens) dos últimos N meses — ~5 min. parametros { meses (3) }.
  'estoque-sync-compras': async (p) => {
    if (desligada('ESTOQUE_SYNC_COMPRAS')) return { pular: 'desligado (ESTOQUE_SYNC_COMPRAS=off)' };
    const { cronSyncCompras } = await import('@/lib/estoque/cron');
    const meses = Math.min(12, Math.max(1, Number(p.meses) || 3));
    return { resumo: resumoJson(await cronSyncCompras(meses)) };
  },

  // Remessas, movimentação por produto e outras entradas (tela Remessas) — > 5 min, 2x/dia.
  'estoque-sync-remessas': async () => {
    if (desligada('ESTOQUE_SYNC_REMESSAS')) return { pular: 'desligado (ESTOQUE_SYNC_REMESSAS=off)' };
    const { cronSyncRemessas } = await import('@/lib/estoque/cron');
    return { resumo: resumoJson(await cronSyncRemessas()) };
  },

  // Vigia de atividade suspeita (11/2026): permissão alterada, exportação em volume e ação sensível
  // em lote → sino do Henri. Só avisa. VIGIA_ATIVIDADE=off desliga.
  'vigia-atividade': async () => {
    if (desligada('VIGIA_ATIVIDADE')) return { pular: 'desligado (VIGIA_ATIVIDADE=off)' };
    const { rodarVigiaAtividade } = await import('@/lib/vigia-atividade/server');
    const r = await rodarVigiaAtividade();
    return r.pular ? { pular: r.pular } : { resumo: r.resumo };
  },

  // Remessas: aviso no sino das demonstrações que vencem em 5 dias / venceram (uma vez cada nível).
  // Links de arquivo com o endereço antigo do Supabase → midia.novatratores.com
  // (sql/midia-links-dominio.sql). Rede de segurança para o que outros sistemas e
  // cópias (relatório de despesas) gravam com o endereço antigo. O resumo leva o que
  // ESTE serviço enxerga, para descobrir por que o worker gravou recibos antigos.
  'midia-links-trocar': async () => {
    if (desligada('MIDIA_LINKS_TROCAR')) return { pular: 'desligado (MIDIA_LINKS_TROCAR=off)' };
    const { supabaseAdmin } = await import('@/lib/server/supabase-admin');
    const { urlMidia, hostMidia } = await import('@/lib/midia');
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
    const teste = urlMidia(`${base.replace(/\/+$/, '')}/storage/v1/object/public/x.pdf`);
    const diag = `env=${JSON.stringify(base)} midia=${hostMidia() ?? 'off'} troca_local=${teste.includes('midia.') ? 'ok' : 'NAO'}`;
    const { data, error } = await supabaseAdmin.rpc('midia_links_trocar');
    if (error) throw new Error(`${error.message} · ${diag}`);
    const linhas = (data || []) as { tabela: string; coluna: string; linhas: number; erro: string | null }[];
    const ok = linhas.filter((l) => !l.erro);
    const total = ok.reduce((s, l) => s + Number(l.linhas || 0), 0);
    const onde = ok.sort((a, b) => b.linhas - a.linhas).slice(0, 6).map((l) => `${l.tabela}.${l.coluna} ${l.linhas}`).join(', ');
    const erros = linhas.filter((l) => l.erro).map((l) => `${l.tabela}.${l.coluna}: ${String(l.erro).slice(0, 80)}`).join('; ');
    return { resumo: `${total} links trocados${onde ? ` (${onde})` : ''}${erros ? ` · erros: ${erros}` : ''} · ${diag}` };
  },

  // Anúncios das máquinas (Marketing): máquina vendida → sino do dono do anúncio; parado 1 dia → pessoas da configuração.
  'marketing-anuncios-vendidas': async () => {
    if (desligada('MKT_ANUNCIOS')) return { pular: 'desligado (MKT_ANUNCIOS=off)' };
    const { roboVendidas } = await import('@/lib/marketing/anuncios/acoes-server');
    return { resumo: await roboVendidas() };
  },

  // Anúncios das máquinas, Fase 2 (11/12/2026): confere os links da OLX/ML e manda o resumo da manhã.
  'marketing-anuncios-links': async () => {
    if (desligada('MKT_ANUNCIOS')) return { pular: 'desligado (MKT_ANUNCIOS=off)' };
    const { roboLinks } = await import('@/lib/marketing/anuncios/acoes-server');
    return { resumo: await roboLinks() };
  },

  'marketing-anuncios-resumo': async () => {
    if (desligada('MKT_ANUNCIOS')) return { pular: 'desligado (MKT_ANUNCIOS=off)' };
    const { roboResumo } = await import('@/lib/marketing/anuncios/acoes-server');
    return { resumo: await roboResumo() };
  },

  'remessas-avisos-prazo': async () => {
    if (desligada('REMESSAS_AVISOS')) return { pular: 'desligado (REMESSAS_AVISOS=off)' };
    const { avisarPrazos } = await import('@/lib/remessas/server');
    return { resumo: await avisarPrazos() };
  },

  // Emitente + categoria das notas_entrada em toda a história. parametros { ano (2022), mes (11) }.
  'estoque-enriquecer-notas': async (p) => {
    if (desligada('ESTOQUE_ENRIQUECER_NOTAS')) return { pular: 'desligado (ESTOQUE_ENRIQUECER_NOTAS=off)' };
    const { cronEnriquecerNotas } = await import('@/lib/estoque/cron');
    const ano = Number(p.ano) || 2022;
    const mes = Number(p.mes) || 11;
    return { resumo: resumoJson(await cronEnriquecerNotas({ ano, mes })) };
  },

  // os_servicos_itens (popup do card Serviços): meses que ainda não têm itens, as duas contas.
  'estoque-backfill-os-servicos': async () => {
    if (desligada('ESTOQUE_BACKFILL_OS_SERVICOS')) return { pular: 'desligado (ESTOQUE_BACKFILL_OS_SERVICOS=off)' };
    const { backfillOsServicos, getBackfillOsServicosStatus } = await import('@/lib/estoque/os-backfill');
    const { getContasOmie } = await import('@/lib/estoque/conta');
    const contas = getContasOmie().map((c) => c.id);
    await backfillOsServicos(contas, false);
    return { resumo: resumoJson(getBackfillOsServicosStatus()) };
  },

  // Robô: produto recém-recebido sem família vira "Peças" + sugestão de Tipo + tarefa.
  // Conserto da TELA da Omie (11/11/2026): características alteradas pela API não
  // aparecem na tela; locações incluídas pelo portal sem "Onde será exibida". Regrava
  // com o valor que a API já tem (excluir + incluir). Retoma sozinha no dia seguinte e
  // SE DESLIGA quando uma rodada termina sem pendência. parametros { tipo: true } inclui "Tipo:".
  'caract-tela-omie': async (p, ctx) => {
    if (desligada('CARACT_TELA_OMIE')) return { pular: 'desligado (CARACT_TELA_OMIE=off)' };
    const { consertarTelaOmie } = await import('@/lib/ajustes/caract-tela-omie');
    const r = await consertarTelaOmie({ contas: ['NOVA', 'CASTRO'], incluirTipo: p.tipo === true, gravar: true, limiteMin: Number(p.limite_min) || 100 });
    const progresso: Record<string, string> = Object.fromEntries(Object.entries(r).map(([c, x]) =>
      [c, `${x.lidos} lidos · ${x.achados} achados · ${x.consertados} consertados · ${x.falhas} falhas${x.restantes ? ` · ${x.restantes} produtos para a próxima rodada` : ''}${x.bloqueio ? ` · BLOQUEIO: ${x.bloqueio}` : ''}`]));
    const terminou = Object.values(r).every((x) => !x.restantes && !x.bloqueio && !x.falhas && !x.falhasLeitura);
    if (terminou) {
      const { supabaseAdmin } = await import('@/lib/server/supabase-admin');
      await supabaseAdmin.from('agendamentos').update({ ativo: false }).eq('chave', ctx.chave);
    }
    const tot = Object.values(r).reduce((a, x) => ({ ach: a.ach + x.achados, ok: a.ok + x.consertados, f: a.f + x.falhas }), { ach: 0, ok: 0, f: 0 });
    return { resumo: `${tot.ok} de ${tot.ach} consertadas · ${tot.f} falhas${terminou ? ' · tudo em dia: tarefa desligada' : ' · continua na próxima rodada'}`, progresso };
  },

  'ajustes-classificar-recebidos': async () => {
    if (desligada('AJUSTES_CLASSIFICAR_RECEBIDOS')) return { pular: 'desligado (AJUSTES_CLASSIFICAR_RECEBIDOS=off)' };
    const { classificarRecebidosTodasContas } = await import('@/lib/ajustes/robo-recebidos');
    return { resumo: resumoJson(await classificarRecebidosTodasContas({ dry: false })) };
  },

  // DRE: títulos a pagar/receber + baixas + movimentos de conta corrente, as duas contas em
  // paralelo (chaves diferentes). Mesma regra da rota /api/dre-financeiro/cron/sync: no
  // horário comercial (07–19 BRT) é LEVE (alterados em 2 dias + baixas de 15 dias);
  // fora dele, COMPLETO (mês-3 a mês+6, baixas de 24 meses, reconciliação dos excluídos).
  // parametros { modo: 'auto' | 'leve' | 'completo' }.
  'dre-financeiro-sync': async (p) => {
    if (desligada('DRE_FINANCEIRO_SYNC')) return { pular: 'desligado (DRE_FINANCEIRO_SYNC=off)' };
    const api = await import('@/lib/dre-financeiro/omie-api');
    const { inicioMes, fimMes } = await import('@/lib/dre-financeiro/dates');
    const now = new Date();
    const mesRef = now.getMonth() + 1;
    const anoRef = now.getFullYear();
    const horaBR = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', hour: '2-digit', hourCycle: 'h23' }).format(now));
    const modo = String(p.modo || 'auto');
    const leve = modo === 'completo' ? false : modo === 'leve' ? true : (horaBR >= 7 && horaBR < 19);
    const diasAtras = (d: number) => { const x = new Date(now); x.setDate(x.getDate() - d); return x; };
    const de = api.fmtBR(inicioMes(anoRef, mesRef - 3));
    const ate = api.fmtBR(fimMes(anoRef, mesRef + 6));
    const alteradoDe = api.fmtBR(diasAtras(2));
    const deMov = leve ? api.fmtBR(diasAtras(15)) : api.fmtBR(inicioMes(anoRef, mesRef - 2));
    const ateMov = api.fmtBR(fimMes(anoRef, mesRef));
    const contas = (api.getContasOmie() as Array<{ id: string }>).map((c) => c.id);
    const partes: string[] = [];
    const progresso: Record<string, string> = {};
    await Promise.all(contas.map(async (c) => {
      if (api.getSyncState(c)?.rodando) { progresso[c] = 'pulada (já rodando)'; partes.push(`${c} pulada`); return; }
      try {
        // As funções do DRE não lançam: devolvem { ok:false, mensagem } por fase (e gravam
        // o erro no cp_sync_log). Antes o resumo dizia "nova ok" com a chave da Omie recusada.
        type Fase = { ok?: boolean; mensagem?: string } | undefined;
        const t = (leve ? await api.sincronizarTudoLeve(c, alteradoDe) : await api.sincronizarTudo(c, de, ate)) as Record<string, Fase> & { ok?: boolean };
        const mov = (await api.sincronizarMovimentosCC(c, deMov, ateMov, { leve })) as Fase;
        const falhas = ([['pagar', t?.pagar], ['receber', t?.receber], ['baixas', t?.baixas], ['reconciliação', t?.reconciliacao], ['movimentos', mov]] as Array<[string, Fase]>)
          .filter(([, f]) => f && f.ok === false)
          .map(([nome, f]) => `${nome}: ${String(f?.mensagem || 'falhou').slice(0, 160)}`);
        if (falhas.length) throw new Error(falhas.join(' | '));
        progresso[c] = 'ok'; partes.push(`${c} ok`);
      } catch (e) {
        progresso[c] = `erro: ${(e as Error).message}`; partes.push(`${c} erro: ${(e as Error).message}`);
      }
    }));
    const resumo = `${leve ? `LEVE (alterados desde ${alteradoDe})` : `COMPLETO (${de}..${ate})`} · movimentos ${deMov}..${ateMov} · ${partes.join(' · ')}`;
    if (partes.length && partes.every((x) => x.includes('erro'))) throw new Error(resumo);
    return { resumo, progresso };
  },

  // Robôs do Monitor do DRE (/dre-financeiro/monitor): 4 módulos × 2 contas, só leem o
  // banco (sem Omie). Antes quem rodava às 07/13/19 h era o app antigo financeiro-omie no
  // Railway. Statement timeout é passageiro (banco cheio no mesmo minuto de outros robôs):
  // o que falhou tenta de novo uma vez, 2 min depois.
  'dre-monitor': async () => {
    if (desligada('DRE_MONITOR')) return { pular: 'desligado (DRE_MONITOR=off)' };
    const { runMonitor, MODULOS } = await import('@/lib/dre-financeiro/monitors');
    const { getContasOmie } = await import('@/lib/dre-financeiro/omie-api');
    const pares: Array<[string, string]> = [];
    for (const c of getContasOmie() as Array<{ id: string }>) for (const m of MODULOS as string[]) pares.push([m, c.id]);
    const rodar = async ([m, c]: [string, string]) => (await runMonitor(m, c)) as { ok: boolean; novas?: number; resolvidas?: number; abertas?: number; mensagem?: string };
    const res = new Map<string, Awaited<ReturnType<typeof rodar>>>();
    for (const p of pares) res.set(p.join(':'), await rodar(p));
    const falhas = pares.filter((p) => !res.get(p.join(':'))?.ok);
    if (falhas.length) {
      await new Promise((r) => setTimeout(r, 120_000));
      for (const p of falhas) res.set(p.join(':'), await rodar(p));
    }
    const progresso: Record<string, string> = {};
    let novas = 0, resolvidas = 0, erros = 0;
    for (const p of pares) {
      const r = res.get(p.join(':'))!;
      if (r.ok) { novas += r.novas || 0; resolvidas += r.resolvidas || 0; progresso[p.join(' ')] = `${r.abertas || 0} abertas`; }
      else { erros++; progresso[p.join(' ')] = `erro: ${r.mensagem || '?'}`; }
    }
    const resumo = `${pares.length - erros}/${pares.length} ok · ${novas} novas · ${resolvidas} resolvidas` +
      (falhas.length ? ` · ${falhas.length} repetidas` : '') + (erros ? ` · ${erros} com erro` : '');
    if (erros === pares.length) throw new Error(resumo);
    return { resumo, progresso };
  },

  // Retrato diário do Patrimônio (cp_patrimonio_snapshot). Só lê o banco.
  'dre-patrimonio-snapshot': async () => {
    if (desligada('DRE_PATRIMONIO_SNAPSHOT')) return { pular: 'desligado (DRE_PATRIMONIO_SNAPSHOT=off)' };
    const { gravarSnapshotPatrimonio } = await import('@/lib/dre-financeiro/patrimonio-snapshot');
    const r = await gravarSnapshotPatrimonio();
    return { resumo: `${r.data}: ` + r.resultados.map((x) => `${x.conta} ${Math.round(x.patrimonio).toLocaleString('pt-BR')}`).join(' · ') };
  },

  // Varredura de estoque negativo (ajustes_jobs), uma conta por vez; espera cada
  // varredura terminar (o job grava heartbeat; a tela /ajustes/negativos lê o mesmo job).
  'ajustes-scan-negativos': async (_p, ctx) => {
    if (desligada('AJUSTES_SCAN_NEGATIVOS')) return { pular: 'desligado (AJUSTES_SCAN_NEGATIVOS=off)' };
    const { iniciarScanNegativos, lerStatusNegativos } = await import('@/lib/ajustes/negativos');
    const { getContasOmie } = await import('@/lib/ajustes/omie');
    const partes: string[] = [];
    const progresso: Record<string, string> = {};
    for (const c of getContasOmie().map((x) => x.id)) {
      const ini = await iniciarScanNegativos(c, ctx.chave);
      if (ini?.jaRodando) { progresso[c] = 'já estava rodando'; partes.push(`${c} já rodando`); continue; }
      const limite = Date.now() + 50 * 60_000;
      let st: Record<string, unknown> = {};
      while (Date.now() < limite) {
        await new Promise((r) => setTimeout(r, 20_000));
        st = (await lerStatusNegativos(c, true)) || {};
        if (!st.rodando) break;
        progresso[c] = `varrendo: ${String(st.etapa || '')}`;
      }
      if (st.rodando) { progresso[c] = 'ainda rodando depois de 50 min'; partes.push(`${c} ainda rodando`); continue; }
      const neg = Array.isArray(st.negativos) ? st.negativos.length : (st.total ?? st.qtd ?? '');
      progresso[c] = st.erro ? `erro: ${st.erro}` : `concluído${neg !== '' ? ` · ${neg} negativos` : ''}`;
      partes.push(st.erro ? `${c} erro: ${st.erro}` : `${c} ${neg !== '' ? `${neg} negativos` : 'ok'}`);
    }
    if (partes.length && partes.every((x) => x.includes('erro'))) throw new Error(partes.join(' | '));
    return { resumo: partes.join(' · '), progresso };
  },

  'notas-cache-docs': async () => {
    if (desligada('NOTAS_CACHE')) return { pular: 'desligado (NOTAS_CACHE=off)' };
    const { indexarNotas, guardarLote, diasAtras, VINCULAR_JANELA_DIAS } = await import('@/lib/notas/cache-docs');
    // vínculos pedido/OS/máquina só das notas dos últimos 120 dias (a passagem completa fica pros crons de sync)
    const idx = await indexarNotas({ vincularDesde: diasAtras(VINCULAR_JANELA_DIAS) });
    const lote = await guardarLote({ limite: 120 });
    const resumo = `indexadas e:${idx.entrada} s:${idx.saida}${idx.erro ? ` (erro ao indexar: ${idx.erro})` : ''}${idx.vinculos ? ` · vínculos nfe:${idx.vinculos.nfe} nfse:${idx.vinculos.nfse}` : idx.vinculosErro ? ' (vínculos: aplicar sql/notas-fiscais-vinculos.sql)' : ''} · lote ${lote.processadas}: ${lote.completas} completas, ${lote.parciais} parciais, ${lote.pendentes} pendentes, ${lote.falhas} falhas`;
    if (lote.paradoPor) return { resumo: `${resumo} — parou: ${lote.paradoPor} ${lote.erro || ''}`.trim() };
    return { resumo };
  },

  // Chama a função da rota DENTRO do processo (não por HTTP): a rodada pode passar de
  // 5 min, e o fetch do Node desiste em 300 s ("fetch failed") enquanto a rota segue
  // rodando — a próxima começava por cima. Assim o agendador sabe quando terminou e a
  // prioridade na fila da Omie vem junto.
  'clientes-sync-recente': async () => {
    const { GET } = await import('@/app/api/clientes/sync-recente/route');
    // A rota exige login OU a senha de sistema (protegerRotaOuInterna).
    const r = await GET(new Request(`${baseInterna()}/api/clientes/sync-recente`, {
      headers: { 'x-cron-secret': process.env.CRON_SECRET || '' },
    }));
    const d = (await r.json().catch(() => ({}))) as {
      error?: string;
      resultado?: Record<string, { os_novas: number; pv_novos: number; nfs: number }>;
      cards_financeiro_disparados?: number;
      tempos_ms?: Record<string, number>;
    };
    if (!r.ok) throw new Error(d.error || `sync-recente respondeu HTTP ${r.status}`);
    const partes = Object.entries(d.resultado || {}).map(([emp, x]) => `${emp.replace(/_/g, ' ')}: ${x.os_novas} OS, ${x.pv_novos} PV, ${x.nfs} NF`);
    if (d.cards_financeiro_disparados) partes.push(`${d.cards_financeiro_disparados} card(s) no financeiro`);
    // Tempo de cada parte da rodada (aparece no Histórico ao abrir a linha).
    const progresso = Object.fromEntries(Object.entries(d.tempos_ms || {}).map(([k, ms]) => [k, `${(ms / 1000).toFixed(1)} s`]));
    return { resumo: partes.join(' · ') || 'ok', progresso };
  },

  'tratorilson-relatorios': async () => {
    const { processarLoteRelatorios } = await import('@/lib/pos/atualizar-relatorio');
    const r = await processarLoteRelatorios('Tratorilson (auto)');
    if (!r.ok && !r.erros) return { resumo: 'nenhuma OS em Relatório Concluído' };
    const falhas = r.resultados.filter((x) => !x.ok).map((x) => `${x.os}: ${x.erro || 'erro'}`);
    return { resumo: `${r.ok} OS (${r.paraEnviarOmie} p/ Omie, ${r.paraPreenchido} Preenchido Garantia, ${r.erros} erro)${falhas.length ? ` — ${falhas.join(' · ')}` : ''}` };
  },

  'pos-faturamento-reconciliar': async () => {
    if (desligada('POS_FATURAR_RECONCILIAR')) return { pular: 'desligado (POS_FATURAR_RECONCILIAR=off)' };
    const { rodarReconciliacaoFaturamento } = await import('@/lib/pos/faturamento');
    const r = await rodarReconciliacaoFaturamento();
    // vigia dos pedidos de peças marcados como faturados sem NF-e (ele mesmo roda no máximo a cada 30 min)
    const { vigiarPedidosFaturados } = await import('@/lib/ppv/vigia-faturados');
    const v = await vigiarPedidosFaturados().catch((e) => `vigia PPV falhou: ${e instanceof Error ? e.message : e}`);
    return { resumo: [r, v].filter(Boolean).join(' · ') || 'nada pendente' };
  },

  // Requisição sem valor cobrado do cliente vira lembrete no POS + sino do Pós-Vendas (José, 26/10/2026)
  'pos-requisicoes-cobranca': async () => {
    if (desligada('POS_COBRANCA_REQ')) return { pular: 'desligado (POS_COBRANCA_REQ=off)' };
    const { vigiarCobrancas } = await import('@/lib/pos/cobranca-requisicoes');
    return vigiarCobrancas();
  },

  // Requisição parada: vai sozinha ao financeiro com comprovante; lembretes 3/7/15 dias (Henri, 10/11/2026)
  // App de vendas (26/11/2026): aviso no celular do vendedor com o app fechado.
  // parametros.momento = 'manha' (retornos do dia) | 'tarde' (visitas de hoje sem próximo contato).
  'vendas-push-avisos': async (parametros) => {
    if (desligada('VENDAS_PUSH')) return { pular: 'desligado (VENDAS_PUSH=off)' };
    const momento = parametros?.momento === 'tarde' ? 'tarde' : 'manha';
    const { rodarAvisosVendas } = await import('@/lib/vendas-app/push-server');
    if (momento !== 'manha') return rodarAvisosVendas(momento);
    // manhã: também a véspera/dia do próximo contato das PROPOSTAS (01/12/2026) — vai ao sino do app mesmo sem push
    const { lembretesPropostas } = await import('@/lib/vendas-app/avisos-propostas-server');
    const props = await lembretesPropostas().catch((e) => ({ resumo: `propostas: ${e instanceof Error ? e.message : e}` }));
    const visitas = await rodarAvisosVendas(momento);
    return { resumo: [('resumo' in visitas ? visitas.resumo : `visitas: ${visitas.pular}`), props.resumo].filter(Boolean).join(' · ') };
  },

  // Qualidade das visitas (José, 10/12/2026): e-mail de segunda ao supervisor e sino dos negócios parados.
  'vendas-qualidade-semanal': async () => {
    if (desligada('VENDAS_QUALIDADE')) return { pular: 'desligado (VENDAS_QUALIDADE=off)' };
    const { enviarQualidadeSemanal } = await import('@/lib/vendas-app/qualidade-semanal-server');
    const r = await enviarQualidadeSemanal({ origem: 'cron' });
    return r.pulado ? { pular: String(r.pulado) } : { resumo: String(r.resumo) };
  },
  'vendas-funil-supervisor': async () => {
    if (desligada('VENDAS_QUALIDADE')) return { pular: 'desligado (VENDAS_QUALIDADE=off)' };
    const { avisarFunilSupervisor } = await import('@/lib/vendas-app/qualidade-semanal-server');
    return avisarFunilSupervisor();
  },

  'recebimentos-esquecidos': async () => {
    if (desligada('RECEB_ESQUECIDOS')) return { pular: 'desligado (RECEB_ESQUECIDOS=off)' };
    const { vigiarRecebimentosEsquecidos } = await import('@/lib/estoque/recebimentos-esquecidos-server');
    return vigiarRecebimentosEsquecidos();
  },

  // Inventários programados (03/12/2026): abre as rodadas do dia e lembra prazos/aprovações.
  'inventario-programado': async () => {
    if (desligada('INV_PROGRAMADO')) return { pular: 'desligado (INV_PROGRAMADO=off)' };
    const { rodarAgendado } = await import('@/lib/ajustes/inventario-programado/server');
    try { return await rodarAgendado(); }
    catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      if (/sql\/inventario-programado\.sql/.test(msg)) return { pular: 'falta aplicar sql/inventario-programado.sql' };
      throw e;
    }
  },

  'fretes-custo-varredura': async () => {
    if (desligada('FRETES_CUSTO')) return { pular: 'desligado (FRETES_CUSTO=off)' };
    const { varrerFretesForaDoCusto } = await import('@/lib/estoque/fretes-custo-server');
    return varrerFretesForaDoCusto();
  },

  // Título de devolução quitado com desconto de 100% em vez de compensado → sino (sql/financeiro-devolucoes.sql)
  'financeiro-devolucoes-vigia': async () => {
    if (desligada('FIN_DEVOLUCOES')) return { pular: 'desligado (FIN_DEVOLUCOES=off)' };
    const { vigiarDevolucoes } = await import('@/lib/financeiro/devolucoes-server');
    return vigiarDevolucoes();
  },

  'requisicoes-lembretes': async () => {
    if (desligada('REQ_LEMBRETES')) return { pular: 'desligado (REQ_LEMBRETES=off)' };
    const { vigiarRequisicoes } = await import('@/lib/requisicoes/lembretes-server');
    return vigiarRequisicoes();
  },

  'pops-gatilhos-os': async () => {
    if (desligada('POPS_GATILHOS_OS')) return { pular: 'desligado (POPS_GATILHOS_OS=off)' };
    const { verificarGatilhosOS, resumoGatilhos } = await import('@/lib/pops/gatilhos-os');
    const { varrerRoteiros } = await import('@/lib/pops/roteiros-server');
    const r = await verificarGatilhosOS();
    // Roteiros na OS: etapa em andamento cuja execução já terminou → libera a próxima.
    const v = await varrerRoteiros().catch((e) => ({ verificados: 0, liberadas: 0, erros: [(e as Error).message] }));
    const rot = v.verificados ? ` · roteiros ${v.verificados} vistos, ${v.liberadas} etapa(s) liberada(s)${v.erros.length ? `, ${v.erros.length} erro(s)` : ''}` : '';
    if (r.pulado) return rot ? { resumo: `gatilhos: ${r.pulado}${rot}` } : { pular: r.pulado };
    if (r.erros.length && !r.criadas) throw new Error(r.erros.slice(0, 5).join(' | '));
    return { resumo: resumoGatilhos(r) + rot };
  },

  'pops-demandas': async () => {
    if (desligada('POPS_DEMANDAS')) return { pular: 'desligado (POPS_DEMANDAS=off)' };
    const { sincronizarDemandas, resumoSync } = await import('@/lib/pops/demandas-server');
    const r = await sincronizarDemandas();
    if (r.pulado) return { pular: r.pulado };
    if (r.erros.length && !r.iniciadas && !r.entregues) throw new Error(r.erros.slice(0, 5).join(' | '));
    return { resumo: resumoSync(r) };
  },

  'frota-pendencias-sync': async () => {
    if (desligada('FROTA_PENDENCIAS_SYNC')) return { pular: 'desligado (FROTA_PENDENCIAS_SYNC=off)' };
    const { sincronizarPendencias, higieneResponsaveis } = await import('@/lib/frota/pendencias-sync');
    const higiene = await higieneResponsaveis();
    const res = await sincronizarPendencias();
    if (res.erros.length && !res.inseridas && !res.resolvidas) throw new Error(res.erros.join(' | '));
    return { resumo: `abertas ${res.inseridas} · fechadas ${res.resolvidas}${res.erros.length ? ` · ${res.erros.length} erros` : ''}${higiene ? ` · ${higiene}` : ''}` };
  },

  'vigia-conversas': async () => {
    if (desligada('VIGIA_CONVERSAS')) return { pular: 'desligado (VIGIA_CONVERSAS=off)' };
    const { vigiarConversas } = await import('@/lib/assistente/vigia-conversas');
    const r = await vigiarConversas();
    if (r.pulado) return { pular: r.pulado };
    return { resumo: r.avisos.length ? `${r.avisos.length} cliente(s) sem resposta` : 'ninguém esperando' };
  },

  // Planta Viva: recalcula os números da tela /planta (tabela planta_kpi). Só lê espelhos.
  'planta-snapshot': async () => {
    if (desligada('PLANTA')) return { pular: 'desligado (PLANTA=off)' };
    const { rodarSnapshot } = await import('@/lib/planta/server');
    return rodarSnapshot();
  },

  // Tela do diretor (/empresa): recalcula as áreas pesadas e grava em empresa_painel (a tela só lê a tabela).
  // parametros.area = só uma área ('comercial' | 'dre-gerencial'); sem = todas. EMPRESA_PAINEL=off desliga.
  'empresa-snapshot': async (parametros) => {
    if (desligada('EMPRESA_PAINEL')) return { pular: 'desligado (EMPRESA_PAINEL=off)' };
    const { rodarSnapshotEmpresa } = await import('@/lib/empresa/painel-gravado');
    return rodarSnapshotEmpresa(typeof parametros.area === 'string' ? parametros.area : undefined);
  },

  // Planta Viva: PV e remessas abertos na Omie, com quem criou (Balcão de peças). Mesma
  // leitura de /ajustes/pedidos e /ajustes/remessas; a rodada leva ~7 min (as remessas paginam as OS).
  'planta-omie-abertos': async () => {
    if (desligada('PLANTA')) return { pular: 'desligado (PLANTA=off)' };
    const { rodarOmieAbertos } = await import('@/lib/planta/server');
    return rodarOmieAbertos();
  },

  'vigia-saude': async () => {
    const { checarSaudeCrons } = await import('@/lib/agendamentos/heartbeat');
    const r = await checarSaudeCrons();
    return { resumo: r.alertados.length ? `alertou sobre ${r.alertados.join(', ')}` : `${r.checados} robô(s) em dia` };
  },

  'cronograma-replanejar': async () => {
    const { recalcularProjetosLigados } = await import('@/lib/trabalho/cronograma-server');
    return { resumo: `${await recalcularProjetosLigados()} projeto(s) recalculado(s)` };
  },

  // Certificados de garantia do portal de concessionárias da Mahindra (entrega técnica do Radar
  // Tratores). Só leitura no site da Mahindra; sem MAHINDRA_DEALER_* no serviço, pula.
  // Arquivo Mahindra do mês anterior por e-mail (José, 04/11/2026): dia 2, 07:00.
  // Destinatários/liga-desliga em Dev → Envios de e-mail (chave mahindra_mensal).
  // Interrompido por deploy: o motor roda de novo no mesmo dia e o arquivo já gerado
  // é reaproveitado; mês já enviado não sai de novo. MAHINDRA_MENSAL=off desliga.
  'mahindra-mensal': async () => {
    if (desligada('MAHINDRA_MENSAL')) return { pular: 'MAHINDRA_MENSAL=off' };
    const { enviarMahindraMensal } = await import('@/lib/ajustes/mahindra-mensal');
    const r = await enviarMahindraMensal({ origem: 'cron' });
    if (r.pulado) return { pular: String(r.pulado) };
    return { resumo: `${r.mes} → ${r.destinatarios.join(', ')} · ${r.arquivos.join(' · ')}` };
  },

  'mahindra-certificados': async () => {
    if (!process.env.MAHINDRA_DEALER_USUARIO || !process.env.MAHINDRA_DEALER_SENHA) return { pular: 'sem MAHINDRA_DEALER_USUARIO/SENHA' };
    const { sincronizarCertificados } = await import('@/lib/mahindra/portal-dealer-server');
    const r = await sincronizarCertificados();
    if (r.gravados) (await import('@/lib/revisoes/vendidos-server')).limparCacheVendidos();
    if (!r.ok && !r.gravados && r.erros.length) throw new Error(r.erros.slice(0, 5).join(' | '));
    return { resumo: `${r.naLista} na lista · ${r.abertos} aberto(s) · ${r.gravados} gravado(s)${r.erros.length ? ` · ${r.erros.length} erro(s)` : ''}` };
  },

  // Vias fora do mapa (camada do /frota/mapa): trechos do GPS longe das vias do
  // OpenStreetMap, dos últimos 14 dias. Depois do fechar-dia. Desliga com FROTA_VIAS=off.
  'frota-vias-fora-mapa': async (p) => {
    if (desligada('FROTA_VIAS')) return { pular: 'desligado (FROTA_VIAS=off)' };
    const { supabaseAdmin } = await import('@/lib/server/supabase-admin');
    const { processarViasForaMapa } = await import('@/lib/frota/vias-fora-mapa-server');
    const r = await processarViasForaMapa(supabaseAdmin, {
      limite: Number(p.limite) || 400,
      maxDownloads: Number(p.max_downloads) || 40,
      desde: typeof p.desde === 'string' ? p.desde : undefined,
    });
    if (r.erros.length && !r.processados) throw new Error(r.erros.slice(0, 5).join(' | '));
    if (!r.candidatos) return { pular: 'nenhum dia novo' };
    return {
      resumo: `${r.ok} dia(s) ok · ${r.trechos} trecho(s), ${r.kmFora} km fora do mapa · ${r.pendentes} pendente(s)`
        + `${r.baixados ? ` · ${r.baixados} malha(s) baixada(s)` : ''}${r.restantes ? ` · ${r.restantes} para a próxima` : ''}`
        + `${r.erros.length ? ` · ${r.erros.length} erro(s): ${r.erros[0]}` : ''}`,
    };
  },

  // Quests do vendedor (app de vendas): sugere tarefas por regra para o supervisor aprovar.
  'vendas-quests-sugerir': async (p) => {
    if (desligada('VENDAS_QUESTS')) return { pular: 'desligado (VENDAS_QUESTS=off)' };
    const { sugerirQuests } = await import('@/lib/vendas-app/quests-server');
    const r = await sugerirQuests({ limite: Number(p.limite) || 10 });
    if (r.pulado) return { pular: r.pulado };
    const c = r.candidatas;
    return { resumo: `${r.criadas} sugestão(ões) nova(s) · candidatas: revisão ${c.revisao_chegando}, aniversário ${c.aniversario_entrega}, sumido ${c.cliente_sumido}, sem notícia ${c.trator_sem_noticia}` };
  },

  // Card recebido no Omie → Pago; vencido sem pagamento → Vencido (José, 29/10/2026)
  'financeiro-fases': async () => {
    if (desligada('FINANCEIRO_FASES')) return { pular: 'desligado (FINANCEIRO_FASES=off)' };
    const { aplicarFasesAutomaticas, resumoFases } = await import('@/lib/financeiro/fases-automaticas');
    const { createClient } = await import('@supabase/supabase-js');
    const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
    const r = await aplicarFasesAutomaticas(sb);
    // contas a pagar × Omie na mesma rodada (lib/financeiro/pagar-omie.ts); falha nela não derruba as fases
    const { aplicarPagarOmie, resumoPagar } = await import('@/lib/financeiro/pagar-omie');
    const pagar = await aplicarPagarOmie(sb).then(resumoPagar, (e) => `pagar: falhou (${e instanceof Error ? e.message : e})`);
    if (r.erros.length && !r.movidos.length) throw new Error(`${r.erros.slice(0, 5).join(' | ')} · ${pagar}`);
    return { resumo: `${resumoFases(r)} · ${pagar}` };
  },

  // Vigia de card parado (José, 29/10/2026): às 08:00 dos dias úteis, UM resumo por setor no sino
  // (Financeiro: Gerar boleto + o que o robô de fases moveu + a receber na semana; Pós-Vendas/Peças:
  // Enviar ao cliente, Sem boleto, Vencido sem recobrança). Só avisa. FINANCEIRO_VIGIA=off desliga.
  'financeiro-vigia': async () => {
    if (desligada('FINANCEIRO_VIGIA')) return { pular: 'desligado (FINANCEIRO_VIGIA=off)' };
    const { rodarVigia } = await import('@/lib/financeiro/vigia-server');
    const { supabaseAdmin } = await import('@/lib/server/supabase-admin');
    return rodarVigia(supabaseAdmin);
  },

  // Contas sem departamento (José, 02/12/2026): "quando alguém fizer isso no Omie de novo, o portal manda
  // alerta pro T.I.". Olha o que foi INCLUÍDO no Omie desde a última passada (24 h; segunda olha o fim de
  // semana) e continua sem departamento → um aviso no sino do T.I. (quem lançou e de qual fornecedor).
  // Só lê. CONTAS_SEM_DEPARTAMENTO=off desliga.
  'contas-sem-departamento': async () => {
    if (desligada('CONTAS_SEM_DEPARTAMENTO')) return { pular: 'desligado (CONTAS_SEM_DEPARTAMENTO=off)' };
    const { novasSemDepartamento, montarAlerta, LINK_SEM_DEPARTAMENTO } = await import('@/lib/financeiro/sem-departamento');
    const { usuariosTI, notificarUsuarios } = await import('@/lib/faturamento/alerta-ti');
    // data_inclusao do espelho está no horário de Brasília (sem fuso)
    const agoraBR = new Date(Date.now() - 3 * 3600000);
    const segunda = agoraBR.getUTCDay() === 1;
    const desde = new Date(agoraBR.getTime() - (segunda ? 72 : 24) * 3600000).toISOString().slice(0, 19).replace('T', ' ');
    const lista = await novasSemDepartamento(desde);
    const alerta = montarAlerta(lista, segunda ? 'desde sexta' : 'nas últimas 24 h');
    if (!alerta) return { resumo: 'nenhuma conta nova sem departamento' };
    const avisados = await notificarUsuarios(await usuariosTI(), { ...alerta, link: LINK_SEM_DEPARTAMENTO });
    return { resumo: `${lista.length} sem departamento · ${avisados} do T.I. avisado(s)` };
  },

  // Conferência card × Omie (29/10/2026): às 05:45, título a receber sem card e card com valor ou
  // vencimento diferente do Omie → aviso no sino do Financeiro. Não mexe em nada. FINANCEIRO_CONFERENCIA=off desliga.
  'financeiro-conferencia': async () => {
    if (desligada('FINANCEIRO_CONFERENCIA')) return { pular: 'desligado (FINANCEIRO_CONFERENCIA=off)' };
    const { rodarConferencia } = await import('@/lib/financeiro/conferencia-server');
    const { supabaseAdmin } = await import('@/lib/server/supabase-admin');
    return rodarConferencia(supabaseAdmin);
  },

  // Cobrança por e-mail depois do vencimento (D+1 e D+7, título ATRASADO no Omie). ENVIA E-MAIL A
  // CLIENTES: só roda com FINANCEIRO_COBRANCA=on (o agendamento também nasce desligado).
  'financeiro-cobranca': async () => {
    const { rodarCobrancas } = await import('@/lib/financeiro/emails-vencimento-server');
    const { supabaseAdmin } = await import('@/lib/server/supabase-admin');
    const r = await rodarCobrancas(supabaseAdmin);
    if ('pulado' in r) return { pular: r.pulado };
    if (r.erros.length && !r.enviados) throw new Error(r.erros.slice(0, 5).join(' | '));
    if (!r.enviados) return { pular: `nenhuma cobrança a enviar (${r.candidatos} candidata(s), ${r.semEnvioEmail} sem e-mail do boleto)` };
    return { resumo: `${r.enviados} cobrança(s) enviada(s) · ${r.semEnvioEmail} sem e-mail do boleto${r.erros.length ? ` · ${r.erros.length} erro(s): ${r.erros[0]}` : ''}` };
  },

  'financeiro-scanner': async () => {
    if (process.env.SYNC_FINANCEIRO_AUTO !== 'on') return { pular: 'desligado (só com SYNC_FINANCEIRO_AUTO=on; a criação é pelo webhook)' };
    const { fetchInterno } = await import('@/lib/auth/chamada-interna');
    for (const caminho of ['/api/financeiro/sync-os', '/api/financeiro/sync-pecas?dias=3']) {
      const r = await fetchInterno(`${baseInterna()}${caminho}`, { method: 'POST' });
      if (!r.ok) throw new Error(`${caminho} respondeu HTTP ${r.status}`);
    }
    return { resumo: 'ok' };
  },
};

/** Liga os CT-e pendentes à nota da carga (NOVA e CASTRO). Nunca derruba a tarefa. */
async function ligarFretesDasContas(): Promise<string> {
  if (desligada('FRETES_LIGAR')) return '';
  try {
    const { ligarFretesAutomatico } = await import('@/lib/ajustes/frete-vinculo-server');
    const partes: string[] = [];
    for (const conta of ['NOVA', 'CASTRO']) {
      const r = await ligarFretesAutomatico(conta, { maxOmie: 10 }).catch((e) => ({ erro: (e as Error).message }));
      if ('erro' in r) partes.push(`${conta}: ${r.erro}`);
      else if (r.ligados) partes.push(`${conta}: ${r.ligados} frete(s) ligado(s)`);
    }
    return partes.length ? ` · ${partes.join(' · ')}` : '';
  } catch (e) {
    return ` · fretes: ${(e as Error).message}`;
  }
}
