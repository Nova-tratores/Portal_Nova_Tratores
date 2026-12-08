'use client';
// Conteúdo e publicar → Pontos fortes (07/12/2026, prompt-redesign-conteudo.md, Etapa 3). Saiu do meio do calendário:
// é trabalho de curadoria (217 pontos), não de agenda. Topo: progresso + "Revisar agora" (um por vez); embaixo a
// biblioteca de sempre (fila de assuntos + "Ver por máquina").
import { useCallback, useEffect, useState } from 'react';
import { fetchAuth } from '@/lib/auth/client';
import { Aviso, tela } from '@/components/marketing/redes/ui';
import SubAbas from '@/components/marketing/redes/SubAbas';
import { ABAS_CONTEUDO } from '@/components/marketing/redes/abasConteudo';
import BibliotecaPontos from '@/components/marketing/redes/BibliotecaPontos';
import RevisaoPontos from '@/components/marketing/redes/RevisaoPontos';
import { MARCA, T1, T2, bt, ic } from '@/components/marketing/redes/np';
import type { Ficha } from '@/lib/marketing/robo/pontosFortes';

export default function PontosFortes() {
  const [dados, setDados] = useState<{ fichas: Ficha[]; podeEditar: boolean } | null>(null);
  const [erro, setErro] = useState('');
  const [revisando, setRevisando] = useState(false);
  const [versao, setVersao] = useState(0);   // muda = a biblioteca de baixo relê
  const ler = useCallback(async () => {
    const r = await fetchAuth('/api/marketing/pontos'); const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) { setErro(j.erro || 'Não consegui ler os pontos fortes.'); return; }
    setErro(''); setDados({ fichas: j.fichas, podeEditar: !!j.podeEditar });
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { ler(); }, [ler]);
  const total = (dados?.fichas || []).reduce((s, f) => s + f.pontos.length, 0);
  const aprovados = (dados?.fichas || []).reduce((s, f) => s + f.pontos.filter((p) => p.situacao === 'aprovado').length, 0);
  return (
    <div style={{ ...tela, color: T1 }}>
      <SubAbas abas={ABAS_CONTEUDO} />
      {erro && <Aviso>{erro}</Aviso>}
      <section style={{ display: 'grid', gap: 12, background: '#fff', border: '1px solid #EADFD2', borderRadius: 18, padding: 18 }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ display: 'grid', gap: 2, flex: '1 1 240px' }}>
            <b style={{ fontSize: 22 }}>Pontos fortes</b>
            <span style={{ fontSize: 14, color: T2 }}>Só ponto aprovado vai para os anúncios do estoque e as ofertas de quarta.</span>
          </div>
          <span style={{ display: 'grid', justifyItems: 'end' }}><b style={{ fontSize: 30, color: '#16A34A', lineHeight: 1 }}>{aprovados}</b><span style={{ fontSize: 13, fontWeight: 600 }}>de {total} aprovados</span></span>
          {dados?.podeEditar && <button type="button" onClick={() => setRevisando(true)} style={{ ...bt(MARCA, true), minHeight: 52, fontSize: 16 }}>{ic('fa-layer-group')}Revisar agora</button>}
        </div>
        <span style={{ height: 8, borderRadius: 99, background: '#FBF7F1', overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', width: `${total ? (aprovados / total) * 100 : 0}%`, background: '#16A34A' }} /></span>
      </section>
      <section style={{ display: 'grid', gap: 10, background: '#fff', border: '1px solid #EADFD2', borderRadius: 18, padding: 18 }}>
        <b style={{ fontSize: 16 }}>Fila de assuntos e ver por máquina</b>
        {dados && <BibliotecaPontos key={versao} podeEditar={dados.podeEditar} />}
      </section>
      {revisando && <RevisaoPontos onFechar={() => { setRevisando(false); ler(); setVersao((v) => v + 1); }} onMudou={() => {}} />}
    </div>
  );
}
