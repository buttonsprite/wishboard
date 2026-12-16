import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
export default defineConfig({
  plugins: [viteSingleFile()],
  esbuild: { jsx: 'automatic', legalComments: 'eof' },
  build: { target: 'es2022', outDir: 'dist', reportCompressedSize: true },
})
