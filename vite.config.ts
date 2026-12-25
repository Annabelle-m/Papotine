import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// assetsInlineLimit 0 : aucun fichier glissé en data:, la politique de sécurité (CSP) les refuse
export default defineConfig({ plugins: [react()], build: { assetsInlineLimit: 0, sourcemap: false } })
