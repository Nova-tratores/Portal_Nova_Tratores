// ============================================================================
// Ponto: leitor do AFD (Portaria 671/2021, anexo V) — puro, sem banco.
// O RH exporta do Pontotel (E05 "Extrair 671") um .zip com um AFD .txt por empresa + a assinatura .p7s.
// Posições (1-based) conferidas no primeiro arquivo real da CASTRO (docs/ponto/DECISOES.md):
//   tipo 1 cabeçalho (302): 11 tipo id (1=CNPJ) · 12-25 CNPJ · 40-189 razão social · 207-216 data inicial
//                           · 217-226 data final · 227-250 gerado em
//   tipo 5 empregado no REP (118): 11-34 gravado em · 35 operação (I/A/E) · 36-47 CPF · 48-99 nome
//   tipo 7 batida REP-P (137): 1-9 NSR · 11-34 data/hora · 35-46 CPF · 47-70 gravado em · 71-72 coletor
//                           · 73 online (0 = offline) · 74-137 hash
//   tipo 3 batida REP-C (50): 1-9 NSR · 11-34 data/hora · 35-46 CPF  (aceito por garantia)
// ============================================================================

export const CNPJ_EMPRESA: Record<string, 'NOVA' | 'CASTRO'> = {
  '31463139000103': 'NOVA',
  '23268241000111': 'CASTRO',
}

export interface BatidaAfd {
  nsr: string            // sem zeros à esquerda
  data_hora: string      // ISO com fuso: 2026-12-01T07:22:00-03:00
  cpf: string | null     // 11 dígitos
  gravado_em: string | null
  coletor: string | null
  offline: boolean | null
  hash_rep: string | null
}

export interface ArquivoAfd {
  cnpj: string
  empresa: 'NOVA' | 'CASTRO' | null
  razao_social: string
  de: string | null
  ate: string | null
  gerado_em: string | null
  batidas: BatidaAfd[]
  nomes: Record<string, string>   // CPF → nome (registros tipo 5)
  avisos: string[]
}

const so = (s: string) => s.replace(/\D/g, '')

/** "2026-12-01T07:22:00-0300" → "2026-12-01T07:22:00-03:00". Inválido → null. */
export function dataHoraIso(s: string): string | null {
  const m = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})([+-])(\d{2})(\d{2})$/.exec(s.trim())
  if (!m) return null
  const iso = `${m[1]}${m[2]}${m[3]}:${m[4]}`
  return Number.isNaN(Date.parse(iso)) ? null : iso
}

/** CPF do AFD vem com 12 dígitos (zero na frente). Devolve os 11 ou null. */
export function cpfDoAfd(s: string): string | null {
  const d = so(s)
  if (d.length < 11 || /^0+$/.test(d)) return null
  return d.slice(-11)
}

const dataSimples = (s: string) => (/^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null)

export function lerAfd(texto: string): ArquivoAfd {
  const linhas = texto.split(/\r?\n/).filter((l) => l.trim() !== '')
  const avisos: string[] = []
  const batidas: BatidaAfd[] = []
  const nomes: Record<string, string> = {}
  let cab: Pick<ArquivoAfd, 'cnpj' | 'razao_social' | 'de' | 'ate' | 'gerado_em'> | null = null
  let ruins = 0

  for (const l of linhas) {
    const tipo = l.charAt(9)
    if (!/^\d{9}$/.test(l.slice(0, 9))) continue   // linha da assinatura e lixo
    if (tipo === '1' && l.length >= 250) {
      cab = {
        cnpj: so(l.slice(11, 25)),
        razao_social: l.slice(39, 189).trim(),
        de: dataSimples(l.slice(206, 216)),
        ate: dataSimples(l.slice(216, 226)),
        gerado_em: dataHoraIso(l.slice(226, 250)),
      }
      if (l.charAt(10) !== '1') avisos.push('O empregador do arquivo não é um CNPJ.')
    } else if (tipo === '5' && l.length >= 99) {
      const cpf = cpfDoAfd(l.slice(35, 47))
      const nome = l.slice(47, 99).trim()
      if (cpf && nome) nomes[cpf] = nome
    } else if ((tipo === '7' && l.length >= 73) || (tipo === '3' && l.length >= 46)) {
      const data_hora = dataHoraIso(l.slice(10, 34))
      if (!data_hora) { ruins++; continue }
      const rep_p = tipo === '7'
      batidas.push({
        nsr: l.slice(0, 9).replace(/^0+/, '') || '0',
        data_hora,
        cpf: cpfDoAfd(l.slice(34, 46)),
        gravado_em: rep_p ? dataHoraIso(l.slice(46, 70)) : null,
        coletor: rep_p ? l.slice(70, 72).trim() || null : null,
        offline: rep_p ? l.charAt(72) === '0' : null,
        hash_rep: rep_p ? l.slice(73, 137).trim() || null : null,
      })
    }
  }

  if (!cab) throw new Error('Não é um AFD: falta o cabeçalho (linha tipo 1). Envie o arquivo "Extrair 671" do Pontotel.')
  if (ruins > 0) avisos.push(`${ruins} batida(s) com data/hora ilegível ficaram de fora.`)
  const semCpf = batidas.filter((b) => !b.cpf).length
  if (semCpf > 0) avisos.push(`${semCpf} batida(s) sem CPF no arquivo.`)
  const empresa = CNPJ_EMPRESA[cab.cnpj] ?? null
  if (!empresa) avisos.push(`CNPJ ${cab.cnpj} não é da NOVA nem da CASTRO.`)

  return { ...cab, empresa, batidas, nomes, avisos }
}

/** "12345678909" → "123.***.***-09" (para mostrar na tela sem expor o CPF inteiro). */
export function mascararCpf(cpf: string): string {
  return cpf.length === 11 ? `${cpf.slice(0, 3)}.***.***-${cpf.slice(9)}` : '***'
}
