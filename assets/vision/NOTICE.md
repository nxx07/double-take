# MediaPipe Hand Landmarker

This directory contains the original browser runtime and hand tracking model from
Google's MediaPipe project. The game runs inference locally after the camera is
enabled.

- `vision_bundle.mjs` and `wasm/` come from [@mediapipe/tasks-vision 0.10.32](https://www.npmjs.com/package/@mediapipe/tasks-vision/v/0.10.32), distributed under the [Apache License 2.0](./LICENSE).
- `hand_landmarker.task` is Google's [Hand Landmarker, float16, revision 1](https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task). Google's [model card](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20Hand%20Tracking%20%28Lite_Full%29%20with%20Fairness%20Oct%202021.pdf) identifies the Apache License 2.0 for the palm detector and hand landmark model.
