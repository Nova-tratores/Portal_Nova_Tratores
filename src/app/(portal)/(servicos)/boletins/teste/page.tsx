'use client';
// PÁGINA DE TESTE da tela de Boletins. A Opção 2 · Painel foi escolhida em 01/12/2026 e virou /boletins.
// Próxima proposta de tela: montar aqui as opções (a atual como nº 1) antes de trocar.
export default function BoletinsTestePage() {
  return (
    <div style={{ padding: 'var(--sp-7)', textAlign: 'center', color: 'var(--c-text-muted)', fontSize: 'var(--fs-sm)' }}>
      <p style={{ fontWeight: 'var(--fw-bold)' as unknown as number }}>Nenhuma proposta em teste agora.</p>
      <p>Os boletins estão na <a href="/boletins" style={{ color: 'var(--c-danger)', fontWeight: 700 }}>página principal</a>.</p>
    </div>
  );
}
