# AIVFX optional local worker (free, no API key)

This is an opt-in local processing service; the React app remains usable without it. It runs on the same computer as the browser and never uploads media to a hosted AI service. First person-segmentation run downloads the open IS-Net model to the local rembg cache.

## Install

Python 3.10–3.12 recommended; install FFmpeg separately and make sure `ffmpeg` is on PATH.

```bash
cd backend
python -m venv .venv
# Windows: .venv\\Scripts\\activate
# macOS/Linux: source .venv/bin/activate
python -m pip install -r requirements.txt
python -m uvicorn app:app --host 127.0.0.1 --port 8000
```

The service binds to loopback by default in these instructions. Do not expose it to a public network without adding authentication, CSRF protection, quotas and an explicit threat review. Vite proxies `/api/local` to this worker during local development.

## Current implemented jobs

- **Person/background cutout:** IS-Net via rembg, frame-by-frame with a chosen solid replacement background, then H.264 encode and original audio remux where FFmpeg supports it. This exports a composited MP4, not an alpha-channel master. This is best treated as a first-pass roto; inspect hair, motion blur, fast motion and occlusions.
- **Manual object tracking/removal:** OpenCV CSRT tracker initialized from a frame-0 rectangle, then per-frame OpenCV Telea inpainting. It is a useful baseline for small objects against locally smooth backgrounds, not SwitchX-quality temporal generative fill. Tracking loss leaves the source frame intact rather than guessing. If FFmpeg is installed, original audio is remuxed.

Limits are intentionally conservative: 1 GiB upload, 120-second clip, one concurrent worker, 4K maximum for segmentation. Jobs are in-memory and local temporary files remain in `backend/work`; delete them when no longer needed. This is not yet a hardened multi-user production service.

## Quality gate before calling production-ready

Benchmark representative clips (hair, motion blur, occlusions, camera movement, textured backgrounds) at 720p and 1080p. Validate job cleanup, audio sync, codec support, model license/version pinning, hardware acceleration, cancellation, recovery and output metadata. Arbitrary-object temporal inpainting, true HDR mastering, depth relight and neural super-resolution still need dedicated model integrations and acceptance tests; this worker does not claim those are complete.
