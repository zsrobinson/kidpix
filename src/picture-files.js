// The picture formats Export offers. Browsers write the first two themselves.
export const pictureFormats = [
  ['png', 'PNG Picture', 'image/png'], ['jpg', 'JPEG Picture', 'image/jpeg'], ['bmp', 'BMP Picture', 'image/bmp'],
  ['tiff', 'TIFF Picture', 'image/tiff'], ['pdf', 'PDF Document', 'application/pdf'],
];
const browser = (canvas, type) => new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Picture unavailable')), type, .92));
const pixelsOf = canvas => canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;

export function bmpBytes(data, width, height) {
  const row = width * 3 + 3 & ~3, bytes = new Uint8Array(54 + row * height), view = new DataView(bytes.buffer);
  bytes.set([66, 77]);
  for (const [at, value] of [[2, bytes.length], [10, 54], [14, 40], [18, width], [22, height], [34, row * height], [38, 2835], [42, 2835]]) view.setUint32(at, value, true);
  view.setUint16(26, 1, true); view.setUint16(28, 24, true);
  for (let y = 0; y < height; y++) for (let x = 0, to = 54 + row * (height - 1 - y), from = y * width * 4; x < width; x++, to += 3, from += 4) {
    bytes[to] = data[from + 2]; bytes[to + 1] = data[from + 1]; bytes[to + 2] = data[from];
  }
  return bytes;
}

export function tiffBytes(data, width, height) {
  // Header, one directory of eleven entries, its three long values, then rows.
  const entries = 11, extra = 8 + 2 + entries * 12 + 4, start = extra + 6 + 16;
  const bytes = new Uint8Array(start + width * height * 3), view = new DataView(bytes.buffer);
  bytes.set([73, 73, 42, 0]); view.setUint32(4, 8, true); view.setUint16(8, entries, true);
  const short = 3, long = 4, ratio = 5;
  [[256, long, 1, width], [257, long, 1, height], [258, short, 3, extra], [259, short, 1, 1], [262, short, 1, 2], [273, long, 1, start], [277, short, 1, 3],
    [278, long, 1, height], [279, long, 1, width * height * 3], [282, ratio, 1, extra + 6], [283, ratio, 1, extra + 14]].forEach(([tag, type, count, value], index) => {
    const at = 10 + index * 12;
    view.setUint16(at, tag, true); view.setUint16(at + 2, type, true); view.setUint32(at + 4, count, true); view.setUint32(at + 8, value, true);
  });
  for (let i = 0; i < 3; i++) view.setUint16(extra + i * 2, 8, true);
  for (const at of [extra + 6, extra + 14]) { view.setUint32(at, 72, true); view.setUint32(at + 4, 1, true); }
  for (let from = 0, to = start; from < data.length; from += 4, to += 3) { bytes[to] = data[from]; bytes[to + 1] = data[from + 1]; bytes[to + 2] = data[from + 2]; }
  return bytes;
}

// One page of the picture's own shape, holding it as a JPEG.
export function pdfBytes(jpeg, width, height) {
  const encoder = new TextEncoder(), parts = [], places = [];
  let length = 0;
  const add = part => { const bytes = typeof part === 'string' ? encoder.encode(part) : part; parts.push(bytes); length += bytes.length; };
  const object = (id, ...body) => { places[id] = length; add(`${id} 0 obj\n`); body.forEach(add); add('\nendobj\n'); };
  const draw = `q ${width} 0 0 ${height} 0 0 cm /Picture Do Q`;
  add('%PDF-1.4\n');
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  object(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /XObject << /Picture 4 0 R >> >> /Contents 5 0 R >>`);
  object(4, `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`, jpeg, '\nendstream');
  object(5, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
  const table = length;
  add(`xref\n0 6\n0000000000 65535 f \n${places.slice(1).map(place => `${String(place).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`);
  const bytes = new Uint8Array(length);
  let at = 0;
  for (const part of parts) { bytes.set(part, at); at += part.length; }
  return bytes;
}

export async function encodePicture(canvas, format) {
  const { width, height } = canvas, type = pictureFormats.find(([id]) => id === format)[2];
  if (format === 'png' || format === 'jpg') return browser(canvas, type);
  if (format === 'pdf') return new Blob([pdfBytes(new Uint8Array(await (await browser(canvas, 'image/jpeg')).arrayBuffer()), width, height)], { type });
  return new Blob([(format === 'bmp' ? bmpBytes : tiffBytes)(pixelsOf(canvas), width, height)], { type });
}
