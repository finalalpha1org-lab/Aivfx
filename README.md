# AI VFX Studio — Web-only

Browser app: no backend server, Python worker, API key, or paid API is required to open the editor. It uses browser APIs, WebAssembly/WebGPU-capable libraries, and local model downloads. Internet is still needed for some models and optional community generation demos. Processing speed and support depend on device/browser.

## What runs in the browser

- Image background removal via `@imgly/background-removal`.
- Video person segmentation via MediaPipe Tasks (downloaded model; person-focused, not arbitrary-object roto).
- Canvas VFX, chroma key, reframe, relight passes, and WebM recording.
- Image workflow execution in Canvas: background removal, VFX, relight, reframe.
- Voiceover with Kokoro via Transformers.js (first-use model download; no Sinhala voice).
- Text-to-video attempts community Hugging Face Spaces; shared queue/endpoints can fail or change and are not guaranteed unlimited free compute.

## Limitations

SwitchX-quality arbitrary-object video tracking and temporal generative removal, true HDR mastering, depth-based 3D relight and AI super-resolution are not finished. The browser-only path is constrained by browser memory, WebGPU/WASM support, battery, thermal limits, and model download size. The existing local push-pull fill is not semantic AI inpainting. No browser deployment can guarantee a consistent frame rate or professional result across phones and computers without testing the target devices and clips.

## Run and build

```bash
npm install
npm run dev
npm run build
```
