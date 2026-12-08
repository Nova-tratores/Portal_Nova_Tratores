import { describe, expect, it } from 'vitest'
import { lerAfd, cpfDoAfd, dataHoraIso, mascararCpf } from '../afd'

// Linhas montadas nas posições da Portaria 671 (CPFs inventados).
const pad = (s: string, n: number) => s.padEnd(n, ' ').slice(0, n)
const cabecalho = (cnpj = '23268241000111') =>
  '000000000' + '1' + '1' + cnpj + '0'.repeat(14) + pad('CASTRO PECAS E MAQUINAS AGRICOLAS LTDA', 150) +
  '0'.repeat(17) + '2026-12-01' + '2026-12-31' + '2026-12-08T14:29:00+0000' + '003' + '1' + '20617386000192' +
  ' '.repeat(30) + 'c15a'
const empregado = (nsr: string, cpf12: string, nome: string) =>
  nsr + '5' + '2026-12-03T19:21:00+0000' + 'I' + cpf12 + pad(nome, 52) + '    ' + '42344635823' + 'eb5c'
const batida = (nsr: string, quando: string, cpf12: string, online = '1') =>
  nsr + '7' + quando + cpf12 + '2026-12-01T10:22:00+0000' + '01' + online + 'a'.repeat(64)

describe('ponto: leitor do AFD (Portaria 671)', () => {
  it('as linhas montadas têm o tamanho do leiaute', () => {
    expect(cabecalho()).toHaveLength(302)
    expect(empregado('000000001', '012345678909', 'Fulano')).toHaveLength(118)
    expect(batida('000000087', '2026-12-01T07:22:00-0300', '012345678909')).toHaveLength(137)
  })

  it('lê cabeçalho, nomes e batidas; ignora assinatura e rodapé', () => {
    const txt = [
      cabecalho(),
      empregado('000000001', '012345678909', 'Fulano de Tal'),
      batida('000000087', '2026-12-01T07:22:00-0300', '012345678909'),
      batida('000000088', '2026-12-01T11:31:00-0300', '012345678909', '0'),
      '9'.repeat(64),
      'ASSINATURA_DIGITAL_EM_ARQUIVO_P7S',
    ].join('\r\n')
    const a = lerAfd(txt)
    expect(a.cnpj).toBe('23268241000111')
    expect(a.empresa).toBe('CASTRO')
    expect(a.razao_social).toBe('CASTRO PECAS E MAQUINAS AGRICOLAS LTDA')
    expect([a.de, a.ate]).toEqual(['2026-12-01', '2026-12-31'])
    expect(a.nomes).toEqual({ '12345678909': 'Fulano de Tal' })
    expect(a.batidas).toHaveLength(2)
    expect(a.batidas[0]).toMatchObject({
      nsr: '87', data_hora: '2026-12-01T07:22:00-03:00', cpf: '12345678909',
      gravado_em: '2026-12-01T10:22:00+00:00', coletor: '01', offline: false,
    })
    expect(a.batidas[1].offline).toBe(true)
    expect(a.avisos).toEqual([])
  })

  it('a empresa vem do CNPJ do arquivo (D18); CNPJ de fora gera aviso', () => {
    expect(lerAfd(cabecalho('31463139000103')).empresa).toBe('NOVA')
    const fora = lerAfd(cabecalho('11111111000111'))
    expect(fora.empresa).toBeNull()
    expect(fora.avisos.join(' ')).toMatch(/não é da NOVA nem da CASTRO/)
  })

  it('arquivo sem cabeçalho é recusado', () => {
    expect(() => lerAfd(batida('000000087', '2026-12-01T07:22:00-0300', '012345678909'))).toThrow(/Não é um AFD/)
  })

  it('data/hora ilegível e CPF vazio viram aviso', () => {
    const a = lerAfd([cabecalho(), batida('000000002', '2026-13-45T99:99:00-0300', '012345678909'),
      batida('000000003', '2026-12-01T07:00:00-0300', '000000000000')].join('\n'))
    expect(a.batidas).toHaveLength(1)
    expect(a.batidas[0].cpf).toBeNull()
    expect(a.avisos).toHaveLength(2)
  })

  it('ajudantes', () => {
    expect(dataHoraIso('2026-12-01T07:22:00-0300')).toBe('2026-12-01T07:22:00-03:00')
    expect(dataHoraIso('lixo')).toBeNull()
    expect(cpfDoAfd('012345678909')).toBe('12345678909')
    expect(cpfDoAfd('000000000000')).toBeNull()
    expect(mascararCpf('12345678909')).toBe('123.***.***-09')
  })
})
