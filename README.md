# AI VFX Studio — Web-only

Browser app: no backend server, Python worker, API key, or paid API is required to open the editor. It uses browser APIs, WebAssembly/WebGPU-capable libraries, and local model downloads. Internet is still needed for some models and optional community generation demos. Processing speed and support depend on device/browser.

## What runs in the browser

- Image background removal via `@imgly/background-removal`.
- Video person segmentation via MediaPipe Tasks (downloaded model; person-focused) and browser-local template tracking with approximate temporal patch inpainting for a clicked video object.
- External matte import/compositing: bring in a separately generated grayscale alpha video and composite it over a background in the browser (interop only; no CorridorKey code/weights included). Its upstream project requires CUDA/PyTorch/FFmpeg and multi-GB weights; its custom license adds restrictions beyond a standard permissive open-source license. Review upstream terms before redistribution/integration.
- Canvas VFX, chroma key, reframe, relight passes, depth-based 2.5D relighting, and WebM recording.
- Optional local Depth Anything V2 estimation and Swin2SR x2 image super-resolution in the Local AI tab.
- Image workflow execution in Canvas: background removal, VFX, relight, reframe.
- Voiceover with Kokoro via Transformers.js (first-use model download; no Sinhala voice).
- Text-to-video attempts community Hugging Face Spaces; shared queue/endpoints can fail or change and are not guaranteed unlimited free compute.

## Limitations

The editor now has browser-local template tracking with approximate temporal patch inpainting, an experimental depth-driven 2.5D relight, and a Swin2SR super-resolution model option. These are first implementations, not validated SwitchX-quality object removal, physically accurate 3D relighting, or studio-grade restoration. True HDR mastering and semantic video inpainting are still not implemented. Model weights download at first use and performance/quality need testing with real footage and browsers.

## Run and build

```bash
npm install
npm run dev
npm run build
```
