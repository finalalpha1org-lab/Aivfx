# ✨ AI VFX — Free & Open-Source AI Studio

A complete AI VFX web app built **100% with free, open-source AI tools** — no API keys, no subscriptions, no cost.

## Features

| Tool | What it does | Powered by |
|------|--------------|------------|
| 🎨 **Create** | Text → Image generation | Pollinations.ai (FLUX open model) |
| 🪄 **Transform** | Image → Image editing / style transfer | Pollinations.ai (Kontext) |
| ✂️ **BG Remove** | Background removal, transparent PNG | @imgly/background-removal (local) |
| ✨ **VFX Effects** | 18 effects — glitch, neon, VHS, hologram, fire, lightning, thermal, sketch… | Canvas VFX engine (custom) |
| 🎬 **Video Studio** | Animate images & record WebM video | Canvas + MediaRecorder |
| 🖼️ **Gallery** | All your creations in one place | In-browser |

## Free & Open-Source Stack

- **Image AI:** [Pollinations.ai](https://pollinations.ai) — FLUX (open weights), free, no key required
- **Background removal:** [@imgly/background-removal](https://github.com/imgly/background-removal-js) — MIT, runs locally
- **Effects engine:** custom Canvas 2D code — MIT
- **Frontend:** React + Vite + Tailwind CSS

## Run locally

```bash
npm install
npm run dev      # http://localhost:5173
```

## Build

```bash
npm run build
```

## License

MIT — free for personal & commercial use.
