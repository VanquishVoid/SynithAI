import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const api = 'http://127.0.0.1:5000'

export default defineConfig({
  plugins: [react()],
  server: {
    // Mail links use a fixed port. Match the API's IPv4 loopback binding.
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: { '/api/': api, '/uploads/': api },
  },
})
