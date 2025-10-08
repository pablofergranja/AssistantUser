import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// We build static assets and let the Node server serve client/dist.
// No dev proxy is required when running as a single host.
export default defineConfig({
  plugins: [react()],
})
