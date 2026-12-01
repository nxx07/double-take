const visionAssets = new URL("../assets/vision/", import.meta.url);

async function loadTracker() {
  const { FilesetResolver, HandLandmarker } = await import(
    "../assets/vision/vision_bundle.mjs"
  );
  const files = await FilesetResolver.forVisionTasks(new URL("wasm", visionAssets).href);
  return HandLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: new URL("hand_landmarker.task", visionAssets).href },
    runningMode: "VIDEO",
    numHands: 1,
  });
}

function stopStream(stream) {
  for (const track of stream.getTracks()) track.stop();
}

function cameraError(error) {
  switch (error.name) {
    case "NotAllowedError":
    case "SecurityError":
      return "Camera access is off. Allow it in your browser, or drag to play.";
    case "NotFoundError":
      return "No camera found. Drag to play.";
    case "NotReadableError":
      return "Camera unavailable. Close other camera apps, or drag to play.";
    default:
      return "Hand tracking could not start. Try again, or drag to play.";
  }
}

// Use the palm, which stays comparatively still as the fingers curl or extend.
// The middle 56% of the camera view covers the full travel of the control.
function palmPosition(hand) {
  const palmX = (hand[0].x + hand[5].x + hand[9].x + hand[13].x + hand[17].x) / 5;
  return Math.max(0, Math.min(1, (1 - palmX - 0.22) / 0.56));
}

export function createHandControl({ video, onPosition, onStatus }) {
  let active = null;
  let state;

  function report(next, message) {
    if (state === next) return;
    state = next;
    onStatus(next, message);
  }

  function release() {
    const session = active;
    if (!session) return;
    active = null;
    window.removeEventListener("pagehide", stop);
    cancelAnimationFrame(session.frame);
    if (session.stream) stopStream(session.stream);
    video.pause();
    video.srcObject = null;
    session.tracker?.close();
  }

  function stop() {
    release();
    report("off", "Camera off.");
  }

  function fail(session, message) {
    if (active !== session) return;
    release();
    report("error", message);
  }

  function track(session) {
    let previousFrameTime = -1;
    let lastSample = -Infinity;
    let lastSeen = -Infinity;
    let position;

    function tick(now) {
      if (active !== session) return;
      if (video.readyState >= 2 && video.currentTime !== previousFrameTime && now - lastSample >= 60) {
        previousFrameTime = video.currentTime;
        lastSample = now;
        try {
          const hand = session.tracker.detectForVideo(video, now).landmarks[0];
          if (hand) {
            const raw = palmPosition(hand);
            position = now - lastSeen > 350 ? raw : position + 0.55 * (raw - position);
            lastSeen = now;
            report("tracking", "Move your hand left or right.");
            onPosition(position);
          } else if (now - lastSeen > 350) {
            report("searching", "Show one hand to the camera.");
          }
        } catch {
          fail(session, "Hand tracking stopped. Try again, or drag to play.");
          return;
        }
      }
      if (active === session) session.frame = requestAnimationFrame(tick);
    }
    session.frame = requestAnimationFrame(tick);
  }

  async function start() {
    if (active) return;
    const session = { frame: 0, stream: null, tracker: null };
    active = session;
    window.addEventListener("pagehide", stop);
    report("loading", "Starting camera…");
    if (!navigator.mediaDevices?.getUserMedia) {
      fail(session, "Camera needs HTTPS or localhost. Drag to play.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      if (active !== session) {
        stopStream(stream);
        return;
      }
      session.stream = stream;
      stream.getVideoTracks()[0].addEventListener("ended", () => {
        fail(session, "Camera disconnected. Reconnect it, or drag to play.");
      }, { once: true });
      video.muted = true;
      video.playsInline = true;
      video.srcObject = stream;
      await video.play();
      if (active !== session) return;
      const tracker = await loadTracker();
      if (active !== session) {
        tracker.close();
        return;
      }
      session.tracker = tracker;
      report("searching", "Show one hand to the camera.");
      track(session);
    } catch (error) {
      fail(session, cameraError(error));
    }
  }

  return { start, stop };
}
