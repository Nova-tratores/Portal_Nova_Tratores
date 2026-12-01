// Listas do banco de currículos (José, 30/11/2026). Usadas pela página pública /vagas,
// pela tela /admin/curriculos e pela rota que grava. Mudou a vaga? Muda só aqui.
// PURO: importável no navegador e no servidor.

export interface Vaga { nome: string; frase: string; icone: string }

export const VAGAS: Vaga[] = [
  { nome: 'Mecânico', frase: 'Manutenção de tratores e implementos', icone: '🔧' },
  { nome: 'Auxiliar de mecânico', frase: 'Apoio na oficina e no campo', icone: '🛠️' },
  { nome: 'Vendedor', frase: 'Venda de tratores e máquinas', icone: '🚜' },
  { nome: 'Vendedor de peças', frase: 'Balcão e atendimento de peças', icone: '⚙️' },
  { nome: 'Almoxarife', frase: 'Estoque, conferência e expedição', icone: '📦' },
  { nome: 'Motorista', frase: 'Entregas e transporte de máquinas', icone: '🚚' },
  { nome: 'Administrativo', frase: 'Escritório, financeiro e apoio', icone: '🗂️' },
  { nome: 'Marketing', frase: 'Redes sociais, eventos e divulgação', icone: '📣' },
  { nome: 'Banco de talentos', frase: 'Qualquer vaga que abrir', icone: '⭐' },
]

export const AREAS = ['Mecânica de tratores', 'Mecânica diesel', 'Elétrica', 'Hidráulica', 'Solda', 'Implementos',
  'Vendas', 'Peças', 'Atendimento', 'Administrativo', 'Financeiro', 'Informática', 'Direção / entregas']
export const ESCOLARIDADE = ['Fundamental', 'Médio', 'Técnico', 'Superior']
export const CNH = ['Não tem', 'A', 'B', 'AB', 'C', 'D', 'E']
export const COMO_SOUBE = ['Instagram', 'Facebook', 'Indicação', 'Site', 'WhatsApp', 'Passei na loja', 'Outro']

/** Arquivos aceitos no currículo (PDF, Word, foto). */
export const TIPOS_ARQUIVO = ['application/pdf', 'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'image/jpeg', 'image/png', 'image/webp', 'image/heic']
export const MAX_ARQUIVO_MB = 10
