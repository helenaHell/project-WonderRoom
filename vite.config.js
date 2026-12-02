import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Les fichiers statiques (fbx, glb, favicon) sont dans src/public.
  publicDir: 'src/public',
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
})
