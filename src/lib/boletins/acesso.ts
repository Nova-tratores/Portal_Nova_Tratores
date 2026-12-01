// Quem VÊ os boletins das fábricas: o módulo próprio ou quem trabalha no pós-vendas/peças.
// Fonte única para a rota (lib/boletins/rota.ts), a faixa Serviços, o menu e o card do dashboard.
// Publicar (subir/conferir) = boletins:publicar · marcar tratores de campanha = boletins:campanhas.
export const MODULOS_VER_BOLETINS = ['boletins', 'pos', 'garantias', 'revisoes', 'ppv', 'mecanicos'] as const;

export const podeVerBoletins = (temAcesso: (m: string) => boolean) => MODULOS_VER_BOLETINS.some((m) => temAcesso(m));
