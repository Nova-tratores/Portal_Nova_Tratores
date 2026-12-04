'use client';
// Bloco "Inventários atribuídos a você" (tela de Contagem do rotativo): rodadas dos
// inventários programados em que a pessoa é a da vez. Some quando não há nenhuma.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CalendarClock } from 'lucide-react';
import { numeroRodada, type Etapa } from '@/lib/ajustes/inventario-programado/regras';
import { api, fmtData, SeloEtapa } from './comum';

interface R { id: string; numero: number; nome: string; etapa: Etapa; prazo: string | null; contagem: { total: number; contados: number } }

export default function MeusInventarios() {
  const [lista, setLista] = useState<R[]>([]);
  useEffect(() => {
    api<{ rodadas: R[] }>('/api/ajustes/inventario/rodadas?minhas=1').then((j) => setLista(j.rodadas)).catch(() => setLista([]));
  }, []);
  if (!lista.length) return null;
  return (
    <section className="inv-aviso inv-aviso--atencao" style={{ display: 'grid', gap: 'var(--sp-2)', margin: 'var(--sp-3) 0' }}>
      <b className="inv-linha"><CalendarClock size="1em" /> Inventários atribuídos a você</b>
      {lista.map((r) => (
        <Link key={r.id} href={`/ajustes/inventario/programados/${r.id}`} className="inv-card">
          <span className="inv-linha" style={{ justifyContent: 'space-between' }}>
            <span className="inv-card__nome">{numeroRodada(r.numero)} · {r.nome}</span>
            <SeloEtapa etapa={r.etapa} />
          </span>
          <span className="inv-xs">{r.contagem.contados} de {r.contagem.total} contados{r.prazo ? ` · prazo ${fmtData(r.prazo)}` : ''}</span>
        </Link>
      ))}
    </section>
  );
}
