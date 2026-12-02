import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useAuthStore } from '@/features/auth/application/useAuthStore'
import { usuario } from '@/__tests__/apoyo/montaje'
import App from '../App.vue'

const Vacia = { template: '<div />' }

// Todas las rutas con nombre de la app, para que los RouterLink de TopNav/BottomNav resuelvan
// sin advertencias (igual que el router de pruebas de apoyo/montaje.ts).
const NOMBRES = [
  ['/', 'inicio'],
  ['/login', 'login'],
  ['/registro', 'registro'],
  ['/verificar-correo', 'verificar'],
  ['/recuperar-contrasena', 'recuperar'],
  ['/publicar', 'publicar-1'],
  ['/publicar/gastos', 'publicar-2'],
  ['/viajes', 'buscar'],
  ['/viajes/:id', 'viaje'],
  ['/viajes/:id/editar', 'viaje-editar'],
  ['/reservas', 'mis-reservas'],
  ['/reservas/:id/mapa', 'mapa-reserva'],
  ['/perfil', 'perfil'],
] as const

function router() {
  return createRouter({
    history: createMemoryHistory(),
    routes: NOMBRES.map(([path, name]) => ({ path, name, component: Vacia })),
  })
}

describe('App', () => {
  let wrapper: ReturnType<typeof mount> | undefined

  afterEach(() => {
    wrapper?.unmount()
    wrapper = undefined
    document.body.innerHTML = ''
  })

  it('al expirar la sesión, la cierra localmente y vuelve al login conservando la ruta', async () => {
    setActivePinia(createPinia())
    const auth = useAuthStore()
    auth.usuario = usuario('Pasajero')
    const r = router()
    await r.push('/viajes')
    await r.isReady()

    wrapper = mount(App, { global: { plugins: [r] }, attachTo: document.body })
    await flushPromises()
    expect(auth.autenticado).toBe(true)

    window.dispatchEvent(new Event('karider:sesion-expirada'))
    await flushPromises()

    expect(auth.autenticado).toBe(false)
    expect(r.currentRoute.value.name).toBe('login')
    expect(r.currentRoute.value.query.volver).toBe('/viajes')
  })

  it('al salir, cierra la sesión en el servidor y vuelve a Inicio', async () => {
    setActivePinia(createPinia())
    const auth = useAuthStore()
    auth.usuario = usuario('Pasajero')
    const r = router()
    await r.push('/viajes')
    await r.isReady()

    wrapper = mount(App, { global: { plugins: [r] }, attachTo: document.body })
    await flushPromises()

    const botonSalir = wrapper.findAll('button').find((b) => b.text().includes('Salir'))
    await botonSalir!.trigger('click')
    await flushPromises()

    expect(auth.autenticado).toBe(false)
    expect(r.currentRoute.value.name).toBe('inicio')
  })

  describe('al desmontar', () => {
    it('deja de escuchar el evento de sesión expirada', async () => {
      setActivePinia(createPinia())
      const auth = useAuthStore()
      auth.usuario = usuario('Pasajero')
      const r = router()
      await r.push('/viajes')
      await r.isReady()

      wrapper = mount(App, { global: { plugins: [r] }, attachTo: document.body })
      await flushPromises()
      wrapper.unmount()
      wrapper = undefined

      window.dispatchEvent(new Event('karider:sesion-expirada'))
      await flushPromises()

      // Sin el listener activo, cerrar sesión no debió dispararse.
      expect(auth.autenticado).toBe(true)
    })
  })
})
