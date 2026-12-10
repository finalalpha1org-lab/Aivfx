# AI VFX Studio

Free/open-source browser-based VFX tools. No user API keys. Some optional hosted community spaces or first-run model downloads need an internet connection; compute and availability for hosted demos are not guaranteed.

## Features

- Text-to-image and image-to-image via Pollinations.ai (remote service; availability, terms and model routing can change).
- Background removal on images via `@imgly/background-removal` in-browser.
- Canvas effects, relight passes, chroma key, reframe and WebM recording.
- Voiceover via Kokoro 82M using Transformers.js. First run downloads model files; availability depends on browser memory and model hosting. Kokoro does not provide Sinhala voices.
- Text-to-video tries community Hugging Face Spaces for Wan/LTX. These are shared, changeable demo endpoints: generation may be unavailable, queued, or fail; this is not guaranteed free unlimited GPU access.
- Manual brush masks with local push-pull diffusion, blur concealment and pixelation. Push-pull is not semantic AI inpainting.

## Important limitations

This browser prototype does not yet provide robust automatic video segmentation or Switch X-style arbitrary object tracking/removal across frames. Chroma key works for solid-color screen footage; manual mask/fill currently applies to a still frame. Reframe and relight passes apply during canvas playback/export. These are not substitutes for a full desktop compositor or GPU video-AI pipeline.

## Run locally

```bash
npm install
npm run dev
```

### Optional local video worker

For local frame-by-frame video jobs, install FFmpeg and the Python worker dependencies from `backend/README.md`, then run `npm run worker` in another terminal. It performs person/background cutout (IS-Net via rembg) and a manual-box CSRT tracking + classical inpaint baseline. It is not yet a replacement for SwitchX-quality neural tracking and temporal generative fill. No cloud API or API key is used; model files download on first use. The browser-only app remains usable without the worker.

## Build

```bash
npm run build
```
