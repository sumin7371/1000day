import { useEffect, useState } from 'react';
import { OVERLAY_HINT_TEXT, type MemoryItem } from '../config/experience';
import {
  getOppositeStyleFromHex,
  sampleOppositeTextStyleFromImage,
  type ContrastTextStyle,
} from '../utils/color';
import { ResilientImage } from './ResilientImage';

interface MemoryOverlayProps {
  memory: MemoryItem;
  isClosing: boolean;
}

/**
 * 주마등 오버레이 컴포넌트
 * - 배경 패딩(200px)의 영향을 받지 않고 2950 × 1630 전체 캔버스를 기준으로 렌더링됩니다.
 * - 사진은 비율을 유지하며 가로·세로 중 먼저 닿는 변에서 멈추도록 object-contain으로 배치됩니다.
 * - 상단 중앙 안내 문구는 현재 사진 색상의 보색/반대색 계열로 자동 계산됩니다.
 */
export function MemoryOverlay({ memory, isClosing }: MemoryOverlayProps) {
  const [hintStyle, setHintStyle] = useState<ContrastTextStyle>(() =>
    getOppositeStyleFromHex(memory.fallbackColor),
  );

  useEffect(() => {
    let active = true;
    // 즉시 fallback 색상의 반대색으로 초기 설정한 뒤, 실제 픽셀 평균을 샘플링해 정밀 보정
    setHintStyle(getOppositeStyleFromHex(memory.fallbackColor));

    sampleOppositeTextStyleFromImage(memory.src, memory.fallbackColor).then((computed) => {
      if (active) {
        setHintStyle(computed);
      }
    });

    return () => {
      active = false;
    };
  }, [memory.src, memory.fallbackColor]);

  return (
    <div
      className={`pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-[#0B0C0E]/82 ${
        isClosing ? 'animate-memory-exit' : 'animate-memory-enter'
      }`}
    >
      {/* 2950×1630 캔버스 기준 가로·세로 중 먼저 닿는 쪽에서 멈춤(패딩 200px 미적용) */}
      <ResilientImage
        src={memory.src}
        alt={memory.alt}
        fallbackColor={memory.fallbackColor}
        fallbackLabel={memory.alt}
        className="h-full w-full object-contain"
      />

      {/* 상단 중앙 안내 문구: 사진 보색/반대색 자동 적용 + 대비 확보 섀도우 */}
      <p
        className="absolute top-[72px] left-1/2 z-40 w-[2600px] -translate-x-1/2 text-center text-[56px] font-semibold tracking-[-0.015em]"
        style={{
          color: hintStyle.color,
          textShadow: hintStyle.textShadow,
          textWrap: 'balance',
        }}
      >
        {OVERLAY_HINT_TEXT}
      </p>
    </div>
  );
}
