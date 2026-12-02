import { describe, expect, it } from 'vitest'
import router from '../index'

describe('router (HU-09: ruta de editar viaje)', () => {
  it('resuelve /viajes/:id/editar al componente de edición, sin que la caiga el comodín', () => {
    const resuelta = router.resolve('/viajes/v1/editar')

    expect(resuelta.name).toBe('viaje-editar')
    expect(resuelta.params.id).toBe('v1')
    expect(resuelta.meta).toMatchObject({ requiereSesion: true, soloConductor: true })
  })

  it('no interfiere con la ruta de detalle del viaje', () => {
    expect(router.resolve('/viajes/v1').name).toBe('viaje')
  })

  it('cada pantalla se puede descargar y al cambiar de ruta se empieza desde arriba', async () => {
    const pantallas = router.getRoutes().filter((r) => r.components)
    const modulos = await Promise.all(
      pantallas.map((r) => (r.components!.default as () => Promise<{ default: unknown }>)()),
    )
    expect(pantallas.length).toBeGreaterThanOrEqual(13)
    expect(modulos.every((m) => m.default)).toBe(true)
    expect(router.options.scrollBehavior!({} as never, {} as never, null)).toEqual({ top: 0 })
  })
})
