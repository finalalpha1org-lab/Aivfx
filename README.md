# AI VFX Studio — Web-only

Browser app: no backend server, Python worker, API key, or paid API is required to open the editor. It uses browser APIs, WebAssembly/WebGPU-capable libraries, and local model downloads. Internet is still needed for some models and optional community generation demos. Processing speed and support depend on device/browser.

## What runs in the browser

- Image background removal via `@imgly/background-removal`.
- Video person segmentation via MediaPipe Tasks (downloaded model; person-focused) and browser-local template tracking.
- Mask-guided MI-GAN image inpainting runs locally in the browser. Frame Sequence Lab can apply it to tracked crops frame-by-frame and package PNGs/WebM; temporal consistency still depends on tracking and can flicker.
- External matte import/compositing: bring in a separately generated grayscale alpha video and composite it over a background in the browser (interop only; no CorridorKey code/weights included). Its upstream project requires CUDA/PyTorch/FFmpeg and multi-GB weights; its custom license adds restrictions beyond a standard permissive open-source license. Review upstream terms before redistribution/integration.
- Canvas VFX, chroma key, reframe, relight passes, depth-based 2.5D relighting, and WebM recording.
- Optional local Depth Anything V2 estimation and Swin2SR x2 image super-resolution in the Local AI tab.
- Image workflow execution in Canvas: background removal, VFX, relight, reframe.
- Voiceover with Kokoro via Transformers.js (first-use model download; no Sinhala voice).
- Text-to-video attempts community Hugging Face Spaces; shared queue/endpoints can fail or change and are not guaranteed unlimited free compute.

## Limitations

The editor has browser-local template tracking plus per-frame MI-GAN inpainting, experimental depth-driven 2.5D relight, and Swin2SR upscaling. The inpainting is semantic for each masked still/crop, but the video workflow does not use a temporally trained inpainting model; expect tracking drift and flicker. It is not validated SwitchX-quality. True HDR mastering and physically accurate 3D relighting remain unimplemented. Models download at first use; test with real footage before relying on results.

## License

This project is licensed under **GNU GPL-3.0-only** to permit integrating/adapting GPL-3.0 browser inpainting code. Preserve `LICENSE.md` and `THIRD_PARTY_NOTICES.md` in redistributions. Third-party model weights retain their own licenses.

## Run and build

```bash
npm install
npm run dev
npm run build
```
