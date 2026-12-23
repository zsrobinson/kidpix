// Stretches a piece of framed art around its corners. CSS border-image does the
// same, but the studio is scaled to fit the window, and at most sizes the
// browser then leaves a hairline between the nine pieces. Joining them on one
// canvas first keeps the frame whole, so border-image is only the first moment.
const density = 2;
const arts = new Map();
const joined = new Map();

function loadArt(url) {
  if (!arts.has(url)) {
    const image = new Image();
    image.src = url;
    arts.set(url, image.decode().then(() => image));
  }
  return arts.get(url);
}

export function sliceSpans(size, natural, edge) {
  return [[0, edge, 0, edge], [edge, natural - 2 * edge, edge, size - 2 * edge], [natural - edge, edge, size - edge, edge]];
}

async function join(url, edgeX, edgeY, width, height) {
  const art = await loadArt(url);
  const canvas = document.createElement('canvas');
  canvas.width = width * density;
  canvas.height = height * density;
  const context = canvas.getContext('2d');
  context.imageSmoothingQuality = 'high';
  const columns = sliceSpans(width, art.naturalWidth, edgeX), rows = edgeY ? sliceSpans(height, art.naturalHeight, edgeY) : [[0, art.naturalHeight, 0, height]];
  for (const [sy, sh, y, h] of rows) for (const [sx, sw, x, w] of columns) {
    if (w > 0 && h > 0) context.drawImage(art, sx, sy, sw, sh, x * density, y * density, w * density, h * density);
  }
  const picture = new Image();
  picture.src = canvas.toDataURL();
  await picture.decode();
  return picture.src;
}

const sizes = new ResizeObserver(entries => { for (const { target } of entries) fit(target); });
const framed = new WeakMap();

async function fit(element) {
  const { url, edgeX, edgeY } = framed.get(element);
  const width = element.offsetWidth, height = element.offsetHeight;
  if (!width || !height) return;
  const key = `${url} ${width} ${height}`;
  element.dataset.frame = key;
  if (!joined.has(key)) {
    if (joined.size > 40) joined.clear();
    joined.set(key, join(url, edgeX, edgeY, width, height));
  }
  const picture = await joined.get(key).catch(() => { joined.delete(key); return null; });
  if (!picture || element.dataset.frame !== key) return;
  Object.assign(element.style, { borderImage: 'none', background: `url("${picture}") 0 0 / 100% 100% no-repeat border-box` });
}

export function frameElement(element, url, edgeX, edgeY = 0) {
  framed.set(element, { url, edgeX, edgeY });
  sizes.observe(element, { box: 'border-box' });
  return element;
}
