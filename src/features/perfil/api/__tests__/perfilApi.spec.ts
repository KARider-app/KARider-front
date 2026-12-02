import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '@/core/http/apiClient'
import { perfilApi } from '../perfilApi'
import type { Perfil } from '../../domain/tipos'

describe('perfilApi', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('actualizar manda los cambios del perfil por PUT', async () => {
    const put = vi
      .spyOn(apiClient, 'put')
      .mockResolvedValue({ data: { nombreCompleto: 'Carlos Mendoza' } as Perfil } as never)
    const cambios = { telefono: '7731234567' }

    const r = await perfilApi.actualizar(cambios)

    expect(put).toHaveBeenCalledWith('/perfil', cambios)
    expect(r).toEqual({ nombreCompleto: 'Carlos Mendoza' })
  })
})
