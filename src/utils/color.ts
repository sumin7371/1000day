import { getImageLoadCandidates } from './images';

export interface ContrastTextStyle {
  color: string;
  textShadow: string;
}

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

interface HslColor {
  h: number;
  s: number;
  l: number;
}

const colorCache = new Map<string, ContrastTextStyle>();

function parseHexToRgb(hex: string): RgbColor | null {
  const cleaned = hex.trim().replace('#', '');
  if (cleaned.length === 3) {
    const r = parseInt(cleaned[0] + cleaned[0], 16);
    const g = parseInt(cleaned[1] + cleaned[1], 16);
    const b = parseInt(cleaned[2] + cleaned[2], 16);
    if ([r, g, b].some(Number.isNaN)) return null;
    return { r, g, b };
  }
  if (cleaned.length === 6) {
    const r = parseInt(cleaned.slice(0, 2), 16);
    const g = parseInt(cleaned.slice(2, 4), 16);
    const b = parseInt(cleaned.slice(4, 6), 16);
    if ([r, g, b].some(Number.isNaN)) return null;
    return { r, g, b };
  }
  return null;
}

function rgbToHsl({ r, g, b }: RgbColor): HslColor {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;

  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (delta !== 0) {
    s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
    switch (max) {
      case rn:
        h = ((gn - bn) / delta + (gn < bn ? 6 : 0)) / 6;
        break;
      case gn:
        h = ((bn - rn) / delta + 2) / 6;
        break;
      default:
        h = ((rn - gn) / delta + 4) / 6;
        break;
    }
  }

  return { h: h * 360, s, l };
}

function hslToHex({ h, s, l }: HslColor): string {
  const hue = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = l - c / 2;

  let rp = 0;
  let gp = 0;
  let bp = 0;

  if (hue < 60) {
    rp = c; gp = x; bp = 0;
  } else if (hue < 120) {
    rp = x; gp = c; bp = 0;
  } else if (hue < 180) {
    rp = 0; gp = c; bp = x;
  } else if (hue < 240) {
    rp = 0; gp = x; bp = c;
  } else if (hue < 300) {
    rp = x; gp = 0; bp = c;
  } else {
    rp = c; gp = 0; bp = x;
  }

  const toHex = (value: number) =>
    Math.round(Math.min(255, Math.max(0, (value + m) * 255)))
      .toString(16)
      .padStart(2, '0');

  return `#${toHex(rp)}${toHex(gp)}${toHex(bp)}`;
}

function getRelativeLuminance({ r, g, b }: RgbColor): number {
  const linearize = (channel: number) => {
    const srgb = channel / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
}

/**
 * 기준 RGB 색상으로부터 가독성이 확보된 보색/반대색 텍스트 스타일을 계산합니다.
 */
export function computeOppositeTextStyle(rgb: RgbColor): ContrastTextStyle {
  const luminance = getRelativeLuminance(rgb);
  const hsl = rgbToHsl(rgb);
  const isBrightBg = luminance > 0.42;

  // 무채색에 가까운 사진은 고대비 순백/딥차콜로 처리
  if (hsl.s < 0.14) {
    return isBrightBg
      ? {
          color: '#141519',
          textShadow: '0 2px 18px rgba(255,255,255,0.72), 0 1px 4px rgba(255,255,255,0.55)',
        }
      : {
          color: '#FFFFFF',
          textShadow: '0 3px 22px rgba(0,0,0,0.72), 0 1px 4px rgba(0,0,0,0.52)',
        };
  }

  // 보색(180도 반대 색상환) + 배경 명도 대비 확보
  const oppositeHue = (hsl.h + 180) % 360;
  const oppositeSat = Math.min(0.95, Math.max(0.68, hsl.s));
  const oppositeLight = isBrightBg ? 0.2 : 0.84;

  const color = hslToHex({ h: oppositeHue, s: oppositeSat, l: oppositeLight });
  const textShadow = isBrightBg
    ? '0 2px 20px rgba(255,255,255,0.78), 0 1px 4px rgba(255,255,255,0.58)'
    : '0 3px 24px rgba(0,0,0,0.72), 0 1px 4px rgba(0,0,0,0.54)';

  return { color, textShadow };
}

/**
 * HEX 문자열로부터 즉시 반대색 텍스트 스타일을 반환합니다.
 */
export function getOppositeStyleFromHex(hex: string): ContrastTextStyle {
  const rgb = parseHexToRgb(hex);
  if (!rgb) {
    return {
      color: '#FFFFFF',
      textShadow: '0 3px 22px rgba(0,0,0,0.72), 0 1px 4px rgba(0,0,0,0.52)',
    };
  }
  return computeOppositeTextStyle(rgb);
}

/**
 * 실제 로드된 이미지의 상단 영역과 전체 평균 색상을 캔버스에서 샘플링해
 * 보색/반대색 텍스트 스타일을 계산합니다. 실패 시 fallbackColor를 사용합니다.
 */
export function sampleOppositeTextStyleFromImage(
  src: string,
  fallbackColor: string,
): Promise<ContrastTextStyle> {
  const cacheKey = `${src}|${fallbackColor}`;
  const cached = colorCache.get(cacheKey);
  if (cached) {
    return Promise.resolve(cached);
  }

  const candidates = getImageLoadCandidates(src);
  if (candidates.length === 0) {
    const fallback = getOppositeStyleFromHex(fallbackColor);
    colorCache.set(cacheKey, fallback);
    return Promise.resolve(fallback);
  }

  return new Promise((resolve) => {
    const attemptLoad = (index: number) => {
      if (index >= candidates.length) {
        const fallback = getOppositeStyleFromHex(fallbackColor);
        colorCache.set(cacheKey, fallback);
        resolve(fallback);
        return;
      }

      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.referrerPolicy = 'no-referrer';

      img.onload = () => {
        try {
          const size = 24;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            throw new Error('2D canvas unavailable');
          }
          ctx.drawImage(img, 0, 0, size, size);
          // 상단 중앙 영역에 가중치를 주어 텍스트가 놓일 배경색과 대비 확보
          const { data } = ctx.getImageData(0, 0, size, Math.ceil(size * 0.45));
          let rSum = 0;
          let gSum = 0;
          let bSum = 0;
          let count = 0;

          for (let i = 0; i < data.length; i += 4) {
            const alpha = data[i + 3];
            if (alpha < 128) continue;
            rSum += data[i];
            gSum += data[i + 1];
            bSum += data[i + 2];
            count += 1;
          }

          if (count === 0) {
            throw new Error('No opaque pixels sampled');
          }

          const style = computeOppositeTextStyle({
            r: rSum / count,
            g: gSum / count,
            b: bSum / count,
          });
          colorCache.set(cacheKey, style);
          resolve(style);
        } catch {
          const fallback = getOppositeStyleFromHex(fallbackColor);
          colorCache.set(cacheKey, fallback);
          resolve(fallback);
        }
      };

      img.onerror = () => {
        attemptLoad(index + 1);
      };

      img.src = candidates[index];
    };

    attemptLoad(0);
  });
}
