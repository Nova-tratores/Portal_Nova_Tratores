'use client';
// Planta do evento (30/11/2026) — página conectada ao evento (José: "a planta tem que ser uma
// página conectada e não uma aba, pois ela é específica para esse evento").
// Abre pela ficha do evento → Execução → Páginas conectadas. O editor é o PlantaEvento.
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { usePermissoes } from '@/hooks/usePermissoes';
import PlantaEvento from '@/components/marketing/planta/PlantaEvento';
import { EstiloNP, T1, T2 } from '@/components/marketing/redes/np';

export default function PlantaDoEventoPage() {
  const params = useParams();
  const id = String(params?.id ?? '');
  const { userProfile } = useAuth();
  const { pode } = usePermissoes(userProfile?.id);

  return (
    <div style={{ padding: 16, maxWidth: 1600, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <EstiloNP />
      <div>
        <Link href={`/marketing/${id}`} style={{ fontSize: 14, color: T2, textDecoration: 'none' }}>
          <i className="fa-solid fa-arrow-left" /> Voltar para o evento
        </Link>
      </div>
      <PlantaEvento acaoId={id} podeEditar={pode('marketing', 'acoes:editar')} titulo={(nome) => (
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 600, color: T1 }}>Planta · {nome}</h1>
      )} />
    </div>
  );
}
