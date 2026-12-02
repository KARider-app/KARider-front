import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '@/core/http/apiClient'
import { authApi } from '../authApi'

describe('authApi', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('registro envía los datos de la cuenta nueva por POST', async () => {
    const post = vi
      .spyOn(apiClient, 'post')
      .mockResolvedValue({ data: { correoInstitucional: 'c@uttt.edu.mx' } } as never)
    const datos = {
      nombreCompleto: 'Carlos Mendoza',
      matricula: '22300630',
      telefono: '7731234567',
      carreraId: 1,
      cuatrimestre: 5,
      correoInstitucional: 'c@uttt.edu.mx',
      password: 'Clave-Segura1',
      confirmarPassword: 'Clave-Segura1',
      rol: 'Pasajero' as const,
    }

    const r = await authApi.registro(datos)

    expect(post).toHaveBeenCalledWith('/auth/registro', datos)
    expect(r).toEqual({ correoInstitucional: 'c@uttt.edu.mx' })
  })

  it('logout manda el refresh token a invalidar', async () => {
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: undefined } as never)

    await authApi.logout('refresh-123')

    expect(post).toHaveBeenCalledWith('/auth/logout', { refreshToken: 'refresh-123' })
  })
})
