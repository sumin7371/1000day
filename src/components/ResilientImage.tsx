import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { getImageLoadCandidates } from '../utils/images';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  style?: CSSProperties;
  fallbackColor?: string;
  fallbackLabel?: string;
  hideOnError?: boolean;
  draggable?: boolean;
}

/**
 * PNG/JPG/JPEG 전용 안전 이미지 컴포넌트
 * - 허용 확장자(.png, .jpg, .jpeg, 대소문자 포함)만 로드합니다.
 * - 확장자 대소문자 차이(.png ↔ .PNG 등)로 실패하면 자동으로 대소문자 후보를 재시도합니다.
 * - 허용되지 않은 확장자나 파일 누락/오타 시에도 멈추지 않고 단색 더미 박스(또는 숨김)로 폴백합니다.
 */
export function ResilientImage({
  src,
  alt,
  className = '',
  style,
  fallbackColor = '#4A4A4A',
  fallbackLabel,
  hideOnError = false,
  draggable = false,
}: ResilientImageProps) {
  const candidates = useMemo(() => getImageLoadCandidates(src), [src]);
  const [candidateIndex, setCandidateIndex] = useState(0);
  const [failedAll, setFailedAll] = useState(false);

  useEffect(() => {
    setCandidateIndex(0);
    setFailedAll(candidates.length === 0);
  }, [candidates]);

  if (failedAll || candidateIndex >= candidates.length) {
    if (hideOnError) {
      return null;
    }
    return (
      <div
        role="img"
        aria-label={fallbackLabel ?? alt}
        className={className}
        style={{ backgroundColor: fallbackColor, ...style }}
      />
    );
  }

  return (
    <img
      src={candidates[candidateIndex]}
      alt={alt}
      referrerPolicy="no-referrer"
      draggable={draggable}
      onError={() => {
        if (candidateIndex + 1 < candidates.length) {
          setCandidateIndex((prev) => prev + 1);
        } else {
          setFailedAll(true);
        }
      }}
      className={className}
      style={style}
    />
  );
}
