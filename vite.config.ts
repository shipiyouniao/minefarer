import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

/** Keep the default native build and both A/B variants on the same bundler settings. */
export default defineConfig(({ mode }) => {
  const benchmark = mode === 'ab-native' || mode === 'ab-legacy'
  const variant = mode === 'ab-legacy' ? 'legacy' : 'native'
  const entry = variant === 'legacy' ? '/src/main.ts' : '/.bench/ab/native/app/main.js'

  return {
    base: '/minefarer/',
    server: { host: '127.0.0.1', port: 5173, strictPort: true },
    resolve: {
      alias: {
        // The headless terrain checks load compiled files. Each browser build must
        // resolve those very same imports from its own compiler output.
        ...Object.fromEntries(
          ['wild-country', 'escarpments'].map((name) => [
            `../../.native/app/game/${name}.js`,
            fileURLToPath(
              new URL(
                variant === 'legacy'
                  ? `./src/game/${name}.ts`
                  : benchmark
                    ? `./.bench/ab/native/app/game/${name}.js`
                    : `./.native/app/game/${name}.js`,
                import.meta.url,
              ),
            ),
          ]),
        ),
        '@minefarer/field': fileURLToPath(new URL('./rendering/field.mjs', import.meta.url)),
      },
    },
    optimizeDeps: { entries: ['index.html'] },
    preview: { host: '127.0.0.1', port: 4173, strictPort: true },
    cacheDir: benchmark ? `.bench/ab/cache-${variant}` : 'node_modules/.vite',
    build: {
      target: 'es2023',
      outDir: benchmark ? `.bench/ab/${variant}/dist` : 'dist',
      emptyOutDir: true,
    },
    plugins: [
      {
        name: 'project-pages-boundary',
        configResolved(config) {
          if (
            config.command === 'build' &&
            !['/minefarer/', '/minefarer/dev/'].includes(config.base)
          ) {
            throw new Error('Minefarer builds must stay under /minefarer/ or /minefarer/dev/')
          }
        },
      },
      tailwindcss(),
      ...(benchmark
        ? [
            {
              name: 'ab-application-entry',
              transformIndexHtml: {
                order: 'pre',
                /** Switch only the entry module; both variants retain identical HTML/assets. */
                handler(html: string) {
                  return html.replace('/.native/app/main.js', entry)
                },
              },
            },
          ]
        : []),
    ],
  }
})
