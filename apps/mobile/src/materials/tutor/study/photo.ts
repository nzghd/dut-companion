type Drawing = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

function guard(w: number, h: number) {
  if (w < 1 || h < 1 || Math.max(w, h) > 14000 || w * h > 50000000) throw Error('dense');
}

// Check raster headers and dimensions before letting a decoder allocate memory.
// No arbitrary MIME types, URLs or SVG documents reach the decoding surface.
export function imageType(b: Uint8Array) {
  if (b.length < 24) throw Error('image');
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (
    v.getUint32(0) === 0x89504e47 &&
    v.getUint32(4) === 0x0d0a1a0a &&
    v.getUint32(12) === 0x49484452
  ) {
    guard(v.getUint32(16), v.getUint32(20));
    return 'image/png';
  }
  if (v.getUint16(0) === 0xffd8) {
    for (let i = 2; i + 8 < b.length && b[i] === 255;) {
      while (i < b.length && b[i] === 255) i++;
      if (i + 8 > b.length) break;
      const tag = b[i++],
        length = v.getUint16(i);
      if (length < 2 || i + length > b.length) break;
      if (tag >= 0xc0 && tag <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(tag) && length >= 7) {
        guard(v.getUint16(i + 3), v.getUint16(i + 5));
        return 'image/jpeg';
      }
      i += length;
    }
  }
  if (b.length >= 30 && v.getUint32(0) === 0x52494646 && v.getUint32(8) === 0x57454250) {
    const chunk = v.getUint32(12);
    if (chunk === 0x56503858)
      guard(1 + (v.getUint32(24, true) & 0xffffff), 1 + (v.getUint32(26, true) >>> 8));
    else if (chunk === 0x5650384c) {
      const word = v.getUint32(21, true);
      guard(1 + (word & 16383), 1 + ((word >>> 14) & 16383));
    } else if (chunk === 0x56503820)
      guard(v.getUint16(26, true) & 16383, v.getUint16(28, true) & 16383);
    else throw Error('image');
    return 'image/webp';
  }
  throw Error('image');
}
// Estimate line height using rows with dark ink. Oversized characters in a
// close-up can be less legible to the local OCR model than regular print.
function photoScale(ctx: Drawing) {
  const { width: w, height: h } = ctx.canvas;
  const { data } = ctx.getImageData(0, 0, w, h);
  const heights: number[] = [];
  let start = -1,
    last = -1;
  for (let y = 0; y < h; y++) {
    let dark = 0;
    for (let x = 0, k = 4 * y * w; x < w; x += 2, k += 8)
      if (data[k] + 2 * data[k + 1] + data[k + 2] < 600) dark++;
    if (dark >= Math.max(3, w * 0.003)) {
      if (start < 0) start = y;
      last = y;
    }
    if (start >= 0 && (last < y - 2 || y === h - 1)) {
      if (last - start >= 7 && last - start < 260) heights.push(last - start + 1);
      start = -1;
    }
  }
  if (!heights.length) return 1;
  heights.sort((a, b) => a - b);
  const typical = heights[Math.floor(heights.length / 2)];
  if (typical >= 22 && typical <= 44) return 1;
  return Math.min(2200 / Math.max(w, h), 1.8, Math.max(0.25, 34 / typical));
}

export function paintPhoto(ctx: Drawing, photo: HTMLImageElement | ImageBitmap, w: number, h: number) {
  guard(w, h);
  const canvas = ctx.canvas;
  function render(scale: number) {
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(photo, 0, 0, canvas.width, canvas.height);
  }
  const initial = Math.min(1, 2200 / Math.max(w, h));
  render(initial);
  const factor = photoScale(ctx);
  if (Math.abs(1 - factor) > 0.04) render(initial * factor);
}
