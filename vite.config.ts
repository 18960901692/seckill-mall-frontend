import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    proxy: {
      // 关键：后端用 Spring Session Cookie 认证，不是 JWT。
      // 开发期把 /api 代理到 8080，浏览器看到的是同源请求，Cookie 自动携带，
      // 无需后端配 CORS；生产环境用 Nginx 同域反代同理。
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
})
