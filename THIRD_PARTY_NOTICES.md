# Third-party notices

## Inpaint Web / MI-GAN-derived browser inpainting workflow

AIVFX's local MI-GAN inference adapter and mask preprocessing are adapted from the browser workflow in [lxfater/inpaint-web](https://github.com/lxfater/inpaint-web), Copyright (c) lxfater and contributors. Upstream is licensed under GNU GPL version 3; its copyright/license notices and source are available at that repository. Adapted AIVFX code is also distributed under GPL-3.0. See `LICENSE.md`.

The ONNX weights are downloaded at runtime from [andraniksargsyan/migan](https://huggingface.co/andraniksargsyan/migan), based on [Picsart-AI-Research/MI-GAN](https://github.com/Picsart-AI-Research/MI-GAN). The MI-GAN source project states MIT licensing; users should review the exact model card/weight terms before redistribution. No model weights are stored in this repository.

## Other bundled/open-model components

- `@mediapipe/tasks-vision`: Apache-2.0. Its runtime WASM files are emitted from the installed package during the Vite build; notices/license are available in the npm package.
- `@huggingface/transformers`: Apache-2.0. Third-party model weights used through it retain their individual licenses and are downloaded from their publishers at runtime.
- `onnxruntime-web`: MIT. See its installed package notices.
- JSZip: MIT. See its installed package license.

AIVFX is offered under GPL-3.0. Each upstream model's terms remain distinct from the application source license.
