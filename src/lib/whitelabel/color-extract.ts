/**
 * Extracts dominant vibrant primary & accent hex colors from an uploaded company logo
 * directly in the browser using an offscreen Canvas.
 */

function toHex(n: number): string {
  return Math.max(0, Math.min(255, Math.round(n)))
    .toString(16)
    .padStart(2, '0');
}

function rgbToHex(r: number, g: number, b: number): string {
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function getSaturation(r: number, g: number, b: number): number {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  if (max === min) return 0;
  const l = (max + min) / 2;
  const d = max - min;
  return l > 0.5 ? d / (2 - max - min) : d / (max + min);
}

export async function extractColorsFromLogoFile(
  file: File
): Promise<{ primaryColor: string; accentColor: string }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to decode logo image'));
      el.src = objectUrl;
    });

    const canvas = document.createElement('canvas');
    const size = 64;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { primaryColor: '#3b82f6', accentColor: '#6366f1' };
    }

    ctx.drawImage(img, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);

    const buckets = new Map<string, { r: number; g: number; b: number; score: number }>();

    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a < 128) continue;

      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      const brightness = (r * 299 + g * 587 + b * 114) / 1000;
      if (brightness < 35 || brightness > 235) continue;

      const sat = getSaturation(r, g, b);
      // Quantize to 24-step buckets to group similar shades
      const qr = Math.round(r / 24) * 24;
      const qg = Math.round(g / 24) * 24;
      const qb = Math.round(b / 24) * 24;
      const key = `${qr},${qg},${qb}`;

      const weight = 1 + sat * 4;
      const existing = buckets.get(key);
      if (existing) {
        existing.score += weight;
      } else {
        buckets.set(key, { r: qr, g: qg, b: qb, score: weight });
      }
    }

    const sorted = Array.from(buckets.values()).sort((a, b) => b.score - a.score);
    if (sorted.length === 0) {
      return { primaryColor: '#3b82f6', accentColor: '#6366f1' };
    }

    const first = sorted[0];
    const second =
      sorted.find(
        (c) =>
          Math.abs(c.r - first.r) + Math.abs(c.g - first.g) + Math.abs(c.b - first.b) > 75
      ) || first;

    return {
      primaryColor: rgbToHex(first.r, first.g, first.b),
      accentColor: rgbToHex(second.r, second.g, second.b),
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
