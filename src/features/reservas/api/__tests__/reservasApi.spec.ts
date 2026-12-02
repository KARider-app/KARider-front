import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '@/core/http/apiClient'
import { reservasApi } from '../reservasApi'
import type { Reserva } from '../../domain/tipos'

describe('reservasApi', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('crear aparta los asientos indicados en el viaje', async () => {
    const post = vi
      .spyOn(apiClient, 'post')
      .mockResolvedValue({ data: { id: 'r1', asientos: 2 } as Reserva } as never)

    const r = await reservasApi.crear('v 1', 2)

    expect(post).toHaveBeenCalledWith('/viajes/v%201/reservas', { asientos: 2 })
    expect(r).toEqual({ id: 'r1', asientos: 2 })
  })

  it('cancelar manda la reserva a cancelar por POST', async () => {
    const post = vi
      .spyOn(apiClient, 'post')
      .mockResolvedValue({ data: { id: 'r1', estado: 'Cancelada' } as Reserva } as never)

    const r = await reservasApi.cancelar('r1')

    expect(post).toHaveBeenCalledWith('/reservas/r1/cancelar')
    expect(r).toEqual({ id: 'r1', estado: 'Cancelada' })
  })
})
