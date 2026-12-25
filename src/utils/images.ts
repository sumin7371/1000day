/**
 * 허용 이미지 확장자: .png, .jpg, .jpeg (대소문자 .PNG, .JPG, .JPEG 포함)
 * .svg, .webp 등 기타 확장자는 허용하지 않습니다.
 */
export const ALLOWED_IMAGE_EXT_REGEX = /\.(png|jpe?g)$/i;

function splitPathAndSuffix(rawPath: string): { cleanPath: string; suffix: string } {
  const match = rawPath.match(/^([^?#]+)([?#].*)?$/);
  return {
    cleanPath: match ? match[1] : rawPath,
    suffix: match && match[2] ? match[2] : '',
  };
}

/**
 * 경로가 허용된 PNG/JPG/JPEG 확장자인지 검사합니다.
 */
export function isAllowedImagePath(rawPath: string): boolean {
  if (!rawPath || typeof rawPath !== 'string') return false;
  const trimmed = rawPath.trim();
  if (!trimmed) return false;
  const { cleanPath } = splitPathAndSuffix(trimmed);
  return ALLOWED_IMAGE_EXT_REGEX.test(cleanPath);
}

/**
 * 대소문자 차이(예: .png ↔ .PNG, .jpg ↔ .JPG, .jpeg ↔ .JPEG)에 대응하는
 * 동일 파일 후보 경로 목록을 반환합니다.
 * 허용되지 않은 확장자는 빈 배열을 반환해 앱이 멈추지 않고 폴백 처리되도록 합니다.
 */
export function getImageLoadCandidates(rawPath: string): string[] {
  if (!isAllowedImagePath(rawPath)) {
    return [];
  }

  const trimmed = rawPath.trim();
  const { cleanPath, suffix } = splitPathAndSuffix(trimmed);
  const extMatch = cleanPath.match(/(\.[^./\\]+)$/);
  if (!extMatch) return [];

  const basePath = cleanPath.slice(0, -extMatch[1].length);
  const originalExt = extMatch[1];
  const lowerExt = originalExt.toLowerCase();
  const upperExt = originalExt.toUpperCase();

  const extVariants = new Set<string>([originalExt, lowerExt, upperExt]);

  return Array.from(extVariants).map((ext) => `${basePath}${ext}${suffix}`);
}

/**
 * 이미지 배열에서 허용된 PNG/JPG/JPEG 확장자만 남깁니다.
 * 허용되지 않은 확장자나 빈 경로가 섞여 있어도 오류 없이 안전하게 제외됩니다.
 */
export function filterAllowedMemories<T extends { src: string }>(items: readonly T[]): T[] {
  return items.filter((item) => isAllowedImagePath(item.src));
}
