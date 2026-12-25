import { useEffect, useMemo, useRef } from 'react';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  MONTAGE_DIRECTION,
  MONTAGE_GAP_PX,
  MONTAGE_SPEED_MULTIPLIER,
  MONTAGE_SPEED_PX_PER_SEC,
  PROPOSAL_LINES,
  TIMING,
  type MemoryItem,
} from '../config/experience';
import type { StagePhase } from '../types/experience';
import { ResilientImage } from './ResilientImage';

export interface ImageDimensions {
  width: number;
  height: number;
}

interface EndingSequenceProps {
  phase: StagePhase;
  memories: MemoryItem[];
  imageDimensions: Record<string, ImageDimensions>;
  onMontageComplete: () => void;
  line1Visible: boolean;
  line2Visible: boolean;
  whiteOpacity: number;
  splitOpen: boolean;
}

interface TrackItemLayout {
  memory: MemoryItem;
  width: number;
  height: number;
}

/**
 * 도착 연출 시퀀스 오버레이 (무대 최상단 z-50)
 * 0. 도착 후 0.5초 대기 (ending_wait)
 * 1. 주마등 가로 연결 트랙 몽타주 (1번 사진 렌더 세로 높이 기준, 비율 왜곡/크롭 없음, rAF translate3d 연속 이동)
 * 2. 순백(#FFFFFF) 고정 화면
 * 3. 대사 1 (0.3s 페이드인 → 3s 유지 → 0.5s 페이드아웃)
 * 4. 대사 2 (페이드인 → 1s 유지 → 페이드아웃)
 * 5. 흰색 화면이 중앙에서 좌우로 갈라지며 2페이지 배경 개방
 */
export function EndingSequence({
  phase,
  memories,
  imageDimensions,
  onMontageComplete,
  line1Visible,
  line2Visible,
  whiteOpacity,
  splitOpen,
}: EndingSequenceProps) {
  const isMontage = phase === 'ending_montage';
  const showWhiteCurtain =
    phase === 'ending_white' ||
    phase === 'ending_line1' ||
    phase === 'ending_line2' ||
    phase === 'ending_split';

  const trackRef = useRef<HTMLDivElement | null>(null);
  const onCompleteRef = useRef(onMontageComplete);
  onCompleteRef.current = onMontageComplete;

  // 1번 주마등 사진의 렌더 세로 높이(baseHeight)를 기준으로 모든 사진의 가로:세로 비율을 왜곡 없이 계산
  const trackLayout = useMemo(() => {
    if (memories.length === 0) {
      return {
        items: [] as TrackItemLayout[],
        baseHeight: CANVAS_HEIGHT,
        totalTrackWidth: 0,
        startX: CANVAS_WIDTH,
        endX: 0,
        durationMs: 0,
      };
    }

    const firstSrc = memories[0].src;
    const firstDim = imageDimensions[firstSrc];
    const firstNaturalW = firstDim?.width && firstDim.width > 0 ? firstDim.width : 1600;
    const firstNaturalH = firstDim?.height && firstDim.height > 0 ? firstDim.height : 900;

    // 1번 사진이 2950 × 1630 캔버스 안에 크롭 없이 들어갈 때의 렌더 세로 높이(baseHeight)
    const firstFitScale = Math.min(CANVAS_WIDTH / firstNaturalW, CANVAS_HEIGHT / firstNaturalH);
    const baseHeight = Math.max(1, Math.round(firstNaturalH * firstFitScale));

    const items: TrackItemLayout[] = memories.map((memory) => {
      const dim = imageDimensions[memory.src];
      const w = dim?.width && dim.width > 0 ? dim.width : firstNaturalW;
      const h = dim?.height && dim.height > 0 ? dim.height : firstNaturalH;
      const aspectRatio = w / h;
      return {
        memory,
        height: baseHeight,
        width: Math.max(1, Math.round(baseHeight * aspectRatio)),
      };
    });

    const totalTrackWidth =
      items.reduce((sum, item) => sum + item.width, 0) +
      Math.max(0, items.length - 1) * MONTAGE_GAP_PX;

    const travelDistance = CANVAS_WIDTH + totalTrackWidth;
    const startX = MONTAGE_DIRECTION === 'rtl' ? CANVAS_WIDTH : -totalTrackWidth;
    const endX = MONTAGE_DIRECTION === 'rtl' ? -totalTrackWidth : CANVAS_WIDTH;

    const speedOverride: number | null = MONTAGE_SPEED_PX_PER_SEC;
    const baseDurationMs =
      speedOverride !== null && Number.isFinite(speedOverride) && speedOverride > 0
        ? (travelDistance / speedOverride) * 1000
        : memories.length * TIMING.montagePerPhotoMs;

    const safeMultiplier =
      Number.isFinite(MONTAGE_SPEED_MULTIPLIER) && MONTAGE_SPEED_MULTIPLIER > 0
        ? MONTAGE_SPEED_MULTIPLIER
        : 1;
    const durationMs = baseDurationMs / safeMultiplier;

    return {
      items,
      baseHeight,
      totalTrackWidth,
      startX,
      endX,
      durationMs: Math.max(300, durationMs),
    };
  }, [imageDimensions, memories]);

  // 몽타주 재생 중에는 레이아웃을 고정해 리렌더/늦은 로드에 의한 트랙 초기화를 원천 차단
  const frozenLayoutRef = useRef(trackLayout);
  if (!isMontage) {
    frozenLayoutRef.current = trackLayout;
  }

  const activeLayout = isMontage ? frozenLayoutRef.current : trackLayout;

  // React 상태 변경/리렌더 없이 rAF로 GPU translate3d 연속 이동 제어
  useEffect(() => {
    if (!isMontage) return;

    const layout = frozenLayoutRef.current;
    if (layout.items.length === 0) {
      onCompleteRef.current();
      return;
    }

    const trackEl = trackRef.current;
    if (!trackEl) return;

    const { startX, endX, durationMs } = layout;
    trackEl.style.transform = `translate3d(${startX}px, -50%, 0)`;

    let rafId = 0;
    let finished = false;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const currentX = startX + (endX - startX) * progress;

      trackEl.style.transform = `translate3d(${currentX.toFixed(2)}px, -50%, 0)`;

      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else if (!finished) {
        finished = true;
        onCompleteRef.current();
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [isMontage]);

  return (
    <div className="pointer-events-none absolute inset-0 z-50 overflow-hidden">
      {/* 1. 가로 연결 주마등 몽타주 트랙 (검은 배경 위 최상단 z-50, 200px 패딩 미적용) */}
      {isMontage && (
        <div className="absolute inset-0 z-50 overflow-hidden bg-[#0B0C0E]">
          <div
            ref={trackRef}
            className="absolute top-1/2 left-0 flex items-center will-change-transform"
            style={{
              height: `${activeLayout.baseHeight}px`,
              gap: `${MONTAGE_GAP_PX}px`,
              transform: `translate3d(${activeLayout.startX}px, -50%, 0)`,
            }}
          >
            {activeLayout.items.map((item, idx) => (
              <div
                key={`${item.memory.src}-${idx}`}
                className="shrink-0 overflow-hidden"
                style={{
                  width: `${item.width}px`,
                  height: `${item.height}px`,
                }}
              >
                <ResilientImage
                  src={item.memory.src}
                  alt={item.memory.alt}
                  fallbackColor={item.memory.fallbackColor}
                  fallbackLabel={item.memory.alt}
                  className="block h-full w-full object-contain"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2 & 5. 순백(#FFFFFF) 커튼 (중앙에서 좌우 분할 개방) */}
      {showWhiteCurtain && (
        <div
          className="absolute inset-0 z-50"
          style={{
            opacity: whiteOpacity,
            transition: `opacity ${TIMING.whiteFadeInMs}ms cubic-bezier(0.22, 1, 0.36, 1)`,
          }}
        >
          {/* 왼쪽 패널 */}
          <div
            className="absolute top-0 left-0 h-full w-1/2 bg-[#FFFFFF]"
            style={{
              transform: splitOpen ? 'translate3d(-100%, 0, 0)' : 'translate3d(0, 0, 0)',
              transition: splitOpen
                ? `transform ${TIMING.splitRevealMs}ms cubic-bezier(0.76, 0, 0.24, 1)`
                : 'none',
            }}
          />
          {/* 오른쪽 패널 */}
          <div
            className="absolute top-0 right-0 h-full w-1/2 bg-[#FFFFFF]"
            style={{
              transform: splitOpen ? 'translate3d(100%, 0, 0)' : 'translate3d(0, 0, 0)',
              transition: splitOpen
                ? `transform ${TIMING.splitRevealMs}ms cubic-bezier(0.76, 0, 0.24, 1)`
                : 'none',
            }}
          />
          {/* 개방 직후 환하게 퍼지는 빛 번짐 */}
          {splitOpen && (
            <div
              className="animate-bloom-fade absolute inset-0"
              style={{
                background:
                  'radial-gradient(circle at 50% 50%, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0.45) 45%, rgba(255,255,255,0) 78%)',
              }}
            />
          )}
        </div>
      )}

      {/* 3. 대사 1: "나와 결혼해주시겠습니까?" */}
      {phase === 'ending_line1' && (
        <div className="absolute inset-0 z-[55] flex items-center justify-center">
          <p
            className="px-[200px] text-center font-serif text-[112px] font-medium tracking-[-0.02em] text-[#1A191C]"
            style={{
              opacity: line1Visible ? 1 : 0,
              transform: line1Visible ? 'translateY(0)' : 'translateY(14px)',
              transition: line1Visible
                ? `opacity ${TIMING.line1FadeInMs}ms ease-out, transform ${TIMING.line1FadeInMs}ms cubic-bezier(0.16, 1, 0.3, 1)`
                : `opacity ${TIMING.line1FadeOutMs}ms ease-in, transform ${TIMING.line1FadeOutMs}ms ease-in`,
              textWrap: 'balance',
            }}
          >
            {PROPOSAL_LINES.line1}
          </p>
        </div>
      )}

      {/* 4. 대사 2: "네!" */}
      {phase === 'ending_line2' && (
        <div className="absolute inset-0 z-[55] flex items-center justify-center">
          <p
            className="px-[200px] text-center font-serif text-[136px] font-semibold tracking-[-0.01em] text-[#1A191C]"
            style={{
              opacity: line2Visible ? 1 : 0,
              transform: line2Visible ? 'scale(1)' : 'scale(0.95)',
              transition: line2Visible
                ? `opacity ${TIMING.line2FadeInMs}ms ease-out, transform ${TIMING.line2FadeInMs}ms cubic-bezier(0.16, 1, 0.3, 1)`
                : `opacity ${TIMING.line2FadeOutMs}ms ease-in, transform ${TIMING.line2FadeOutMs}ms ease-in`,
            }}
          >
            {PROPOSAL_LINES.line2}
          </p>
        </div>
      )}
    </div>
  );
}
