// The original's large hose: script 3900, eleven 100 ms poses of the tank with
// its hose thrashing and spraying across the page. Its authored offsets are all
// zero and the executable leaves the owner origin open, so the position comes
// from the artwork: the tank drawn into the poses lines up with the resting
// tank only here (docs/audits/firehose-hose.md).
export const hosePlacement = { left: 554, top: 67, width: 453, height: 493 };

export function hosePose(elapsed, { tickMs, frames }) {
  return Math.max(0, Math.min(frames.length - 1, Math.floor(elapsed / tickMs)));
}

export function createFirehoseHose({ layer, manifest, original, restingTank = () => null }) {
  const document = layer.ownerDocument;
  const window = document.defaultView;
  let poses = null;

  function prepare() {
    poses ??= manifest.then(async ({ firehose: { actor } }) => {
      const images = await Promise.all(actor.frames.map(async frame => {
        const image = new window.Image();
        image.src = original(`ui/big-eraser/${actor.sprites[(frame.images[0][0] & 0x7fff)].image}`);
        await image.decode();
        return image;
      }));
      return { ...actor, images };
    });
    // The page still washes without its hose; a later press tries again.
    poses.catch(() => { poses = null; });
    return poses;
  }

  // Holds the last pose until stopped: the source replaces it when the wash
  // completes, not when the poses run out.
  function start() {
    const began = window.performance.now();
    let frame = null, stopped = false, canvas = null, tank = null;
    prepare().then(actor => {
      if (stopped) return;
      canvas = document.createElement('canvas');
      canvas.className = 'firehose-hose';
      canvas.width = hosePlacement.width;
      canvas.height = hosePlacement.height;
      canvas.setAttribute('aria-hidden', 'true');
      const context = canvas.getContext('2d');
      let shown = -1;
      const draw = () => {
        const pose = hosePose(window.performance.now() - began, actor);
        if (pose !== shown) {
          shown = pose;
          context.clearRect(0, 0, canvas.width, canvas.height);
          context.drawImage(actor.images[pose], 0, 0);
          canvas.dataset.pose = String(pose);
        }
        if (pose < actor.frames.length - 1) frame = window.requestAnimationFrame(draw);
      };
      draw();
      layer.append(canvas);
      tank = restingTank();
      if (tank) tank.style.visibility = 'hidden';
    }, () => {});
    return function stop() {
      if (stopped) return;
      stopped = true;
      if (frame !== null) window.cancelAnimationFrame(frame);
      canvas?.remove();
      if (tank) tank.style.visibility = '';
    };
  }

  return { prepare: () => prepare().catch(() => {}), start };
}
