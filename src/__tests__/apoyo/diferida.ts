/** Promesa que la prueba resuelve o rechaza cuando quiere (para simular respuestas lentas). */
export function diferida<T>() {
  let resolver!: (valor: T) => void
  let rechazar!: (motivo: unknown) => void
  const promesa = new Promise<T>((ok, falla) => {
    resolver = ok
    rechazar = falla
  })
  return { promesa, resolver, rechazar }
}
