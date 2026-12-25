import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ASSETS,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  CHARACTER_MEETING_GAP,
  CHARACTER_SIZE,
  CHARACTER_VERTICAL_OFFSET_Y,
  SECOND_PAGE_CAPTION,
  STAGE_PADDING,
  STEP_INTERVAL_OVERRIDE,
  TIMING,
  TOP_NOTICE_COLOR,
  TOP_NOTICE_TEXT,
  TOTAL_STEPS,
} from './config/experience';
import { EndingSequence, type ImageDimensions } from './components/EndingSequence';
import { MemoryOverlay } from './components/MemoryOverlay';
import { PreviewPanel } from './components/PreviewPanel';
import { ResilientImage } from './components/ResilientImage';
import type { CharacterPose, StagePhase } from './types/experience';
import { buildMemorySchedule, getProgressRatio } from './utils/experience';
import { filterAllowedMemories, getImageLoadCandidates } from './utils/images';

function getInitialPreviewOpen(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  if (params.get('preview') === '1') return true;
  if (params.get('preview') === '0') return false;
  return import.meta.env.VITE_ENABLE_PREVIEW === 'true';
}

export default function App() {
  // 허용 확장자(.png, .jpg, .jpeg, 대소문자 포함)만 필터링해 비허용 파일이 있어도 안전하게 동작
  const validMemories = useMemo(() => filterAllowedMemories(ASSETS.memories), []);

  // 실시간 테스트용 설정값 (기본값은 src/config/experience.ts에서 로드, 새로고침 시 초기화)
  const [totalSteps, setTotalSteps] = useState<number>(TOTAL_STEPS);
  const [stepIntervalOverride, setStepIntervalOverride] = useState<number | null>(
    STEP_INTERVAL_OVERRIDE,
  );
  const [memoryCount, setMemoryCount] = useState<number>(validMemories.length);
  const [previewOpen, setPreviewOpen] = useState<boolean>(getInitialPreviewOpen);

  // 진행 상태 (DB/스토리지 없음 — 새로고침 시 항상 0걸음, 1페이지)
  const [phase, setPhase] = useState<StagePhase>('page1');
  const [step, setStep] = useState<number>(0);
  const [pose, setPose] = useState<CharacterPose>('idle');
  const [activeMemoryIndex, setActiveMemoryIndex] = useState<number | null>(null);
  const [isClosingOverlay, setIsClosingOverlay] = useState<boolean>(false);

  // 도착 엔딩 시퀀스 상태
  const [whiteOpacity, setWhiteOpacity] = useState<number>(0);
  const [line1Visible, setLine1Visible] = useState<boolean>(false);
  const [line2Visible, setLine2Visible] = useState<boolean>(false);
  const [splitOpen, setSplitOpen] = useState<boolean>(false);

  // 뷰포트 비율 유지 스케일링
  const [stageScale, setStageScale] = useState<number>(() => {
    if (typeof window === 'undefined') return 1;
    return Math.min(window.innerWidth / CANVAS_WIDTH, window.innerHeight / CANVAS_HEIGHT);
  });

  // 타이머 관리 (중복 실행/언마운트 누수 방지)
  const sequenceTimersRef = useRef<number[]>([]);
  const poseTimerRef = useRef<number | null>(null);
  const overlayCloseTimerRef = useRef<number | null>(null);

  const activeMemories = useMemo(
    () => validMemories.slice(0, Math.max(0, Math.min(validMemories.length, memoryCount))),
    [memoryCount, validMemories],
  );

  const schedule = useMemo(
    () => buildMemorySchedule(totalSteps, activeMemories.length, stepIntervalOverride),
    [totalSteps, activeMemories.length, stepIntervalOverride],
  );

  // 걸을 때 노출되는 주마등 사진 목록 (1번부터 순서대로)
  const montageMemories = useMemo(() => {
    if (!schedule.enabled) return [];
    return schedule.triggerSteps
      .map((triggerStep) => {
        const idx = schedule.triggerMap.get(triggerStep);
        return idx !== undefined ? activeMemories[idx] : undefined;
      })
      .filter((item): item is (typeof activeMemories)[number] => item !== undefined);
  }, [activeMemories, schedule.enabled, schedule.triggerMap, schedule.triggerSteps]);

  // 모든 주마등 사진의 원본 크기(가로/세로)를 사전 측정해 몽타주 비율 왜곡 없이 스케일링
  // (확장자 대소문자 차이 .png ↔ .PNG 등을 자동 시도하며 누락 시 폴백)
  const [imageDimensions, setImageDimensions] = useState<Record<string, ImageDimensions>>({});

  useEffect(() => {
    let cancelled = false;

    validMemories.forEach((memory) => {
      const candidates = getImageLoadCandidates(memory.src);
      const tryProbe = (index: number) => {
        if (cancelled || index >= candidates.length) return;
        const probe = new Image();
        probe.referrerPolicy = 'no-referrer';
        probe.onload = () => {
          if (cancelled) return;
          if (probe.naturalWidth > 0 && probe.naturalHeight > 0) {
            setImageDimensions((prev) => ({
              ...prev,
              [memory.src]: {
                width: probe.naturalWidth,
                height: probe.naturalHeight,
              },
            }));
          }
        };
        probe.onerror = () => {
          tryProbe(index + 1);
        };
        probe.src = candidates[index];
      };

      tryProbe(0);
    });

    return () => {
      cancelled = true;
    };
  }, [validMemories]);

  const clearSequenceTimers = useCallback(() => {
    for (const timerId of sequenceTimersRef.current) {
      window.clearTimeout(timerId);
    }
    sequenceTimersRef.current = [];
  }, []);

  const clearTransientTimers = useCallback(() => {
    if (poseTimerRef.current !== null) {
      window.clearTimeout(poseTimerRef.current);
      poseTimerRef.current = null;
    }
    if (overlayCloseTimerRef.current !== null) {
      window.clearTimeout(overlayCloseTimerRef.current);
      overlayCloseTimerRef.current = null;
    }
  }, []);

  const scheduleTimeout = useCallback((fn: () => void, delayMs: number) => {
    const id = window.setTimeout(fn, delayMs);
    sequenceTimersRef.current.push(id);
  }, []);

  const scheduleAfterPaint = useCallback(
    (fn: () => void) => {
      scheduleTimeout(fn, 32);
    },
    [scheduleTimeout],
  );

  // 에셋 사전 로드 (몽타주·분할 개방 시 깜빡임 방지)
  useEffect(() => {
    const urls = [
      ASSETS.bgPage1,
      ASSETS.bgPage2,
      ASSETS.char1Idle,
      ASSETS.char1WalkRight,
      ASSETS.char1WalkLeft,
      ASSETS.char2Idle,
      ...validMemories.map((item) => item.src),
    ];
    urls.forEach((src) => {
      const [firstCandidate] = getImageLoadCandidates(src);
      if (!firstCandidate) return;
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      img.src = firstCandidate;
    });
  }, [validMemories]);

  // 모든 기기에서 2950×1630 비율 유지 스케일링
  useEffect(() => {
    const updateScale = () => {
      const scale = Math.min(window.innerWidth / CANVAS_WIDTH, window.innerHeight / CANVAS_HEIGHT);
      setStageScale(scale > 0 ? scale : 0.1);
    };
    updateScale();
    window.addEventListener('resize', updateScale);
    window.addEventListener('orientationchange', updateScale);
    return () => {
      window.removeEventListener('resize', updateScale);
      window.removeEventListener('orientationchange', updateScale);
    };
  }, []);

  // 컴포넌트 언마운트 시 타이머 정리
  useEffect(() => {
    return () => {
      clearSequenceTimers();
      clearTransientTimers();
    };
  }, [clearSequenceTimers, clearTransientTimers]);

  // 몽타주 트랙 종료 후 순백 화면 → 대사 1 → 대사 2 → 분할 개방 → 2페이지 시퀀스 실행
  const startWhiteAndRevealSequence = useCallback(() => {
    clearSequenceTimers();
    let cursorMs = 0;

    // 2. 순백(#FFFFFF) 고정 화면 페이드인
    setPhase('ending_white');
    scheduleAfterPaint(() => {
      setWhiteOpacity(1);
    });
    cursorMs += TIMING.whiteFadeInMs + TIMING.whiteHoldBeforeLine1Ms;

    // 3. 대사 1: "나와 결혼해주시겠습니까?" (0.3s 페이드인 → 3s 유지 → 0.5s 페이드아웃)
    scheduleTimeout(() => {
      setPhase('ending_line1');
      scheduleAfterPaint(() => {
        setLine1Visible(true);
      });
    }, cursorMs);
    cursorMs += TIMING.line1FadeInMs + TIMING.line1HoldMs;

    scheduleTimeout(() => {
      setLine1Visible(false);
    }, cursorMs);
    cursorMs += TIMING.line1FadeOutMs + TIMING.betweenLinesGapMs;

    // 4. 대사 2: "네!" (페이드인 → 1s 유지 → 페이드아웃)
    scheduleTimeout(() => {
      setPhase('ending_line2');
      scheduleAfterPaint(() => {
        setLine2Visible(true);
      });
    }, cursorMs);
    cursorMs += TIMING.line2FadeInMs + TIMING.line2HoldMs;

    scheduleTimeout(() => {
      setLine2Visible(false);
    }, cursorMs);
    cursorMs += TIMING.line2FadeOutMs + 160;

    // 5. 배경 분할 개방
    scheduleTimeout(() => {
      setPhase('ending_split');
      scheduleAfterPaint(() => {
        setSplitOpen(true);
      });
    }, cursorMs);
    cursorMs += TIMING.splitRevealMs;

    // 6. 2페이지 정착 상태 (캐릭터 없음, 하단 문구 표시)
    scheduleTimeout(() => {
      setPhase('page2');
    }, cursorMs);
  }, [clearSequenceTimers, scheduleAfterPaint, scheduleTimeout]);

  // 도착 엔딩 시퀀스 실행 (중간 입력 완전 차단)
  const startEndingSequence = useCallback(() => {
    clearSequenceTimers();
    clearTransientTimers();

    setStep(totalSteps);
    setPose('idle');
    setActiveMemoryIndex(null);
    setIsClosingOverlay(false);
    setLine1Visible(false);
    setLine2Visible(false);
    setSplitOpen(false);
    setWhiteOpacity(0);

    // 0. 마지막 걸음 도착 직후 0.5초 대기(텀)
    setPhase('ending_wait');

    scheduleTimeout(() => {
      if (montageMemories.length > 0) {
        // 1. 가로 연결 트랙 주마등 몽타주 (종료 시 onMontageComplete 콜백으로 순백 시퀀스 진입)
        setPhase('ending_montage');
      } else {
        startWhiteAndRevealSequence();
      }
    }, TIMING.arrivalPauseMs);
  }, [
    clearSequenceTimers,
    clearTransientTimers,
    montageMemories.length,
    scheduleTimeout,
    startWhiteAndRevealSequence,
    totalSteps,
  ]);

  // 주마등 오버레이 닫기 (걸음 수 증가 없음)
  const dismissOverlay = useCallback(() => {
    if (phase !== 'overlay' || isClosingOverlay) return;
    setIsClosingOverlay(true);
    if (overlayCloseTimerRef.current !== null) {
      window.clearTimeout(overlayCloseTimerRef.current);
    }
    overlayCloseTimerRef.current = window.setTimeout(() => {
      setActiveMemoryIndex(null);
      setIsClosingOverlay(false);
      setPhase('page1');
      overlayCloseTimerRef.current = null;
    }, TIMING.overlayOutMs);
  }, [phase, isClosingOverlay]);

  // 1걸음 전진 처리
  const advanceStep = useCallback(() => {
    if (phase !== 'page1') return;

    const nextStep = Math.min(totalSteps, step + 1);
    setStep(nextStep);

    // 한 걸음마다 오른발 ↔ 왼발 교대 후 정지 포즈로 복귀
    const nextPose: CharacterPose = nextStep % 2 === 1 ? 'walkRight' : 'walkLeft';
    setPose(nextPose);
    if (poseTimerRef.current !== null) {
      window.clearTimeout(poseTimerRef.current);
    }
    poseTimerRef.current = window.setTimeout(() => {
      setPose('idle');
      poseTimerRef.current = null;
    }, TIMING.walkPoseHoldMs);

    // 도착 걸음 도달 → 입력 잠금 후 엔딩 시퀀스 시작
    if (nextStep >= totalSteps) {
      startEndingSequence();
      return;
    }

    // 조건 충족 걸음 → 주마등 1장 노출
    const matchedMemoryIndex = schedule.triggerMap.get(nextStep);
    if (matchedMemoryIndex !== undefined) {
      setIsClosingOverlay(false);
      setActiveMemoryIndex(matchedMemoryIndex);
      setPhase('overlay');
    }
  }, [phase, schedule.triggerMap, startEndingSequence, step, totalSteps]);

  // 통합 전진 입력 핸들러 (터치/클릭/ArrowRight 공통)
  const handleForwardInput = useCallback(() => {
    // 엔딩 연출 중 및 2페이지에서는 입력 차단
    if (phase === 'overlay') {
      dismissOverlay();
      return;
    }
    if (phase === 'page1') {
      advanceStep();
    }
  }, [advanceStep, dismissOverlay, phase]);

  // 키보드 입력 처리: ArrowRight만 허용 (후진 키는 무시), Shift+P로 미리보기 토글
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.shiftKey && event.key.toLowerCase() === 'p') {
        event.preventDefault();
        setPreviewOpen((prev) => !prev);
        return;
      }

      if (event.key === 'ArrowRight') {
        event.preventDefault();
        if (event.repeat) return;
        handleForwardInput();
      }
      // ArrowLeft / Backspace 등 후진 입력은 의도적으로 차단(무시)
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleForwardInput]);

  // 미리보기 패널 액션
  const handleReset = useCallback(() => {
    clearSequenceTimers();
    clearTransientTimers();
    setPhase('page1');
    setStep(0);
    setPose('idle');
    setActiveMemoryIndex(null);
    setIsClosingOverlay(false);
    setWhiteOpacity(0);
    setLine1Visible(false);
    setLine2Visible(false);
    setSplitOpen(false);
  }, [clearSequenceTimers, clearTransientTimers]);

  const handleStepJump = useCallback(
    (targetStep: number) => {
      clearSequenceTimers();
      clearTransientTimers();
      const clamped = Math.max(0, Math.min(totalSteps, Math.floor(targetStep)));
      setWhiteOpacity(0);
      setLine1Visible(false);
      setLine2Visible(false);
      setSplitOpen(false);
      setIsClosingOverlay(false);
      setPose('idle');
      setStep(clamped);

      if (clamped >= totalSteps) {
        startEndingSequence();
        return;
      }

      const matchedIdx = schedule.triggerMap.get(clamped);
      if (matchedIdx !== undefined) {
        setActiveMemoryIndex(matchedIdx);
        setPhase('overlay');
      } else {
        setActiveMemoryIndex(null);
        setPhase('page1');
      }
    },
    [clearSequenceTimers, clearTransientTimers, schedule.triggerMap, startEndingSequence, totalSteps],
  );

  const handleOpenNextMemory = useCallback(() => {
    if (!schedule.enabled || schedule.triggerSteps.length === 0) return;
    const nextTriggerStep =
      schedule.triggerSteps.find((triggerStep) => triggerStep > step) ?? schedule.triggerSteps[0];
    handleStepJump(nextTriggerStep);
  }, [handleStepJump, schedule.enabled, schedule.triggerSteps, step]);

  const handleJumpToPage2 = useCallback(() => {
    clearSequenceTimers();
    clearTransientTimers();
    setStep(totalSteps);
    setPose('idle');
    setActiveMemoryIndex(null);
    setIsClosingOverlay(false);
    setWhiteOpacity(0);
    setLine1Visible(false);
    setLine2Visible(false);
    setSplitOpen(true);
    setPhase('page2');
  }, [clearSequenceTimers, clearTransientTimers, totalSteps]);

  const handleChangeTotalSteps = useCallback(
    (nextTotal: number) => {
      setTotalSteps(nextTotal);
      if (step >= nextTotal) {
        setStep(Math.max(0, nextTotal - 1));
      }
      if (phase === 'overlay') {
        setActiveMemoryIndex(null);
        setPhase('page1');
      }
    },
    [phase, step],
  );

  const handleChangeMemoryCount = useCallback(
    (nextCount: number) => {
      setMemoryCount(nextCount);
      if (activeMemoryIndex !== null && activeMemoryIndex >= nextCount) {
        setActiveMemoryIndex(null);
        setPhase('page1');
      }
    },
    [activeMemoryIndex],
  );

  // 캐릭터 좌표 계산 (배경 패딩 200px 내부 영역 기준)
  const innerWidth = CANVAS_WIDTH - STAGE_PADDING * 2;
  const maxTravelX = Math.max(0, innerWidth - CHARACTER_SIZE.width * 2 - CHARACTER_MEETING_GAP);
  const progress = getProgressRatio(step, totalSteps);
  const char1X = maxTravelX * progress;
  // 수직 중앙 기준으로 상하 200px 패딩(및 상단 안내문구 여백)을 벗어나지 않게 오프셋 제한
  const maxVerticalOffset = Math.max(0, (CANVAS_HEIGHT - STAGE_PADDING * 2 - CHARACTER_SIZE.height) / 2);
  const clampedVerticalOffsetY = Math.max(
    -maxVerticalOffset,
    Math.min(maxVerticalOffset, CHARACTER_VERTICAL_OFFSET_Y),
  );

  const char1Src =
    pose === 'walkRight'
      ? ASSETS.char1WalkRight
      : pose === 'walkLeft'
        ? ASSETS.char1WalkLeft
        : ASSETS.char1Idle;

  const isInputInteractive = phase === 'page1' || phase === 'overlay';
  // 순백 커튼이 100% 덮인 이후(ending_line1~)에 bgPage2로 교체해 전환이 비치지 않도록 처리
  const showPage2Background =
    phase === 'ending_line1' ||
    phase === 'ending_line2' ||
    phase === 'ending_split' ||
    phase === 'page2';
  const showCharacters =
    phase === 'page1' ||
    phase === 'overlay' ||
    phase === 'ending_wait' ||
    phase === 'ending_montage' ||
    phase === 'ending_white';
  const showTopNotice = phase === 'page1' || phase === 'overlay' || phase === 'ending_wait';
  const activeMemory =
    phase === 'overlay' && activeMemoryIndex !== null ? activeMemories[activeMemoryIndex] : null;

  return (
    <main
      className={`relative flex h-dvh w-screen items-center justify-center overflow-hidden bg-[#0B0C0E] ${
        isInputInteractive ? 'cursor-pointer' : 'cursor-default'
      }`}
      onClick={handleForwardInput}
      aria-label="1000일 기념 인터랙티브 무대"
    >
      {/* 기준 해상도 2950 × 1630 비율 유지 스케일링 캔버스 (모든 기기에서 잘림 없이 표시) */}
      <div
        className="relative shrink-0 overflow-hidden bg-[#1A1B1F] shadow-2xl"
        style={{
          width: `${CANVAS_WIDTH}px`,
          height: `${CANVAS_HEIGHT}px`,
          transform: `scale(${stageScale})`,
          transformOrigin: 'center center',
        }}
      >
        {/* 배경 레이어 (1페이지 ↔ 2페이지) */}
        <ResilientImage
          src={showPage2Background ? ASSETS.bgPage2 : ASSETS.bgPage1}
          alt={showPage2Background ? '2페이지 배경' : '1페이지 배경'}
          fallbackColor={showPage2Background ? '#4D3F4B' : '#6E737B'}
          fallbackLabel={showPage2Background ? '2페이지 배경' : '1페이지 배경'}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />

        {/* 패딩 200px 적용 영역: 상단 안내 문구 + 캐릭터(수직 중앙) + 2페이지 하단 문구 */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{ padding: `${STAGE_PADDING}px` }}
        >
          {/* 상단 고정 안내 문구 */}
           <div className="flex w-full justify-center -mt-[80px]">
            {showTopNotice && (
              <p
                className="max-w-[2380px] text-center text-[48px] leading-[1.45] font-medium tracking-[-0.015em]"
                style={{
                  color: TOP_NOTICE_COLOR,
                  textShadow: '0 2px 20px rgba(0,0,0,0.45)',
                  textWrap: 'balance',
                }}
              >
                {TOP_NOTICE_TEXT}
              </p>
            )}
          </div>

          {/* 캐릭터 이동 레일: 2950 × 1630 캔버스 기준 수직 중앙 정렬 (패딩 200px 내부 유지) */}
          {showCharacters && (
            <div
              className="absolute top-1/2"
              style={{
                left: `${STAGE_PADDING}px`,
                right: `${STAGE_PADDING}px`,
                height: `${CHARACTER_SIZE.height}px`,
                transform: `translate3d(0, calc(-50% + ${clampedVerticalOffsetY}px), 0)`,
              }}
            >
              {/* 1번 캐릭터: 왼쪽 시작 → 진행률(step / TOTAL_STEPS)에 따라 2번 쪽으로 이동 */}
              <div
                className="absolute top-0 left-0 will-change-transform"
                style={{
                  width: `${CHARACTER_SIZE.width}px`,
                  height: `${CHARACTER_SIZE.height}px`,
                  transform: `translate3d(${char1X}px, 0, 0)`,
                  transition: `transform ${TIMING.walkMoveMs}ms cubic-bezier(0.22, 1, 0.36, 1)`,
                }}
              >
                <ResilientImage
                  src={char1Src}
                  alt="1번 캐릭터"
                  fallbackColor="#4A4A4A"
                  fallbackLabel="1"
                  className="h-full w-full object-contain"
                />
              </div>

              {/* 2번 캐릭터: 오른쪽 고정 */}
              <div
                className="absolute top-0 right-0"
                style={{
                  width: `${CHARACTER_SIZE.width}px`,
                  height: `${CHARACTER_SIZE.height}px`,
                }}
              >
                <ResilientImage
                  src={ASSETS.char2Idle}
                  alt="2번 캐릭터"
                  fallbackColor="#333333"
                  fallbackLabel="2"
                  className="h-full w-full object-contain"
                />
              </div>
            </div>
          )}

          {/* 2페이지 하단 흰색 문구 (캐릭터 미노출) */}
          {phase === 'page2' && (
            <div
              className="absolute flex justify-center"
              style={{
                left: `${STAGE_PADDING}px`,
                right: `${STAGE_PADDING}px`,
                bottom: `${STAGE_PADDING}px`,
              }}
            >
              <p
                className="animate-caption-rise whitespace-pre font-serif text-[72px] font-medium tracking-[0.06em] text-white"
                style={{
                  textShadow: '0 4px 28px rgba(0,0,0,0.48)',
                }}
              >
                {SECOND_PAGE_CAPTION}
              </p>
            </div>
          )}
        </div>

        {/* 주마등 사진 오버레이 (200px 패딩 미적용, 2950×1630 기준 비율 유지 최대 배치) */}
        {activeMemory && (
          <MemoryOverlay
            key={`${activeMemory.src}-${activeMemoryIndex}`}
            memory={activeMemory}
            isClosing={isClosingOverlay}
          />
        )}

        {/* 도착 연출 시퀀스 (0.5s 대기 → 가로 연결 주마등 트랙 → 순백 → 대사 1 → 대사 2 → 분할 개방) */}
        <EndingSequence
          phase={phase}
          memories={montageMemories}
          imageDimensions={imageDimensions}
          onMontageComplete={startWhiteAndRevealSequence}
          line1Visible={line1Visible}
          line2Visible={line2Visible}
          whiteOpacity={whiteOpacity}
          splitOpen={splitOpen}
        />
      </div>

      {/* 개발/테스트용 미리보기 패널 (무대 외부 배치) */}
      <PreviewPanel
        isOpen={previewOpen}
        onToggle={() => setPreviewOpen((prev) => !prev)}
        phase={phase}
        step={step}
        totalSteps={totalSteps}
        stepIntervalOverride={stepIntervalOverride}
        memoryCount={memoryCount}
        maxMemoryCount={validMemories.length}
        activeMemoryIndex={activeMemoryIndex}
        schedule={schedule}
        onStepJump={handleStepJump}
        onOpenNextMemory={handleOpenNextMemory}
        onTriggerEnding={startEndingSequence}
        onJumpToPage2={handleJumpToPage2}
        onReset={handleReset}
        onChangeTotalSteps={handleChangeTotalSteps}
        onChangeIntervalOverride={setStepIntervalOverride}
        onChangeMemoryCount={handleChangeMemoryCount}
      />
    </main>
  );
}
