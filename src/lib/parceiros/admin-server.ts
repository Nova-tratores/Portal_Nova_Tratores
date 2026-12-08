// =============================================================================
// Portal de Parceiros — lado do portal INTERNO (08/12/2026, passo 0.6).
//
// O app de parceiros é outro projeto (Projetos/portal-parceiros) que usa o MESMO
// banco, mas num schema próprio (`parceiros`) que NÃO é exposto na API. O portal
// interno chega lá só pelas funções-ponte `public.par_admin_*`, que apenas o
// service_role executa (migration db/migrations/0002 do repo portal-parceiros).
//
// Regras: nada de preço/CMC/estoque vai para o schema parceiros. As funções da
// ponte recusam qualquer campo fora da lista.
// =============================================================================
import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { supabaseAdmin } from '@/lib/server/supabase-admin';
import { enviarEmail } from '@/lib/ajustes/email';

export type EmpresaParceira = {
  id: string; cnpj: string; razao_social: string; nome_fantasia: string | null; nome: string;
  segmento: string | null; empresa_atendente: 'NOVA' | 'CASTRO'; omie_codigo_cliente: string | null;
  status: 'ativa' | 'suspensa' | 'encerrada'; modulos: string[]; limite_usuarios: number;
  created_at: string; usuarios_ativos: number; convites_pendentes: number;
};

export type UsuarioParceiro = {
  id: string; email: string; nome: string | null; papel: 'parceiro_admin' | 'parceiro_comprador';
  ativo: boolean; tem_senha: boolean; aceitou_termos: boolean; ultimo_acesso: string | null;
  created_at: string; convite_vence: string | null;
};

/** Erros da ponte viram mensagens para a tela. */
const MENSAGENS: Record<string, string> = {
  email_em_outra_empresa: 'Esse e-mail já está em outra empresa parceira.',
  ja_tem_acesso: 'Essa pessoa já criou a senha e tem acesso. Não precisa de convite.',
  limite_usuarios: 'A empresa chegou ao limite de usuários. Aumente o limite ou desative alguém.',
  empresa_nao_ativa: 'A empresa está suspensa. Reative antes de convidar.',
  email_invalido: 'E-mail inválido.',
  empresa_nao_encontrada: 'Empresa não encontrada.',
  usuario_nao_encontrado: 'Usuário não encontrado.',
  campo_nao_permitido: 'Campo não permitido.',
};

export class ErroParceiros extends Error {
  constructor(public status: number, mensagem: string) { super(mensagem); }
}

async function ponte<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabaseAdmin.rpc(fn, args);
  if (error) {
    const chave = Object.keys(MENSAGENS).find((k) => error.message?.includes(k));
    if (chave) throw new ErroParceiros(400, MENSAGENS[chave]);
    if (/duplicate key.*cnpj/i.test(error.message || '')) throw new ErroParceiros(400, 'Já existe empresa parceira com esse CNPJ.');
    if (/Could not find the function|PGRST202/i.test(error.message || '') || error.code === 'PGRST202') {
      throw new ErroParceiros(503, 'Portal de Parceiros ainda não ativado no banco (falta a migration 0002).');
    }
    console.error('[parceiros] ponte falhou', fn, error);
    throw new ErroParceiros(500, 'Falha ao falar com o Portal de Parceiros.');
  }
  return data as T;
}

export const listarEmpresas = () => ponte<EmpresaParceira[]>('par_admin_empresas');

export const salvarEmpresa = (p: Record<string, unknown>) => ponte<string>('par_admin_empresa_salvar', { p });

export const mudarStatusEmpresa = (empresaId: string, status: 'ativa' | 'suspensa' | 'encerrada') =>
  ponte<void>('par_admin_empresa_status', { p_empresa: empresaId, p_status: status });

export const listarUsuarios = (empresaId: string) => ponte<UsuarioParceiro[]>('par_admin_usuarios', { p_empresa: empresaId });

export const mudarAtivoUsuario = (usuarioId: string, ativo: boolean) =>
  ponte<void>('par_admin_usuario_ativo', { p_usuario: usuarioId, p_ativo: ativo });

/** A área do parceiro mora DENTRO do portal, em /parceiros (decisão do José, 08/12/2026). */
export function urlPortalParceiros(): string {
  const portal = (process.env.NEXT_PUBLIC_SITE_URL || 'https://portal.novatratores.com').replace(/\/$/, '');
  return (process.env.PARCEIROS_SITE_URL || `${portal}/parceiros`).replace(/\/$/, '');
}

/**
 * Convida (ou reenvia): gera o token aqui, guarda SÓ o hash no banco e manda o link
 * por e-mail pelo SMTP do portal. Se o e-mail falhar, devolve o link para a tela
 * mostrar (o admin pode mandar por WhatsApp).
 */
export async function convidar(args: { empresaId: string; email: string; nome?: string; papel: 'parceiro_admin' | 'parceiro_comprador' }) {
  const token = randomBytes(32).toString('base64url');
  const hash = createHash('sha256').update(token).digest('hex');
  const r = await ponte<{ usuario_id: string; email: string; empresa: string }>('par_admin_convidar', {
    p_empresa: args.empresaId, p_email: args.email, p_nome: args.nome ?? '', p_papel: args.papel, p_token_hash: hash,
  });
  const link = `${urlPortalParceiros()}/convite?t=${token}`;
  const primeiroNome = (args.nome || '').trim().split(' ')[0];
  const html = `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#ffffff;font-family:Segoe UI,Roboto,Arial,sans-serif;color:#13213c">
<div style="max-width:520px;margin:0 auto;padding:28px 20px">
<p style="font-weight:800;letter-spacing:.12em;color:#c8102e;font-size:13px;margin:0 0 12px">NOVA TRATORES</p>
<h1 style="font-size:22px;margin:0 0 16px">Seu acesso ao Portal de Parceiros</h1>
<p style="font-size:16px;line-height:1.5;margin:0 0 14px">Olá${primeiroNome ? `, ${escapar(primeiroNome)}` : ''}. A Nova Tratores liberou o acesso da <strong>${escapar(r.empresa)}</strong> ao Portal de Parceiros: peças, kits de revisão e materiais de divulgação.</p>
<p style="font-size:16px;line-height:1.5;margin:0 0 14px">Clique no botão para criar a sua senha. O link vale por 7 dias e só pode ser usado uma vez.</p>
<p style="margin:24px 0"><a href="${link}" style="background:#c8102e;color:#ffffff;text-decoration:none;font-weight:700;padding:13px 22px;border-radius:10px;display:inline-block">Criar minha senha</a></p>
<p style="font-size:13px;color:#13213cb3;margin:0">Se o botão não abrir, copie este endereço no navegador:<br>${link}</p>
</div></body></html>`;
  const text = `Seu acesso ao Portal de Parceiros Nova Tratores (${r.empresa}).\n\nCrie sua senha (vale 7 dias, uso único):\n${link}`;
  const envio = await enviarEmail({ to: r.email, subject: 'Seu acesso ao Portal de Parceiros · Nova Tratores', html, text });
  return { usuarioId: r.usuario_id, email: r.email, emailEnviado: envio.ok, motivoEmail: envio.ok ? undefined : (envio.motivo || envio.erro), link: envio.ok ? undefined : link };
}

function escapar(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/** Busca no cadastro de clientes do Omie (portal) para preencher o formulário pelo CNPJ. */
export async function buscarClientePorCnpj(cnpj: string) {
  const digitos = cnpj.replace(/\D/g, '');
  if (digitos.length !== 14) return [];
  const formatado = digitos.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
  const { data, error } = await supabaseAdmin
    .from('portal_nt_clientes_cadastro_omie')
    .select('cod_cli, empresa, razao_social, nome_fantasia, cnpj_cpf, cidade, estado, inativo')
    .in('cnpj_cpf', [digitos, formatado])
    .limit(5);
  if (error) {
    console.error('[parceiros] busca de cliente falhou', error);
    return [];
  }
  return (data ?? []).map((c: Record<string, unknown>) => ({
    omie_codigo_cliente: String(c.cod_cli ?? ''),
    conta: String(c.empresa ?? ''),
    razao_social: String(c.razao_social ?? ''),
    nome_fantasia: (c.nome_fantasia as string) || null,
    cidade: (c.cidade as string) || null,
    estado: (c.estado as string) || null,
    inativo: c.inativo === true || c.inativo === 'S',
  }));
}

// =============================================================================
// F1 (08/12/2026): peças sem preço (o parceiro só consulta e monta o carrinho para exportar)
// =============================================================================

/** Copia as peças (família "Peças": só código, descrição, unidade) para o schema parceiros. Roda DENTRO do banco. */
export const sincronizarProdutosParceiros = () =>
  ponte<{ novos: number; mudados: number; desativados: number; retidos: number; ativos: number }>('par_admin_sync_produtos');
