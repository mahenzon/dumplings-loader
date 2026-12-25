// Coalesce live edits into the next animation frame. A static loader still
// needs to paint edits, including ones made immediately before pause().
export function createPlayback(draw, scheduler = window) {
  let frameId = null;
  let lastTime;
  let dirty = false;

  const frame = (time) => {
    const id = frameId;
    if (id === null) return;
    const dt = lastTime == null ? 0.016 : Math.min(0.05, (time - lastTime) / 1000);
    lastTime = time;
    dirty = false;
    draw(dt);
    // A Three.js render callback may have stopped or restarted playback.
    if (frameId === id) frameId = scheduler.requestAnimationFrame(frame);
  };

  return {
    start() {
      if (frameId !== null) return;
      lastTime = undefined;
      frameId = scheduler.requestAnimationFrame(frame);
    },
    stop({ discard = false } = {}) {
      if (frameId === null) return;
      scheduler.cancelAnimationFrame(frameId);
      frameId = null;
      const needsPaint = dirty && !discard;
      dirty = false;
      if (needsPaint) draw(0);
    },
    invalidate() {
      if (frameId === null) draw(0);
      else dirty = true;
    },
  };
}
