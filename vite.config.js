import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'node:fs'
import path from 'node:path'

const visionWasmDir = path.resolve('node_modules/@mediapipe/tasks-vision/wasm')
// The default FilesetResolver variant uses the classic loader pair only.
const visionWasmFiles = ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']
const visionAssets = {
  name: 'serve-mediapipe-wasm',
  configureServer(server) {
    server.middlewares.use('/mediapipe/wasm', (req, res, next) => {
      const name = decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\/+/, '')
      if (!visionWasmFiles.includes(name)) return next()
      const file = path.join(visionWasmDir, name)
      if (!fs.existsSync(file)) return next()
      res.setHeader('Content-Type', name.endsWith('.wasm') ? 'application/wasm' : 'text/javascript')
      fs.createReadStream(file).pipe(res)
    })
  },
  generateBundle() {
    for (const file of visionWasmFiles) {
      const sourcePath = path.join(visionWasmDir, file)
      if (fs.existsSync(sourcePath)) this.emitFile({ type: 'asset', fileName: `mediapipe/wasm/${file}`, source: fs.readFileSync(sourcePath) })
    }
  },
}

export default defineConfig({
  plugins: [react(), visionAssets],
  server: { host: '0.0.0.0', port: 5173, allowedHosts: true },
  preview: { host: '0.0.0.0', port: 5173, allowedHosts: true },
})
