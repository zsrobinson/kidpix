// Finger and Pencil dragging from a library tray to the page. HTML drag and
// drop needs a long press on iPad and never starts in some browsers; a mouse
// keeps the browser's own drag.
const threshold = 8;

export function attachLibraryDrag({ library, surface, owner, itemFor, sizeFor, onDrop }) {
  const document = library.ownerDocument;
  const window = document.defaultView;
  let drag = null;
  let swallowClick = false;

  const over = event => {
    const box = surface.getBoundingClientRect();
    return event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
  };

  function draw(event) {
    const { ghost, tileSize, item } = drag;
    const inside = over(event);
    const size = inside ? sizeFor(item) : null;
    const scale = surface.getBoundingClientRect().width / 720;
    const width = size ? size.width * scale : tileSize, height = size ? size.height * scale : tileSize;
    ghost.classList.toggle('is-over-page', inside);
    ghost.style.width = `${width}px`;
    ghost.style.height = `${height}px`;
    ghost.style.transform = `translate(${event.clientX - width / 2}px, ${event.clientY - height / 2}px)`;
  }

  function finish(event, dropped) {
    if (!drag || event && event.pointerId !== drag.pointerId) return;
    const { tile, item, ghost, pointerId, draggable } = drag;
    drag = null;
    tile.draggable = draggable;
    if (!ghost) return;
    ghost.remove();
    owner.release(tile, pointerId);
    if (dropped && over(event)) onDrop(item, event);
  }

  library.addEventListener('pointerdown', event => {
    swallowClick = false;
    if (event.pointerType === 'mouse' || event.button !== 0 || drag) return;
    const tile = event.target.closest('[data-asset]');
    const item = tile && itemFor(tile);
    if (!item?.src) return;
    // Stop iPadOS lifting its own copy of the tile after a long press.
    drag = { pointerId: event.pointerId, tile, item, x: event.clientX, y: event.clientY, ghost: null, draggable: tile.draggable };
    tile.draggable = false;
    // The tray shows a small square thumbnail; carry the artwork that lands.
    if (item.mediaType === 'video' || !/\.(png|jpe?g|gif|webp|svg)$/i.test(item.src)) return;
    const started = drag, art = new window.Image();
    art.src = item.src;
    art.decode().then(() => {
      started.art = art.src;
      if (drag === started && started.ghost?.src) started.ghost.src = art.src;
    }, () => {});
  });

  window.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    if (!drag.ghost) {
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < threshold) return;
      if (!drag.tile.isConnected || !owner.claim(event, drag.tile)) { finish(event, false); return; }
      try { drag.tile.setPointerCapture(event.pointerId); } catch { /* The contact already ended. */ }
      const art = drag.tile.querySelector('img');
      const ghost = document.createElement(art ? 'img' : 'span');
      ghost.className = 'library-ghost';
      if (art) { ghost.src = drag.art || drag.item.thumbnail || art.src; ghost.alt = ''; } else ghost.textContent = '♫';
      ghost.setAttribute('aria-hidden', 'true');
      document.body.append(ghost);
      drag.ghost = ghost;
      drag.tileSize = drag.tile.getBoundingClientRect().height;
      swallowClick = true;
    }
    event.preventDefault();
    draw(event);
  }, { passive: false });
  window.addEventListener('pointerup', event => finish(event, true));
  window.addEventListener('pointercancel', event => finish(event, false));
  library.addEventListener('lostpointercapture', event => { if (drag?.ghost) finish(event, false); });
  for (const type of ['blur', 'pagehide']) window.addEventListener(type, () => finish(null, false));
  // The release also produces a click on the tile it started from.
  library.addEventListener('click', event => {
    if (!swallowClick || event.detail === 0) return;
    swallowClick = false;
    event.preventDefault();
    event.stopPropagation();
  }, { capture: true });
}
