import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'

// Cache only Korean font ranges used by the game, in WOFF2 format.
export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 1050 },
  plugins: [
    {
      name: 'rally-font-ranges',
      enforce: 'pre',
      apply: 'build',
      transform(css, id) {
        if (!id.endsWith('/@fontsource/noto-sans-kr/800.css')) return
        const sources = ['index.html', 'src/main.ts', 'src/game.ts']
        const chars = Array.from(
          new Set(sources.flatMap((f) => Array.from(readFileSync(f, 'utf8'), (c) => c.codePointAt(0)!))),
        )
        return css.replace(/@font-face\s*\{[^}]+\}/g, (rule) => {
          const ranges = [...rule.matchAll(/U\+([\da-f]+)(?:-([\da-f]+))?/gi)]
          const used = ranges.some(([, a, b]) =>
            chars.some((n) => n >= parseInt(a, 16) && n <= parseInt(b || a, 16)),
          )
          return used ? rule.replace(/, url\([^)]*\.woff\) format\('woff'\)/g, '') : ''
        })
      },
    },
  ],
})
