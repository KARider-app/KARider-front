import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/core/http/apiError'
import { viajesApi } from '../../api/viajesApi'
import type { ViajeDetalle } from '../../domain/tipos'
import { useDetalleViaje } from '../useDetalleViaje'

vi.mock('../../api/viajesApi', () => ({
  viajesApi: {
    detalle: vi.fn<(id: string) => Promise<ViajeDetalle>>(),
    publicarBorrador: vi.fn<(id: string) => Promise<ViajeDetalle>>(),
    iniciar: vi.fn<(id: string) => Promise<ViajeDetalle>>(),
    finalizar: vi.fn<(id: string) => Promise<ViajeDetalle>>(),
  },
}))

const detalle = vi.mocked(viajesApi.detalle)
const publicarBorrador = vi.mocked(viajesApi.publicarBorrador)
const iniciar = vi.mocked(viajesApi.iniciar)
const finalizar = vi.mocked(viajesApi.finalizar)

function viaje(p: Partial<ViajeDetalle> = {}): ViajeDetalle {
  return { id: 'v1', estado: 'Borrador', ...p } as ViajeDetalle
}

describe('useDetalleViaje (P11)', () => {
  beforeEach(() => {
    detalle.mockReset()
    publicarBorrador.mockReset()
    iniciar.mockReset()
    finalizar.mockReset()
  })

  it('si falla la carga, expone el error', async () => {
    detalle.mockRejectedValue(new ApiError(404, 'VIAJE_NO_ENCONTRADO', 'No existe.'))
    const { cargar, viaje: v, error } = useDetalleViaje()

    await cargar('v1')

    expect(v.value).toBeNull()
    expect(error.value?.code).toBe('VIAJE_NO_ENCONTRADO')
  })

  describe('publicarBorrador (legado: viajes que quedaron en Borrador antes de quitar esa opción)', () => {
    it('sin viaje cargado, no hace nada', async () => {
      const { publicarBorrador: accion } = useDetalleViaje()

      await accion()

      expect(publicarBorrador).not.toHaveBeenCalled()
    })

    it('publica el borrador y actualiza el viaje con la respuesta', async () => {
      detalle.mockResolvedValue(viaje())
      publicarBorrador.mockResolvedValue(viaje({ estado: 'Programado' }))
      const { cargar, publicarBorrador: accion, viaje: v, publicando } = useDetalleViaje()
      await cargar('v1')

      const promesa = accion()
      expect(publicando.value).toBe(true)
      await promesa

      expect(publicarBorrador).toHaveBeenCalledWith('v1')
      expect(v.value?.estado).toBe('Programado')
      expect(publicando.value).toBe(false)
    })

    it('si falla, expone el error y no queda publicando', async () => {
      detalle.mockResolvedValue(viaje())
      publicarBorrador.mockRejectedValue(new ApiError(500, 'ERROR_SERVIDOR', 'Error interno.'))
      const { cargar, publicarBorrador: accion, error, publicando } = useDetalleViaje()
      await cargar('v1')

      await accion()

      expect(error.value?.code).toBe('ERROR_SERVIDOR')
      expect(publicando.value).toBe(false)
    })

    it('mientras ya se está publicando, ignora un segundo intento', async () => {
      detalle.mockResolvedValue(viaje())
      let resolver: (v: ViajeDetalle) => void = () => {}
      publicarBorrador.mockReturnValue(new Promise((r) => (resolver = r)))
      const { cargar, publicarBorrador: accion } = useDetalleViaje()
      await cargar('v1')

      const primera = accion()
      await accion()
      resolver(viaje({ estado: 'Programado' }))
      await primera

      expect(publicarBorrador).toHaveBeenCalledTimes(1)
    })
  })

  describe('iniciarViaje (HU-11)', () => {
    it('si falla, expone el error', async () => {
      detalle.mockResolvedValue(viaje({ estado: 'Programado' }))
      iniciar.mockRejectedValue(new ApiError(409, 'VIAJE_FECHA_PASADA', 'Ya pasó la hora.'))
      const { cargar, iniciarViaje, error, iniciando } = useDetalleViaje()
      await cargar('v1')

      await iniciarViaje()

      expect(error.value?.code).toBe('VIAJE_FECHA_PASADA')
      expect(iniciando.value).toBe(false)
    })
  })

  describe('finalizarViaje (HU-11)', () => {
    it('si falla, expone el error', async () => {
      detalle.mockResolvedValue(viaje({ estado: 'EnCurso' }))
      finalizar.mockRejectedValue(new ApiError(500, 'ERROR_SERVIDOR', 'Error interno.'))
      const { cargar, finalizarViaje, error, finalizando } = useDetalleViaje()
      await cargar('v1')

      await finalizarViaje()

      expect(error.value?.code).toBe('ERROR_SERVIDOR')
      expect(finalizando.value).toBe(false)
    })
  })

  it('sin un viaje cargado, iniciar y finalizar no llaman a la API', async () => {
    const { iniciarViaje, finalizarViaje } = useDetalleViaje()

    await iniciarViaje()
    await finalizarViaje()

    expect(viajesApi.iniciar).not.toHaveBeenCalled()
    expect(viajesApi.finalizar).not.toHaveBeenCalled()
  })
})
