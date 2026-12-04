// Uma rodada do inventário programado (quem conta, chefe do setor e responsável pelo sistema
// abrem a mesma tela; o que cada um pode fazer vem da API).
import RodadaTela from '@/components/ajustes/inventario/RodadaTela';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <RodadaTela id={id} />;
}
