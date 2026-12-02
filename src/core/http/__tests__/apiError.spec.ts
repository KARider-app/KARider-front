import { describe, expect, it } from 'vitest'
import { aApiError } from '../apiError'

type ErrorAxios = Parameters<typeof aApiError>[0]

describe('aApiError', () => {
  it('sin respuesta del servidor (sin conexión), usa el código SIN_CONEXION', () => {
    const e = { response: undefined } as unknown as ErrorAxios

    const error = aApiError(e)

    expect(error.status).toBe(0)
    expect(error.code).toBe('SIN_CONEXION')
    expect(error.detail).toBe(
      'No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.',
    )
  })

  it('con respuesta, toma el código, detalle y Retry-After de la API', () => {
    const e = {
      response: {
        status: 429,
        data: { code: 'LIMITE_SOLICITUDES_EXCEDIDO', detail: 'Espera un momento.' },
        headers: { 'retry-after': '30' },
      },
    } as unknown as ErrorAxios

    const error = aApiError(e)

    expect(error.status).toBe(429)
    expect(error.code).toBe('LIMITE_SOLICITUDES_EXCEDIDO')
    expect(error.retryAfter).toBe(30)
  })

  it('una respuesta de error sin cuerpo (p. ej. del proxy) tiene un código y mensaje genéricos', () => {
    const e = aApiError({ response: { status: 502, data: undefined, headers: {} } } as never)
    expect(e).toMatchObject({
      status: 502,
      code: 'ERROR_HTTP',
      detail: 'Ocurrió un error inesperado.',
      errors: {},
    })
  })
})
