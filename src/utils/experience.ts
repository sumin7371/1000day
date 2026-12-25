export interface MemorySchedule {
  /** 주마등 활성화 여부 */
  enabled: boolean;
  /** 계산 모드 */
  mode: 'disabled' | 'auto' | 'override';
  /** 최종 적용된 걸음 간격 (비활성 시 null) */
  interval: number | null;
  /** 걸음 수 → memories 배열 인덱스 매핑 */
  triggerMap: Map<number, number>;
  /** 오름차순으로 정렬된 노출 걸음 목록 */
  triggerSteps: number[];
}

/**
 * 총 걸음 수, 사진 개수, 수동 고정 간격을 기반으로 주마등 노출 스케줄을 계산합니다.
 * - photoCount === 0 또는 totalSteps <= 1이면 오류 없이 주마등을 비활성화합니다.
 * - stepIntervalOverride가 null이면 자동 계산식 Math.max(1, Math.floor((totalSteps - 1) / photoCount))를 사용합니다.
 * - 도착 걸음(totalSteps) 직전(< totalSteps)까지만 주마등을 배정합니다.
 */
export function buildMemorySchedule(
  totalStepsRaw: number,
  photoCountRaw: number,
  stepIntervalOverride: number | null,
): MemorySchedule {
  const totalSteps = Number.isFinite(totalStepsRaw) ? Math.max(1, Math.floor(totalStepsRaw)) : 1;
  const photoCount = Number.isFinite(photoCountRaw) ? Math.max(0, Math.floor(photoCountRaw)) : 0;

  if (photoCount === 0 || totalSteps <= 1) {
    return {
      enabled: false,
      mode: 'disabled',
      interval: null,
      triggerMap: new Map(),
      triggerSteps: [],
    };
  }

  const hasValidOverride =
    stepIntervalOverride !== null &&
    Number.isFinite(stepIntervalOverride) &&
    stepIntervalOverride >= 1;

  const interval = hasValidOverride
    ? Math.max(1, Math.floor(stepIntervalOverride))
    : Math.max(1, Math.floor((totalSteps - 1) / photoCount));

  const triggerMap = new Map<number, number>();
  const triggerSteps: number[] = [];

  for (let i = 0; i < photoCount; i += 1) {
    const stepNumber = (i + 1) * interval;
    if (stepNumber >= totalSteps) {
      break;
    }
    triggerMap.set(stepNumber, i);
    triggerSteps.push(stepNumber);
  }

  return {
    enabled: triggerSteps.length > 0,
    mode: hasValidOverride ? 'override' : 'auto',
    interval,
    triggerMap,
    triggerSteps,
  };
}

/**
 * 진행률(0 ~ 1)을 안전하게 계산합니다.
 */
export function getProgressRatio(step: number, totalSteps: number): number {
  const safeTotal = Math.max(1, Math.floor(totalSteps));
  const clampedStep = Math.max(0, Math.min(safeTotal, step));
  return clampedStep / safeTotal;
}
