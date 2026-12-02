import { describe, expect, it } from 'vitest'
import { ApiError } from '@/core/http/apiError'
import { mensajeDeError } from '../useApiError'

describe('mensajeDeError', () => {
  it.each(['SIN_CONEXION', 'BASE_DATOS_NO_DISPONIBLE'])(
    'con %s avisa que no se pudo conectar con el servidor',
    (code) => {
      const e = new ApiError(0, code, 'detalle técnico')
      expect(mensajeDeError(e)).toBe(
        'No pudimos conectar con el servidor. Intenta de nuevo en unos segundos.',
      )
    },
  )

  it.each(['ERROR_INTERNO', 'ERROR_CLIENTE'])(
    'con %s sin traceId da un mensaje genérico',
    (code) => {
      const e = new ApiError(500, code, 'detalle técnico')
      expect(mensajeDeError(e)).toBe('Ocurrió un error inesperado. Intenta de nuevo.')
    },
  )

  it.each(['ERROR_INTERNO', 'ERROR_CLIENTE'])(
    'con %s y traceId invita a compartir el folio con soporte',
    (code) => {
      const e = new ApiError(500, code, 'detalle técnico', {}, 'abc-123')
      expect(mensajeDeError(e)).toBe(
        'Ocurrió un error inesperado. Si continúa, comparte este folio con soporte: abc-123',
      )
    },
  )

  it('con cualquier otro código usa el detalle que manda la API', () => {
    const e = new ApiError(409, 'VIAJE_SIN_CUPO', 'Ya no hay cupo suficiente.')
    expect(mensajeDeError(e)).toBe('Ya no hay cupo suficiente.')
  })
})
