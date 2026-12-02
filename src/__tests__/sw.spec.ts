import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * El service worker se importa con un `self` simulado: se comprueba qué rutas registra en Workbox
 * y cómo responde a los eventos push y al tocar una notificación.
 */
const rutas = vi.hoisted(() => [] as { patron: unknown; estrategia: unknown }[])

vi.mock('workbox-precaching', () => ({
  cleanupOutdatedCaches: vi.fn<() => void>(),
  createHandlerBoundToURL: (url: string) => `página ${url}`,
  precacheAndRoute: vi.fn<(m: unknown) => void>(),
}))
vi.mock('workbox-routing', () => ({
  NavigationRoute: class {
    constructor(
      public manejador: string,
      public opciones: { denylist: RegExp[] },
    ) {}
  },
  registerRoute: (patron: unknown, estrategia: unknown) => rutas.push({ patron, estrategia }),
}))
vi.mock('workbox-strategies', () => {
  const estrategia = (nombre: string) =>
    class {
      nombre = nombre
      constructor(public opciones?: unknown) {}
    }
  return {
    CacheFirst: estrategia('CacheFirst'),
    NetworkOnly: estrategia('NetworkOnly'),
    StaleWhileRevalidate: estrategia('StaleWhileRevalidate'),
  }
})
vi.mock('workbox-expiration', () => ({ ExpirationPlugin: class {} }))
vi.mock('workbox-cacheable-response', () => ({ CacheableResponsePlugin: class {} }))

interface Pestana {
  url: string
  focus: () => Promise<void>
  navigate: (url: string) => Promise<void>
}

const ORIGEN = 'https://karider.ejemplo'
type Oyente = (evento: Record<string, unknown>) => void
let oyentes: Record<string, Oyente>
let pestanas: Pestana[]
const showNotification =
  vi.fn<(titulo: string, opciones: Record<string, unknown>) => Promise<void>>()
const openWindow = vi.fn<(url: string) => Promise<void>>()
const claim = vi.fn<() => void>()
const skipWaiting = vi.fn<() => Promise<void>>()

function pestana(ruta: string): Pestana {
  return {
    url: ORIGEN + ruta,
    focus: vi.fn<() => Promise<void>>(async () => {}),
    navigate: vi.fn<(url: string) => Promise<void>>(async () => {}),
  }
}

/** Dispara un evento y espera lo que el service worker haya pasado a `waitUntil`. */
async function disparar(tipo: string, evento: Record<string, unknown> = {}) {
  const esperas: Promise<unknown>[] = []
  oyentes[tipo]!({ ...evento, waitUntil: (p: Promise<unknown>) => esperas.push(p) })
  await Promise.all(esperas)
  return esperas.length
}

const tocar = (data?: { url?: string }) => {
  const close = vi.fn<() => void>()
  return disparar('notificationclick', { notification: { close, data } }).then(() => close)
}

describe('service worker', () => {
  beforeEach(async () => {
    vi.resetModules()
    vi.clearAllMocks()
    rutas.length = 0
    oyentes = {}
    pestanas = []
    showNotification.mockResolvedValue()
    vi.stubGlobal('self', {
      __WB_MANIFEST: [],
      skipWaiting,
      clients: { claim, openWindow, matchAll: async () => pestanas },
      registration: { showNotification },
      addEventListener: (tipo: string, fn: Oyente) => (oyentes[tipo] = fn),
    })
    await import('../sw')
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('una versión nueva toma el control de inmediato', async () => {
    expect(skipWaiting).toHaveBeenCalledTimes(1)
    await disparar('activate')
    expect(claim).toHaveBeenCalledTimes(1)
  })

  it('nunca guarda en caché la sesión ni los datos personales', () => {
    const estrategiaDe = (url: string) =>
      rutas
        .filter((r) => r.patron instanceof RegExp && r.patron.test(url))
        .map((r) => (r.estrategia as { nombre: string }).nombre)

    for (const recurso of ['auth/login', 'perfil', 'vehiculos', 'viajes/v1', 'reservas?pagina=2'])
      expect(estrategiaDe(`${ORIGEN}/api/v1/${recurso}`)).toEqual(['NetworkOnly'])
    expect(estrategiaDe(`${ORIGEN}/api/v1/catalogos/carreras`)).toEqual(['StaleWhileRevalidate'])
    expect(estrategiaDe('https://tile.openstreetmap.org/13/1/2.png')).toEqual(['CacheFirst'])
  })

  it('las pantallas abren sin conexión con index.html, menos las llamadas a la API', () => {
    const navegacion = rutas[0]!.patron as { manejador: string; opciones: { denylist: RegExp[] } }
    expect(navegacion.manejador).toBe('página /index.html')
    expect(navegacion.opciones.denylist.some((r) => r.test('/api/v1/viajes'))).toBe(true)
    expect(navegacion.opciones.denylist.some((r) => r.test('/reservas'))).toBe(false)
  })

  it('HU-13: muestra la notificación con el destino al que lleva', async () => {
    const payload = { tipo: 'ViajeEditado', titulo: 'Cambió tu viaje', mensaje: 'Nueva hora' }
    await disparar('push', { data: { json: () => ({ ...payload, viajeId: 'v1' }) } })

    expect(showNotification).toHaveBeenCalledWith(
      'Cambió tu viaje',
      expect.objectContaining({ body: 'Nueva hora', tag: 'ViajeEditado' }),
    )
    const opciones = showNotification.mock.calls[0]![1] as { data: { url: string } }
    expect(opciones.data.url).toMatch(/^\//)
  })

  it('ignora un push vacío o que no es JSON', async () => {
    await disparar('push', { data: null })
    await disparar('push', {
      data: {
        json: () => {
          throw new SyntaxError('no es JSON')
        },
      },
    })
    expect(showNotification).not.toHaveBeenCalled()
  })

  it('al tocar la notificación sin la app abierta, abre una ventana en su destino', async () => {
    const close = await tocar({ url: '/viajes/v1' })
    expect(close).toHaveBeenCalledTimes(1)
    expect(openWindow).toHaveBeenCalledWith('/viajes/v1')
  })

  it('una notificación sin destino abre el inicio', async () => {
    await tocar(undefined)
    expect(openWindow).toHaveBeenCalledWith('/')
  })

  it('con la app abierta en otra pantalla, reutiliza esa pestaña y la lleva al destino', async () => {
    pestanas = [pestana('/perfil')]
    await tocar({ url: '/viajes/v1' })
    expect(pestanas[0]!.navigate).toHaveBeenCalledWith('/viajes/v1')
    expect(pestanas[0]!.focus).toHaveBeenCalledTimes(1)
    expect(openWindow).not.toHaveBeenCalled()
  })

  it('si la pestaña ya está en el destino, solo la enfoca', async () => {
    pestanas = [pestana('/viajes/v1')]
    await tocar({ url: '/viajes/v1' })
    expect(pestanas[0]!.navigate).not.toHaveBeenCalled()
    expect(pestanas[0]!.focus).toHaveBeenCalledTimes(1)
  })
})
