import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ApiError } from '@/core/http/apiError'
import { apiClient } from '@/core/http/apiClient'
import LoginView from '../LoginView.vue'

const Vacia = { template: '<div />' }

function crearRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'inicio', component: Vacia },
      { path: '/login', name: 'login', component: LoginView },
      { path: '/registro', name: 'registro', component: Vacia },
      { path: '/verificar-correo', name: 'verificar', component: Vacia },
      { path: '/recuperar-contrasena', name: 'recuperar', component: Vacia },
      { path: '/protegida', name: 'protegida', component: Vacia },
    ],
  })
}

async function enviarLogin(wrapper: ReturnType<typeof mount>) {
  await wrapper.get('input[type="email"]').setValue('carlos.mendoza@uttt.edu.mx')
  await wrapper.get('input[type="email"]').trigger('blur')
  await wrapper.get('input[type="password"]').setValue('Clave-Segura1')
  await wrapper.get('input[type="checkbox"]').setValue(true)
  await wrapper.get('form').trigger('submit')
  await flushPromises()
}

describe('LoginView', () => {
  beforeEach(() => setActivePinia(createPinia()))
  afterEach(() => {
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  it('el campo de contraseña pide la contraseña actual al gestor del navegador', async () => {
    const router = crearRouter()
    await router.push('/login')
    await router.isReady()

    const wrapper = mount(LoginView, { global: { plugins: [router] } })

    const password = wrapper.get('input[type="password"]')
    expect(password.attributes('autocomplete')).toBe('current-password')
  })

  it('al iniciar sesión con éxito, entra a la ruta guardada en "volver"', async () => {
    vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: {
        accessToken: 'a',
        refreshToken: 'b',
        usuario: {
          id: 'u1',
          nombreCompleto: 'Carlos',
          correoInstitucional: 'c@uttt.edu.mx',
          rol: 'Pasajero',
          fotoUrl: null,
        },
      },
    } as never)
    const router = crearRouter()
    await router.push('/login?volver=%2Fprotegida')
    await router.isReady()
    const wrapper = mount(LoginView, { global: { plugins: [router] }, attachTo: document.body })

    await enviarLogin(wrapper)

    expect(router.currentRoute.value.name).toBe('protegida')
  })

  it('ignora un "volver" que apunte fuera de la app (redirección abierta) y entra a Inicio', async () => {
    vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: {
        accessToken: 'a',
        refreshToken: 'b',
        usuario: {
          id: 'u1',
          nombreCompleto: 'Carlos',
          correoInstitucional: 'c@uttt.edu.mx',
          rol: 'Pasajero',
          fotoUrl: null,
        },
      },
    } as never)
    const router = crearRouter()
    await router.push({ path: '/login', query: { volver: 'https://evil.example.com' } })
    await router.isReady()
    const wrapper = mount(LoginView, { global: { plugins: [router] }, attachTo: document.body })

    await enviarLogin(wrapper)

    expect(router.currentRoute.value.name).toBe('inicio')
  })

  it('si el correo no está verificado, redirige a verificar-correo con el correo capturado', async () => {
    vi.spyOn(apiClient, 'post').mockRejectedValue(
      new ApiError(403, 'AUTH_CORREO_NO_VERIFICADO', 'Verifica tu correo.'),
    )
    const router = crearRouter()
    await router.push('/login')
    await router.isReady()
    const wrapper = mount(LoginView, { global: { plugins: [router] }, attachTo: document.body })

    await enviarLogin(wrapper)

    expect(router.currentRoute.value.name).toBe('verificar')
    expect(router.currentRoute.value.query.correo).toBe('carlos.mendoza@uttt.edu.mx')
  })

  it('con demasiados intentos, muestra la cuenta regresiva y desactiva el botón', async () => {
    vi.spyOn(apiClient, 'post').mockRejectedValue(
      new ApiError(429, 'LIMITE_SOLICITUDES_EXCEDIDO', 'Espera un momento.', {}, undefined, 5),
    )
    const router = crearRouter()
    await router.push('/login')
    await router.isReady()
    const wrapper = mount(LoginView, { global: { plugins: [router] }, attachTo: document.body })

    await enviarLogin(wrapper)

    expect(wrapper.text()).toContain('Espera 5 s')
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined()
  })

  it('si la cuenta no es de conductor, ofrece entrar como pasajero y reintenta el login', async () => {
    const post = vi
      .spyOn(apiClient, 'post')
      .mockRejectedValueOnce(new ApiError(403, 'AUTH_ROL_NO_AUTORIZADO', 'No eres conductor.'))
      .mockResolvedValueOnce({
        data: {
          accessToken: 'a',
          refreshToken: 'b',
          usuario: {
            id: 'u1',
            nombreCompleto: 'Carlos',
            correoInstitucional: 'c@uttt.edu.mx',
            rol: 'Pasajero',
            fotoUrl: null,
          },
        },
      } as never)
    const router = crearRouter()
    await router.push('/login')
    await router.isReady()
    const wrapper = mount(LoginView, { global: { plugins: [router] }, attachTo: document.body })
    await wrapper.get('input[type="radio"][value="Conductor"]').setValue()
    await enviarLogin(wrapper)

    expect(wrapper.text()).toContain('Entrar como Pasajero')
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Entrar como Pasajero')!
      .trigger('click')
    await flushPromises()

    expect(post).toHaveBeenCalledTimes(2)
    expect(post.mock.calls[1]?.[1]).toMatchObject({ rol: 'Pasajero' })
    expect(router.currentRoute.value.name).toBe('inicio')
  })

  it('con la cuenta bloqueada, ofrece recuperar la contraseña', async () => {
    vi.spyOn(apiClient, 'post').mockRejectedValue(
      new ApiError(423, 'AUTH_CUENTA_BLOQUEADA', 'Tu cuenta está bloqueada.'),
    )
    const router = crearRouter()
    await router.push('/login')
    await router.isReady()
    const wrapper = mount(LoginView, { global: { plugins: [router] }, attachTo: document.body })

    await enviarLogin(wrapper)

    expect(wrapper.text()).toContain('Tu cuenta está bloqueada.')
    const enlaces = wrapper.findAll('a[href="/recuperar-contrasena"]')
    expect(enlaces.some((a) => a.text() === 'Recuperar mi contraseña')).toBe(true)
  })

  it('con un error genérico, solo muestra el mensaje sin enlaces especiales', async () => {
    vi.spyOn(apiClient, 'post').mockRejectedValue(
      new ApiError(500, 'ERROR_SERVIDOR', 'Ocurrió un problema.'),
    )
    const router = crearRouter()
    await router.push('/login')
    await router.isReady()
    const wrapper = mount(LoginView, { global: { plugins: [router] }, attachTo: document.body })

    await enviarLogin(wrapper)

    expect(wrapper.text()).toContain('Ocurrió un problema.')
    expect(wrapper.text()).not.toContain('Recuperar mi contraseña')
    expect(wrapper.text()).not.toContain('Entrar como Pasajero')
  })

  it('muestra los avisos de correo verificado y contraseña restablecida', async () => {
    const router = crearRouter()
    await router.push('/login?verificado=1&restablecida=1')
    await router.isReady()
    const wrapper = mount(LoginView, { global: { plugins: [router] } })

    expect(wrapper.text()).toContain('Tu correo quedó verificado.')
    expect(wrapper.text()).toContain('Tu contraseña se actualizó.')
  })

  async function abrirLogin(ruta = '/login') {
    const router = crearRouter()
    await router.push(ruta)
    await router.isReady()
    return mount(LoginView, { global: { plugins: [router] }, attachTo: document.body })
  }

  it('llega con el correo ya escrito y solo muestra el aviso que corresponde', async () => {
    const verificado = await abrirLogin('/login?correo=ana%40uttt.edu.mx&verificado=1')
    const correo = verificado.get('input[type="email"]').element as HTMLInputElement
    expect(correo.value).toBe('ana@uttt.edu.mx')
    expect(verificado.text()).toContain('Tu correo quedó verificado.')
    expect(verificado.text()).not.toContain('Tu contraseña se actualizó.')

    const restablecida = await abrirLogin('/login?restablecida=1')
    expect(restablecida.text()).toContain('Tu contraseña se actualizó.')
    expect(restablecida.text()).not.toContain('Tu correo quedó verificado.')
  })

  it('con los campos vacíos muestra los errores en lugar de la ayuda', async () => {
    const wrapper = await abrirLogin()
    expect(wrapper.text()).toContain('Verificación activa')

    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.findAll('[role="alert"]')).toHaveLength(2)
    expect(wrapper.text()).not.toContain('Verificación activa')
  })

  it('si la API limita los intentos sin decir cuánto esperar, espera un minuto', async () => {
    vi.spyOn(apiClient, 'post').mockRejectedValue(
      new ApiError(429, 'LIMITE_SOLICITUDES_EXCEDIDO', 'Demasiados intentos.'),
    )
    const wrapper = await abrirLogin()

    await enviarLogin(wrapper)

    expect(wrapper.get('button[type="submit"]').text()).toContain('Espera 60 s')
  })
})
