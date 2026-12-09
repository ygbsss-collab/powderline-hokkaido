// MY RIDE edit photo: one picture per activity, compressed on the device (no upload). The long side is at most 1920 px
// and the stored JPEG at most 500 KB (quality first, then size steps); a 320 px thumbnail is kept for the list.
import {RIDE_EDIT_LIMITS} from '../dist/ride-activity-store.mjs';

const THUMB_LONG_SIDE = 320;
const QUALITIES = [0.85, 0.72, 0.6, 0.5]; // few encodes per size step (each is a full JPEG encode on the phone)

export class RidePhotoError extends Error {
  constructor(code, message) { super(message); this.name = 'RidePhotoError'; this.code = code; }
}

async function decode(file) {
  if (!file || !/^image\//.test(file.type || '')) throw new RidePhotoError('NOT_IMAGE', '사진 파일(JPG, PNG, WebP)만 추가할 수 있습니다.');
  try {
    // EXIF orientation applied, so phone photos are stored upright
    return await createImageBitmap(file, {imageOrientation: 'from-image'});
  } catch {
    throw new RidePhotoError('DECODE', '이 사진 형식은 기기에서 열 수 없습니다. JPG 또는 PNG로 다시 선택해 주세요.');
  }
}

function canvasOf(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}
async function encode(bitmap, w, h, quality) {
  const canvas = canvasOf(w, h);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0F1418'; // transparent PNG areas become the app's dark background in the JPEG
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, w, h);
  if (canvas.convertToBlob) return canvas.convertToBlob({type: 'image/jpeg', quality});
  return new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new RidePhotoError('ENCODE', '사진을 압축하지 못했습니다.')), 'image/jpeg', quality));
}
const fit = (w, h, longSide) => { const k = Math.min(1, longSide / Math.max(w, h)); return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))]; };

export async function compressRidePhoto(file, {maxBytes = RIDE_EDIT_LIMITS.photoBytes, longSide = RIDE_EDIT_LIMITS.photoLongSide} = {}) {
  const bitmap = await decode(file);
  try {
    let [w, h] = fit(bitmap.width, bitmap.height, longSide);
    let blob = null;
    for (let step = 0; step < 8 && !blob; step++) {
      for (const q of QUALITIES) {
        const out = await encode(bitmap, w, h, q);
        if (out.size <= maxBytes) { blob = out; break; }
      }
      if (!blob) [w, h] = [Math.max(1, Math.round(w * 0.82)), Math.max(1, Math.round(h * 0.82))];
    }
    if (!blob) throw new RidePhotoError('TOO_LARGE', '사진을 500KB 이하로 줄이지 못했습니다.');
    const [tw, th] = fit(bitmap.width, bitmap.height, THUMB_LONG_SIDE);
    const thumb = await encode(bitmap, tw, th, 0.76);
    return {blob, thumb, type: 'image/jpeg', width: w, height: h, bytes: blob.size, sourceBytes: file.size};
  } finally {
    bitmap.close?.();
  }
}
