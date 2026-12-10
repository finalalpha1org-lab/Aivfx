# Open-source browser-tool audit

Reviewed 10 December 2026 for relevance to the web-only AIVFX goal. A repository's source-code license does not automatically license its downloaded model weights or hosted inference service; check both before copying code or shipping weights.

## Good no-install browser companions

| Project | Useful for | Code / model terms | Run mode and caveats |
|---|---|---|---|
| [sam-ui](https://github.com/VolksRat71/sam-ui) · [browser demo](https://volksrat71.github.io/sam-ui/) | Prompt/click-based video object masks, tracking, correction and matte export | Project states Apache-2.0; SAM 2.1 is Apache-2.0. Optional SAM 3 is under Meta's separate SAM license. | Browser demo runs SAM 2.1 tiny with WebGPU and keeps video in-browser. The separate full-model desktop app has platform/hardware requirements. Best identified roto companion. |
| [PixSmith](https://github.com/woodti/pixsmith) · [browser demo](https://woodti.github.io/pixsmith/) | Image cutout, object removal, x2/x4 upscaling | App MIT. README lists model terms individually: MODNet Apache-2.0, IS-Net Apache-2.0, BiRefNet MIT, MI-GAN MIT, Real-ESRGAN BSD-3-Clause. | Browser WebGPU/WASM, no account/backend per project docs; model files download/cache. Primarily still-image tools. |
| [Inpaint Web](https://github.com/lxfater/inpaint-web) · [demo](https://inpaintweb.lxfater.com/) | Still-image inpainting and super-resolution | App GPL-3.0; cited MI-GAN model is MIT. | Browser WebGPU/WASM. Image editor, not a temporal video-inpainting engine. Linking externally avoids importing GPL code; copying/adapting requires complying with GPL-3.0. |
| [Virtual Light](https://github.com/biaobiao2233/virtual-light) · [demo](https://biaobiao.space/lab/relight/) | Depth-aware 2.5D relighting | Project MIT; its third-party notices identify DepthART model bundles as Apache-2.0. | Browser WebGPU, local image/camera inference. Estimates relative depth and approximates normals/shadows; not physical 3D reconstruction or HDR mastering. |

The SAM Roto, PixSmith, Inpaint Web and Virtual Light links are available in **Tools → VFX Tools**. The first, second and fourth remain separate projects/sites. The MI-GAN browser inpainting adapter has now been adapted into AIVFX under GPL-3.0; the upstream model is still fetched at runtime and is not stored in this repository.

## Relevant but not safe to bundle blindly

- [CorridorKey 2.0](https://github.com/nikopueringer/CorridorKey2.0): excellent chroma-key/foreground-matte candidate. Upstream has a custom Corridor Key License with restrictions on redistribution, competing products and commercial software integration; it is not a standard permissive FOSS license. It requires CUDA/PyTorch/FFmpeg and multi-GB weights. The app offers external matte import/compositing instead of bundling its code.
- [Lumina](https://github.com/zaitrarrio/lumina): experimental browser-native AnimateDiff-Lightning/SD 1.5 ONNX video-generation project. The repository did not declare a license in the GitHub repository metadata during this review; its README describes real-model WebGPU validation and multi-GB setup as incomplete. Do not redistribute or ship it until the code and all model licenses are confirmed and the model/runtime is validated.
- [Arya](https://github.com/rubix-labs-hq/arya): MIT video-editor source with a browser editor, but hosted/browser feature and export limits differ from its native builds; it is not evidence that true HDR mastering is available in this app's web deployment.

## Already in AIVFX

- Transformers.js browser-local Depth Anything V2, Swin2SR x2, MusicGen small, Kokoro and Supertonic paths.
- MediaPipe person segmentation, browser-local template tracking, per-frame PNG pass export, and image-model crop-fill workflow.

## Not found as a drop-in, verified browser package

In this review, no maintainable, clearly licensed, validated browser-only drop-in was confirmed for SwitchX-grade temporal generative video inpainting, production true-HDR mastering, or fully local high-quality text-to-video. These need additional model/license/runtime validation; a demo listing alone is not sufficient evidence.
