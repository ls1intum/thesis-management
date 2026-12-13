import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { visualizer } from 'rollup-plugin-visualizer'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))

// Replaces the build timestamp placeholder in index.html so that browsers fetch a fresh
// runtime-env.js after every deployment (the file is generated at container start).
const runtimeEnvCacheBuster = (): Plugin => ({
  name: 'runtime-env-cache-buster',
  transformIndexHtml: (html) => html.replace('__BUILD_TIMESTAMP__', String(Date.now())),
})

export default defineConfig(({ command, mode }) => {
  const isDev = command === 'serve'
  // Read the plain (unprefixed) variables from the shell and from optional .env files.
  const env = { ...loadEnv(mode, here, ''), ...process.env }

  // Values baked into the bundle at build time. Each one can be overridden at container start
  // through runtime-env.js (see src/core/config/global.ts and public/generate-runtime-env.js).
  const buildTimeEnv = {
    SERVER_HOST: env.SERVER_HOST,
    // Default AI features on in dev so `pnpm dev` mirrors the server's `dev` profile
    // (application-dev.yml sets thesis-management.ai.enabled=true). An explicit env var
    // still wins, so it can be turned off locally. Prod builds leave it undefined and
    // rely on the runtime-env.js value injected in the container.
    AI_FEATURES_ENABLED: env.AI_FEATURES_ENABLED ?? (isDev ? 'true' : undefined),
    KEYCLOAK_HOST: env.KEYCLOAK_HOST,
    KEYCLOAK_REALM_NAME: env.KEYCLOAK_REALM_NAME,
    KEYCLOAK_CLIENT_ID: env.KEYCLOAK_CLIENT_ID,
  }

  return {
    plugins: [
      react(),
      runtimeEnvCacheBuster(),
      env.BUNDLE_SIZE === 'true' &&
        visualizer({ filename: 'build/bundle-stats.html', gzipSize: true, open: !env.CI }),
    ],
    define: {
      __BUILD_TIME_ENV__: JSON.stringify(buildTimeEnv),
    },
    resolve: {
      alias: {
        '@': path.resolve(here, 'src'),
      },
    },
    server: {
      port: 3100,
      strictPort: true,
    },
    preview: {
      port: 3100,
      strictPort: true,
    },
    build: {
      outDir: 'build',
      // The vendors chunk (~1.9 MB minified, ~590 kB gzip) is intentionally one cached file.
      chunkSizeWarningLimit: 2048,
      rolldownOptions: {
        output: {
          // Keep third-party code in its own long-lived chunk, so a deployment that only
          // changes application code does not invalidate the cached libraries.
          codeSplitting: {
            groups: [{ name: 'vendors', test: /[\\/]node_modules[\\/]/ }],
          },
        },
      },
    },
  }
})
