import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl' // 1. Import the plugin

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    basicSsl() // 2. Add the plugin
  ],
  server: {
    host: true, // 3. This enables --host
    https: true,  // 4. This enables https
    proxy: {
      '/socket.io': {
        target: 'https://localhost:5000',
        ws: true,
        secure: false
      },
      '/theme': {
        target: 'https://localhost:5000',
        changeOrigin: true,
        secure: false
      },
      '/merchandise': {
        target: 'https://localhost:5000',
        changeOrigin: true,
        secure: false,
        bypass: function (req, res, proxyOptions) {
          if (req.headers.accept && req.headers.accept.indexOf('html') !== -1) {
            return '/index.html';
          }
        }
      },
      '/memes': {
        target: 'https://localhost:5000',
        changeOrigin: true,
        secure: false,
        bypass: function (req, res, proxyOptions) {
          if (req.headers.accept && req.headers.accept.indexOf('html') !== -1) {
            return '/index.html';
          }
        }
      },
      '/points': {
        target: 'https://localhost:5000',
        changeOrigin: true,
        secure: false
      }
    }
  }
})