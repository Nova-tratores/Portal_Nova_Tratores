export function EmBreve({ titulo, texto, etapa }: { titulo: string; texto: string; etapa: string }) {
  return (
    <section className="em-breve">
      <h1>{titulo}</h1>
      <p>{texto}</p>
      <p className="etapa">Chega na {etapa}</p>
    </section>
  )
}
