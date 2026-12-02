import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fechaCorta, iniciales, mxn } from '../formato'

describe('formato', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    // 20/09/2026 a las 12:00 en la Ciudad de México
    vi.setSystemTime(new Date('2026-09-20T18:00:00Z'))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('la fecha corta dice Hoy y Mañana; las demás llevan solo el día', () => {
    expect(fechaCorta('2026-09-20T23:00:00Z')).toBe('Hoy, 20 Sep 2026')
    expect(fechaCorta('2026-09-21T23:00:00Z')).toBe('Mañana, 21 Sep 2026')
    expect(fechaCorta('2026-09-18T23:00:00Z')).toBe('18 Sep 2026')
  })

  it('usa el día de la zona horaria de la app, no el del UTC', () => {
    // 02:00 UTC del 21 todavía es 20 por la noche en México
    expect(fechaCorta('2026-09-21T02:00:00Z')).toBe('Hoy, 20 Sep 2026')
  })

  it('los pesos solo llevan centavos cuando hacen falta', () => {
    expect(mxn(45)).toBe('$45')
    expect(mxn(66.67)).toBe('$66.67')
  })

  it('toma las iniciales de los dos primeros nombres', () => {
    expect(iniciales('carlos Mendoza López')).toBe('CM')
    expect(iniciales('  Ana ')).toBe('A')
    expect(iniciales('')).toBe('')
    expect(iniciales(undefined)).toBe('')
  })
})
