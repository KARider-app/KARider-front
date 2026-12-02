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
        exclude: ['src/**/__tests__/**'],
        // T-14: todo el código tiene prueba; si algo queda sin cubrir, el CI falla aquí mismo.
        thresholds: { 100: true },
      },
      env: {
        VITE_API_BASE_URL: 'http://localhost:5014',
        VITE_DOMINIO_INSTITUCIONAL: 'uttt.edu.mx',
        VITE_ZONA_HORARIA: 'America/Mexico_City',
      },
    },
  }),
)
