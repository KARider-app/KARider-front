import { fileURLToPath } from 'node:url'
import { mergeConfig, defineConfig, configDefaults } from 'vitest/config'
import viteConfig from './vite.config.ts'

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      exclude: [...configDefaults.exclude, 'e2e/**'],
      root: fileURLToPath(new URL('./', import.meta.url)),
      // Las pruebas no dependen de un .env local (que no se sube al repo)
      // Cobertura en formato LCOV para SonarQube Cloud (npm run test:coverage)
      coverage: {
        provider: 'v8',
        reporter: ['text-summary', 'lcov'],
        // deploy/: el servidor de producción también se mide (Sonar lo analiza como código fuente).
        include: ['src/**/*.{ts,vue}', 'deploy/**/*.js'],
        // Arranque/bootstrap sin lógica propia que probar (mismo criterio que sonar-project.properties):
        // - sw.ts: solo corre en un ServiceWorkerGlobalScope real; su lógica vive en push.ts, ya probada.
        // - main.ts y deploy/server.js: crean la app/el servidor real y lo montan/escuchan al importarse.
        // - router/index.ts: tabla de rutas declarativa; cada entrada es un import() perezoso que
        //   nunca se invoca en pruebas unitarias (montan la vista directamente). La lógica real de
        //   enrutamiento vive en guards.ts, que sí tiene cobertura completa.
        exclude: [
          'src/**/__tests__/**',
          'src/sw.ts',
          'src/app/main.ts',
          'src/app/router/index.ts',
          'deploy/server.js',
        ],
      },
      env: {
        VITE_API_BASE_URL: 'http://localhost:5014',
        VITE_DOMINIO_INSTITUCIONAL: 'uttt.edu.mx',
        VITE_ZONA_HORARIA: 'America/Mexico_City',
      },
    },
  }),
)
