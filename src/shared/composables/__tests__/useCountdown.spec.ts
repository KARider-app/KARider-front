import { afterEach, describe, expect, it, vi } from 'vitest'
import { useCountdown } from '../useCountdown'

describe('useCountdown', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('cuenta hacia atrás cada segundo hasta llegar a cero y se detiene', () => {
    vi.useFakeTimers()
    const { restante, activo, iniciar } = useCountdown()

    iniciar(2)
    expect(restante.value).toBe(2)
    expect(activo.value).toBe(true)

    vi.advanceTimersByTime(1000)
    expect(restante.value).toBe(1)
    expect(activo.value).toBe(true)

    vi.advanceTimersByTime(1000)
    expect(restante.value).toBe(0)
    expect(activo.value).toBe(false)

    // Ya detenido: el tiempo no sigue bajando de cero.
    vi.advanceTimersByTime(1000)
    expect(restante.value).toBe(0)
  })

  it('redondea hacia arriba y nunca queda en negativo', () => {
    const { restante, activo, iniciar } = useCountdown()

    iniciar(0.2)
    expect(restante.value).toBe(1)

    iniciar(-5)
    expect(restante.value).toBe(0)
    expect(activo.value).toBe(false)
  })

  it('reiniciar antes de terminar cancela el intervalo anterior', () => {
    vi.useFakeTimers()
    const { restante, iniciar, detener } = useCountdown()

    iniciar(10)
    vi.advanceTimersByTime(3000)
    expect(restante.value).toBe(7)

    iniciar(2)
    expect(restante.value).toBe(2)
    vi.advanceTimersByTime(2000)
    expect(restante.value).toBe(0)

    detener()
    detener() // detener dos veces no debe fallar
  })
})
