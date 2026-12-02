import { afterEach, describe, expect, it, vi } from 'vitest'

describe('env', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('con la configuración válida expone la URL de la API y los valores por omisión', async () => {
    const { env } = await import('../env')
    expect(env.apiUrl).toBe('http://localhost:5014/api/v1')
    expect(env.dominio).toBe('uttt.edu.mx')
  })

  it('falla rápido si VITE_API_BASE_URL termina en "/" o no es una URL válida', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:5014/')
    await expect(import('../env')).rejects.toThrow('Configuración inválida')
  })
})
