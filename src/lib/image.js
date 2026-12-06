// Подготовка фото для аватарки: квадрат по центру, 256×256, JPEG.
// Перекодирование в браузере убирает метаданные (в том числе GPS из EXIF)
// и гарантирует, что на сервер попадёт только обычная картинка.
const MAX_INPUT = 20 * 1024 * 1024;
const MAX_OUTPUT = 240 * 1024;

function decodeWithImg(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('invalid_image')); };
    img.src = url;
  });
}

export async function toAvatarJpeg(file, size = 256) {
  if (!file || !/^image\//.test(file.type || 'image/')) throw new Error('not_image');
  if (file.size > MAX_INPUT) throw new Error('too_big');
  let src;
  try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { src = await decodeWithImg(file); }
  const w = src.width, h = src.height;
  if (!w || !h) throw new Error('invalid_image');
  const side = Math.min(w, h);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, (w - side) / 2, (h - side) / 2, side, side, 0, 0, size, size);
  src.close?.();
  for (const q of [0.86, 0.76, 0.62]) {
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', q));
    if (blob && blob.size <= MAX_OUTPUT) return blob;
  }
  throw new Error('too_big');
}
