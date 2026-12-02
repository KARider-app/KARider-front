// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import http from 'node:http'

/** deploy/server.js: lo que Azure ejecuta con `npm start`. No se abre ningún puerto real. */
describe('arranque del servidor de producción (deploy/server.js)', () => {
  const listen = vi.fn<(puerto: string | number, listo: () => void) => void>((_, listo) => listo())
  const salida = vi.spyOn(process.stdout, 'write')

  beforeEach(() => {
    vi.resetModules()
    listen.mockClear()
    salida.mockReturnValue(true)
    vi.spyOn(http, 'createServer').mockReturnValue({ listen } as unknown as http.Server)
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('usa el puerto que asigna Azure', async () => {
    vi.stubEnv('PORT', '9090')
    await import('../../deploy/server.js')
    expect(listen).toHaveBeenCalledWith('9090', expect.any(Function))
    expect(http.createServer).toHaveBeenCalledWith(expect.any(Function))
  })

  it('sin puerto asignado escucha en el 8080', async () => {
    vi.stubEnv('PORT', '')
    await import('../../deploy/server.js')
    expect(listen).toHaveBeenCalledWith(8080, expect.any(Function))
  })
})
