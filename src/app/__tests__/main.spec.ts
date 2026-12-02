import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { diferida } from '@/__tests__/apoyo/diferida'
import { flushPromises } from '@vue/test-utils'

const { restaurar, limpiarCachesObsoletas } = vi.hoisted(() => ({
  restaurar: vi.fn<() => Promise<void>>(),
  limpiarCachesObsoletas: vi.fn<() => Promise<void>>(),
}))

vi.mock('@/features/auth/application/useAuthStore', () => ({
  useAuthStore: () => ({ restaurar }),
}))
vi.mock('@/core/pwa/limpiarCaches', () => ({ limpiarCachesObsoletas }))
vi.mock('../App.vue', () => ({ default: { template: '<p>KARider montado</p>' } }))
vi.mock('../router', () => ({ default: { install: vi.fn<() => void>() } }))

describe('arranque de la app', () => {
  beforeEach(() => {
    vi.resetModules()
    document.body.innerHTML = '<div id="app"></div>'
  })
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('recupera la sesión antes de mostrar la primera pantalla', async () => {
    const sesion = diferida<void>()
    restaurar.mockReturnValue(sesion.promesa)

    await import('../main')
    await flushPromises()
    expect(document.body.textContent).not.toContain('KARider montado')

    sesion.resolver()
    await flushPromises()
    expect(document.body.textContent).toContain('KARider montado')
    expect(limpiarCachesObsoletas).toHaveBeenCalledTimes(1)
  })
})
