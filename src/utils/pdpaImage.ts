export const MAX_PLC_IMAGES = 3;
export const MAX_PLC_IMAGE_DATA_URL_LENGTH = 175000;

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const SAFE_DATA_URL_REGEX = /^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

export function isSafePlcImageDataUrl(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length >= 25 &&
    value.length <= 180000 &&
    SAFE_DATA_URL_REGEX.test(value)
  );
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์ภาพนี้ได้'));
    img.src = src;
  });
}

/**
 * Re-encodes an uploaded image onto an HTML5 Canvas to:
 * 1) Automatically strip all EXIF / GPS / camera metadata (PDPA data minimization)
 * 2) Resize & compress to JPEG safely under Firestore's payload budget
 */
export async function processImageForPdpa(file: File): Promise<string> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error('รองรับเฉพาะไฟล์รูปภาพ JPG, PNG หรือ WebP เท่านั้น');
  }

  if (file.size > 25 * 1024 * 1024) {
    throw new Error('ไฟล์รูปภาพมีขนาดใหญ่เกิน 25 MB กรุณาเลือกภาพที่ขนาดเล็กลง');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const maxDim = 720;
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    let width = Math.max(1, Math.round(img.width * scale));
    let height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('เบราว์เซอร์ไม่รองรับการประมวลผลภาพ');
    }

    const qualities = [0.76, 0.64, 0.52, 0.4];
    for (let attempt = 0; attempt < 2; attempt++) {
      canvas.width = width;
      canvas.height = height;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      for (const q of qualities) {
        const dataUrl = canvas.toDataURL('image/jpeg', q);
        if (dataUrl.length <= MAX_PLC_IMAGE_DATA_URL_LENGTH && isSafePlcImageDataUrl(dataUrl)) {
          return dataUrl;
        }
      }

      // Shrink dimensions slightly on second attempt if still large
      width = Math.max(240, Math.round(width * 0.72));
      height = Math.max(240, Math.round(height * 0.72));
    }

    throw new Error('ไม่สามารถบีบอัดรูปภาพให้เหมาะสมได้ กรุณาเลือกรูปภาพอื่น');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Applies a pixelated PDPA privacy censor brush to a circular region on a canvas.
 */
export function applyPixelateBrush(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  blockSize = 12
): void {
  const canvasWidth = ctx.canvas.width;
  const canvasHeight = ctx.canvas.height;
  const startX = Math.max(0, Math.floor((cx - radius) / blockSize) * blockSize);
  const startY = Math.max(0, Math.floor((cy - radius) / blockSize) * blockSize);
  const endX = Math.min(canvasWidth, Math.ceil((cx + radius) / blockSize) * blockSize);
  const endY = Math.min(canvasHeight, Math.ceil((cy + radius) / blockSize) * blockSize);

  const w = endX - startX;
  const h = endY - startY;
  if (w <= 0 || h <= 0) return;

  const imageData = ctx.getImageData(startX, startY, w, h);
  const data = imageData.data;

  for (let by = 0; by < h; by += blockSize) {
    for (let bx = 0; bx < w; bx += blockSize) {
      const centerX = startX + bx + blockSize / 2;
      const centerY = startY + by + blockSize / 2;
      const dist = Math.hypot(centerX - cx, centerY - cy);
      if (dist > radius) continue;

      let r = 0;
      let g = 0;
      let b = 0;
      let count = 0;

      const maxPy = Math.min(h, by + blockSize);
      const maxPx = Math.min(w, bx + blockSize);
      for (let py = by; py < maxPy; py++) {
        for (let px = bx; px < maxPx; px++) {
          const idx = (py * w + px) * 4;
          r += data[idx];
          g += data[idx + 1];
          b += data[idx + 2];
          count++;
        }
      }

      if (count > 0) {
        const avgR = Math.round(r / count);
        const avgG = Math.round(g / count);
        const avgB = Math.round(b / count);
        for (let py = by; py < maxPy; py++) {
          for (let px = bx; px < maxPx; px++) {
            const idx = (py * w + px) * 4;
            data[idx] = avgR;
            data[idx + 1] = avgG;
            data[idx + 2] = avgB;
          }
        }
      }
    }
  }

  ctx.putImageData(imageData, startX, startY);
}
