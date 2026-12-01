// Importa a pasta "BOLETIM INFORMATIVO PRODUTO" (zip do Google Drive, 70 boletins Mahindra 2020–2024)
// para o módulo /boletins. Cada PDF vira RASCUNHO (quem confere — José Ortiz — publica pela aba
// "Para conferir"). Duplicados do mesmo número viram anexo do principal; .docx/.xlsx e "Anexo BPV …"
// vão como anexo do boletim do mesmo número. A planilha "Boletim Informativo.xlsx" só completa a data
// quando o PDF não traz. Reexecutar é seguro: número já cadastrado é pulado.
//
//   1) extrair o zip numa pasta
//   2) npx tsx --env-file=.env.local scripts/boletins-importar-zip.ts --pasta="<pasta extraída>"            (simula)
//   3) npx tsx --env-file=.env.local scripts/boletins-importar-zip.ts --pasta="<pasta extraída>" --gravar   [--sem-ia]
import fs from 'node:fs';
import path from 'node:path';
import * as XLSX from 'xlsx';
import { lerBoletim, numeroDoNome, formatarNumero, textoBusca } from '@/lib/boletins/regras';
import { criarDeArquivo, subirArquivo, textoDoPdf } from '@/lib/boletins/server';

const arg = (n: string) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=').slice(1).join('=');
const gravar = process.argv.includes('--gravar');
const usarIA = !process.argv.includes('--sem-ia');
const FABRICA = arg('fabrica') || 'Mahindra';
const AUTOR = { id: '00000000-0000-0000-0000-000000000000', nome: 'Importação (pasta do Drive)' };

const MIME: Record<string, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};
const mimeDe = (f: string) => MIME[(f.split('.').pop() || '').toLowerCase()] || 'application/octet-stream';

function datasDaPlanilha(pasta: string): Map<string, string> {
  const out = new Map<string, string>();
  const f = path.join(pasta, 'Boletim Informativo.xlsx');
  if (!fs.existsSync(f)) return out;
  const wb = XLSX.read(fs.readFileSync(f), { cellDates: true });
  const linhas = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]]);
  for (const l of linhas) {
    const nome = String(l.NOME || ''), d = l.DATA;
    if (nome && d instanceof Date) out.set(nome, d.toISOString().slice(0, 10));
  }
  return out;
}

async function main() {
  const pasta = arg('pasta');
  if (!pasta || !fs.existsSync(pasta)) throw new Error('Informe --pasta=<pasta extraída do zip>');
  const arquivos = fs.readdirSync(pasta).filter((f) => f !== 'Boletim Informativo.xlsx' && fs.statSync(path.join(pasta, f)).isFile());
  const datas = datasDaPlanilha(pasta);

  // 1) lê os PDFs e agrupa por número
  type Item = { arquivo: string; numero: string | null; texto: string; principalPossivel: boolean; assunto: string };
  const itens: Item[] = [];
  for (const f of arquivos) {
    const ehPdf = /\.pdf$/i.test(f);
    const texto = ehPdf ? await textoDoPdf(new Uint8Array(fs.readFileSync(path.join(pasta, f)))) : '';
    const lido = ehPdf ? lerBoletim(texto, f) : null;
    const numero = lido ? lido.numero : formatarNumero(numeroDoNome(f));
    itens.push({ arquivo: f, numero, texto, principalPossivel: ehPdf && !/^anexo\b/i.test(f), assunto: textoBusca(lido?.referencia || '').slice(0, 25) });
  }
  const grupos = new Map<string, Item[]>();
  const semNumero: Item[] = [];
  for (const it of itens) {
    if (!it.numero) { if (it.principalPossivel) semNumero.push(it); else console.log(`  ? sem número e não é PDF: ${it.arquivo} (ignorado)`); continue; }
    if (!grupos.has(it.numero)) grupos.set(it.numero, []);
    grupos.get(it.numero)!.push(it);
  }

  console.log(`${arquivos.length} arquivos · ${grupos.size} boletins numerados · ${semNumero.length} sem número`);
  let criados = 0, pulados = 0, falhas = 0;

  const importar = async (principal: Item, anexos: Item[], numero?: string) => {
    const linha = `${numero || principal.numero || '(sem número)'} ← ${principal.arquivo}${anexos.length ? ` + anexos: ${anexos.map((a) => a.arquivo).join(' | ')}` : ''}`;
    if (!gravar) { console.log(`  simula ${linha}`); return; }
    try {
      const anx = [];
      for (const a of anexos) {
        const bytes = new Uint8Array(fs.readFileSync(path.join(pasta, a.arquivo)));
        anx.push({ nome: a.arquivo, path: await subirArquivo(FABRICA, a.arquivo, bytes, mimeDe(a.arquivo)), tipo: mimeDe(a.arquivo) });
      }
      const data = datas.get(principal.arquivo);
      await criarDeArquivo({
        fabrica: FABRICA, nome: principal.arquivo, bytes: new Uint8Array(fs.readFileSync(path.join(pasta, principal.arquivo))),
        mime: 'application/pdf', autor: AUTOR, origem: 'importacao', anexos: anx, usarIA,
        preencher: data ? { data_emissao: data } : undefined, numero,
      });
      criados++;
      console.log(`  ok     ${linha}`);
    } catch (erro) {
      const e = erro as { status?: number; message?: string };
      if (e?.status === 409) { pulados++; console.log(`  já tem ${principal.numero}`); return; }
      falhas++;
      console.log(`  ERRO   ${linha}: ${e?.message || e}`);
    }
  };

  for (const [, grupo] of grupos) {
    // principal = o PDF (não "Anexo") com mais texto; cópia do mesmo assunto vira anexo.
    // Dois documentos com o MESMO número e assuntos diferentes (BG 001/2020 Intercooler × Política de garantia)
    // não são cópia: o 2º entra como "(2)" para quem confere decidir.
    const candidatos = grupo.filter((g) => g.principalPossivel).sort((a, b) => b.texto.length - a.texto.length);
    if (!candidatos.length) { console.log(`  ? ${grupo[0].numero}: só anexos (${grupo.map((g) => g.arquivo).join(' | ')})`); continue; }
    const porAssunto: Item[][] = [];
    for (const c of candidatos) {
      const igual = porAssunto.find((a) => a[0].assunto === c.assunto);
      if (igual) igual.push(c); else porAssunto.push([c]);
    }
    const soltos = grupo.filter((g) => !g.principalPossivel);
    for (let i = 0; i < porAssunto.length; i++) {
      const [principal, ...copias] = porAssunto[i];
      await importar(principal, [...copias, ...(i === 0 ? soltos : [])], i === 0 ? undefined : `${principal.numero} (${i + 1})`);
    }
  }
  for (const it of semNumero) await importar(it, []);

  console.log(gravar ? `\nCriados ${criados} · já existiam ${pulados} · falhas ${falhas}` : '\nSimulação. Rode com --gravar para importar.');
}

main().catch((e) => { console.error(e); process.exit(1); });
