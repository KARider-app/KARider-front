import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '@/core/http/apiClient'
import { viajesApi } from '../viajesApi'
import type { ViajeDetalle } from '../../domain/tipos'

describe('viajesApi', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('publicar envía los datos del viaje por POST a /viajes', async () => {
    const post = vi
      .spyOn(apiClient, 'post')
      .mockResolvedValue({ data: { id: 'v1' } as ViajeDetalle } as never)

    const datos = {
      vehiculoId: 'veh1',
      puntoEncuentroId: 1,
      destino: 'Tula',
      destinoLatitud: null,
      destinoLongitud: null,
      fechaSalida: '2026-12-10T20:00:00.000Z',
      asientos: 3,
      gastoTotal: 100,
      notas: undefined,
      paradas: [],
      publicar: true,
    }

    const r = await viajesApi.publicar(datos)

    expect(post).toHaveBeenCalledWith('/viajes', datos)
    expect(r).toEqual({ id: 'v1' })
  })

  it('publicarBorrador cambia el estado a Programado', async () => {
    const patch = vi
      .spyOn(apiClient, 'patch')
      .mockResolvedValue({ data: { id: 'v1', estado: 'Programado' } as ViajeDetalle } as never)

    await viajesApi.publicarBorrador('v 1')

    expect(patch).toHaveBeenCalledWith('/viajes/v%201/estado', { estado: 'Programado' })
  })

  it('iniciar cambia el estado a EnCurso', async () => {
    const patch = vi
      .spyOn(apiClient, 'patch')
      .mockResolvedValue({ data: { id: 'v1', estado: 'EnCurso' } as ViajeDetalle } as never)

    await viajesApi.iniciar('v1')

    expect(patch).toHaveBeenCalledWith('/viajes/v1/estado', { estado: 'EnCurso' })
  })

  it('finalizar cambia el estado a Completado', async () => {
    const patch = vi
      .spyOn(apiClient, 'patch')
      .mockResolvedValue({ data: { id: 'v1', estado: 'Completado' } as ViajeDetalle } as never)

    await viajesApi.finalizar('v1')

    expect(patch).toHaveBeenCalledWith('/viajes/v1/estado', { estado: 'Completado' })
  })

  it('detalle consulta el viaje por id, codificando caracteres especiales', async () => {
    const get = vi
      .spyOn(apiClient, 'get')
      .mockResolvedValue({ data: { id: 'v/1' } as ViajeDetalle } as never)

    const r = await viajesApi.detalle('v/1')

    expect(get).toHaveBeenCalledWith('/viajes/v%2F1')
    expect(r).toEqual({ id: 'v/1' })
  })

  it('editar manda los cambios por PUT al viaje', async () => {
    const put = vi
      .spyOn(apiClient, 'put')
      .mockResolvedValue({ data: { id: 'v1' } as ViajeDetalle } as never)
    const cambios = { destino: 'Nuevo destino' }

    await viajesApi.editar('v1', cambios as never)

    expect(put).toHaveBeenCalledWith('/viajes/v1', cambios)
  })

  it('compartirUbicacion manda latitud y longitud por PUT y no devuelve datos', async () => {
    const put = vi.spyOn(apiClient, 'put').mockResolvedValue({ data: 'lo que sea' } as never)

    const r = await viajesApi.compartirUbicacion('v1', 20.05, -99.3)

    expect(put).toHaveBeenCalledWith('/viajes/v1/ubicacion', { latitud: 20.05, longitud: -99.3 })
    expect(r).toBeUndefined()
  })
})
