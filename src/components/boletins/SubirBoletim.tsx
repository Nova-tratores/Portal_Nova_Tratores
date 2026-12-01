'use client';
// Janela "Subir boletim": escolhe a fábrica e o PDF; o servidor lê o boletim e cria o rascunho.
import { useState } from 'react';
import { X } from 'lucide-react';
import { fetchAuth } from '@/lib/auth/client';
import type { Boletim } from './tipos';

export default function SubirBoletim({ fabricas, onFechar, onCriado }: { fabricas: string[]; onFechar: () => void; onCriado: (b: Boletim) => void }) {
  const [fabrica, setFabrica] = useState(fabricas[0] || 'Mahindra');
  const [arq, setArq] = useState<File | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');

  async function enviar() {
    if (!arq) { setErro('Escolha o PDF do boletim.'); return; }
    setEnviando(true); setErro('');
    try {
      const fd = new FormData(); fd.append('arquivo', arq); fd.append('fabrica', fabrica);
      const r = await fetchAuth('/api/boletins', { method: 'POST', body: fd });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Não foi possível subir o boletim.');
      onCriado(j.boletim);
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="bol-fundo" onMouseDown={(e) => { if (e.target === e.currentTarget && !enviando) onFechar(); }}>
      <div className="bol-modal bol-modal-peq" role="dialog" aria-modal="true" aria-label="Subir boletim">
        <div className="bol-modal-cab">
          <h2 style={{ flex: 1 }}>Subir boletim</h2>
          <button className="bol-btn bol-btn-fantasma" onClick={onFechar} disabled={enviando} aria-label="Fechar"><X size="1.25em" /></button>
        </div>
        <div className="bol-modal-corpo">
          {erro && <div className="bol-erro" role="alert">{erro}</div>}
          <div className="bol-form" style={{ gridTemplateColumns: '1fr' }}>
            <label>Fábrica
              <select className="bol-campo" value={fabrica} onChange={(e) => setFabrica(e.target.value)}>
                {fabricas.map((f) => <option key={f}>{f}</option>)}
              </select>
            </label>
            <label>Arquivo do boletim (PDF)
              <input className="bol-campo" type="file" accept="application/pdf,.pdf" onChange={(e) => setArq(e.target.files?.[0] || null)} />
            </label>
            <p className="bol-dica" style={{ margin: 0 }}>O portal lê número, data, assunto, modelos, chassi de corte e peças do PDF. Você confere na próxima tela antes de publicar.</p>
          </div>
        </div>
        <div className="bol-modal-rodape">
          <button className="bol-btn bol-btn-fantasma" onClick={onFechar} disabled={enviando}>Cancelar</button>
          <button className="bol-btn bol-btn-primario" onClick={() => void enviar()} disabled={enviando || !arq}>{enviando ? 'Lendo o boletim…' : 'Subir e ler'}</button>
        </div>
      </div>
    </div>
  );
}
