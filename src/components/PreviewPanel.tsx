import { ChevronDown, ChevronUp, FastForward, Image as ImageIcon, RotateCcw, SkipForward, SlidersHorizontal, Sparkles } from 'lucide-react';
import { PHASE_LABELS, type StagePhase } from '../types/experience';
import type { MemorySchedule } from '../utils/experience';

interface PreviewPanelProps {
  isOpen: boolean;
  onToggle: () => void;
  phase: StagePhase;
  step: number;
  totalSteps: number;
  stepIntervalOverride: number | null;
  memoryCount: number;
  maxMemoryCount: number;
  activeMemoryIndex: number | null;
  schedule: MemorySchedule;
  onStepJump: (targetStep: number) => void;
  onOpenNextMemory: () => void;
  onTriggerEnding: () => void;
  onJumpToPage2: () => void;
  onReset: () => void;
  onChangeTotalSteps: (value: number) => void;
  onChangeIntervalOverride: (value: number | null) => void;
  onChangeMemoryCount: (value: number) => void;
}

/**
 * 개발/검수용 미리보기 패널
 * - ?preview=1 쿼리 또는 VITE_ENABLE_PREVIEW=true 환경변수로 기본 펼침 가능
 * - 본 무대(2950×1630) 외부에 배치되어 클릭/터치 이벤트가 무대로 전파되지 않습니다.
 */
export function PreviewPanel({
  isOpen,
  onToggle,
  phase,
  step,
  totalSteps,
  stepIntervalOverride,
  memoryCount,
  maxMemoryCount,
  activeMemoryIndex,
  schedule,
  onStepJump,
  onOpenNextMemory,
  onTriggerEnding,
  onJumpToPage2,
  onReset,
  onChangeTotalSteps,
  onChangeIntervalOverride,
  onChangeMemoryCount,
}: PreviewPanelProps) {
  const intervalLabel = !schedule.enabled
    ? '비활성 (사진 없음 또는 걸음 부족)'
    : schedule.mode === 'override'
      ? `수동 고정 · ${schedule.interval}걸음마다`
      : `자동 계산 · ${schedule.interval}걸음마다`;

  return (
    <div
      className="fixed right-3 bottom-3 z-[100] flex flex-col items-end gap-2 font-sans text-xs"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      {isOpen && (
        <aside className="w-[310px] max-w-[calc(100vw-24px)] rounded-xl border border-white/15 bg-[#13151A]/94 p-4 text-slate-100 shadow-2xl backdrop-blur-md">
          <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
            <div className="flex items-center gap-2 font-semibold text-white">
              <SlidersHorizontal className="h-3.5 w-3.5 text-slate-300" />
              <span>미리보기 패널</span>
            </div>
            <button
              type="button"
              onClick={onToggle}
              className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
              aria-label="미리보기 패널 닫기"
            >
              <ChevronDown className="h-4 w-4" />
            </button>
          </div>

          {/* 현재 상태 요약 */}
          <div className="mt-3 space-y-1.5 text-[11px] leading-relaxed text-slate-300">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">현재 상태</span>
              <span className="font-medium text-white">{PHASE_LABELS[phase]}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">진행 걸음</span>
              <span className="font-mono font-medium text-white tabular-nums">
                {step} / {totalSteps}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">주마등 간격</span>
              <span className="text-right font-medium text-slate-200">{intervalLabel}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">노출 걸음</span>
              <span className="max-w-[175px] truncate font-mono text-[10.5px] text-slate-200 tabular-nums">
                {schedule.triggerSteps.length > 0 ? schedule.triggerSteps.join(', ') : '-'}
              </span>
            </div>
            {activeMemoryIndex !== null && (
              <div className="flex items-center justify-between">
                <span className="text-slate-400">열린 주마등</span>
                <span className="font-mono text-white tabular-nums">
                  #{activeMemoryIndex + 1} / {memoryCount}
                </span>
              </div>
            )}
          </div>

          {/* 걸음 수 직접 이동 */}
          <div className="mt-3.5 border-t border-white/10 pt-3">
            <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-400">
              <span>걸음 이동</span>
              <span className="font-mono tabular-nums text-slate-200">{step}걸음</span>
            </div>
            <input
              type="range"
              min={0}
              max={totalSteps}
              value={step}
              onChange={(e) => onStepJump(Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-white/15 accent-white"
            />
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => onStepJump(Math.max(0, step - 1))}
                className="rounded-md bg-white/10 px-2 py-1.5 text-[11px] font-medium text-white transition-colors hover:bg-white/20"
              >
                -1 걸음
              </button>
              <button
                type="button"
                onClick={() => onStepJump(Math.min(totalSteps, step + 1))}
                className="rounded-md bg-white/10 px-2 py-1.5 text-[11px] font-medium text-white transition-colors hover:bg-white/20"
              >
                +1 걸음
              </button>
              <button
                type="button"
                onClick={onOpenNextMemory}
                disabled={!schedule.enabled}
                className="flex items-center justify-center gap-1 rounded-md bg-white/10 px-2 py-1.5 text-[11px] font-medium text-white transition-colors hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ImageIcon className="h-3 w-3" />
                주마등
              </button>
            </div>
          </div>

          {/* 연출 테스트 버튼 */}
          <div className="mt-3 grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={onTriggerEnding}
              className="flex items-center justify-center gap-1.5 rounded-md bg-white px-2.5 py-2 text-[11px] font-semibold text-[#13151A] transition-colors hover:bg-slate-200"
            >
              <Sparkles className="h-3.5 w-3.5" />
              엔딩 시퀀스
            </button>
            <button
              type="button"
              onClick={onJumpToPage2}
              className="flex items-center justify-center gap-1.5 rounded-md bg-white/12 px-2.5 py-2 text-[11px] font-medium text-white transition-colors hover:bg-white/22"
            >
              <SkipForward className="h-3.5 w-3.5" />
              2페이지 보기
            </button>
            <button
              type="button"
              onClick={() => onStepJump(Math.max(0, totalSteps - 1))}
              className="flex items-center justify-center gap-1.5 rounded-md bg-white/10 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition-colors hover:bg-white/20"
            >
              <FastForward className="h-3.5 w-3.5" />
              도착 직전
            </button>
            <button
              type="button"
              onClick={onReset}
              className="flex items-center justify-center gap-1.5 rounded-md bg-white/10 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition-colors hover:bg-white/20"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              처음으로
            </button>
          </div>

          {/* 설정값 임시 테스트 */}
          <div className="mt-3.5 space-y-2 border-t border-white/10 pt-3 text-[11px]">
            <div className="text-[10.5px] text-slate-400">
              실시간 테스트 값 (새로고침 시 기본 설정 복구)
            </div>
            <div className="grid grid-cols-3 gap-2">
              <label className="flex flex-col gap-1">
                <span className="text-slate-400">총 걸음</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={totalSteps}
                  onChange={(e) => {
                    const parsed = Number(e.target.value);
                    if (Number.isFinite(parsed)) {
                      onChangeTotalSteps(Math.max(1, Math.min(100, Math.floor(parsed))));
                    }
                  }}
                  className="rounded-md border border-white/15 bg-black/30 px-2 py-1 font-mono text-white tabular-nums outline-none focus:border-white/50"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-slate-400">간격 고정</span>
                <input
                  type="number"
                  min={1}
                  max={50}
                  placeholder="자동"
                  value={stepIntervalOverride ?? ''}
                  onChange={(e) => {
                    const raw = e.target.value.trim();
                    if (raw === '') {
                      onChangeIntervalOverride(null);
                      return;
                    }
                    const parsed = Number(raw);
                    if (Number.isFinite(parsed) && parsed >= 1) {
                      onChangeIntervalOverride(Math.min(50, Math.floor(parsed)));
                    }
                  }}
                  className="rounded-md border border-white/15 bg-black/30 px-2 py-1 font-mono text-white placeholder:text-slate-500 tabular-nums outline-none focus:border-white/50"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-slate-400">사진 수</span>
                <input
                  type="number"
                  min={0}
                  max={maxMemoryCount}
                  value={memoryCount}
                  onChange={(e) => {
                    const parsed = Number(e.target.value);
                    if (Number.isFinite(parsed)) {
                      onChangeMemoryCount(Math.max(0, Math.min(maxMemoryCount, Math.floor(parsed))));
                    }
                  }}
                  className="rounded-md border border-white/15 bg-black/30 px-2 py-1 font-mono text-white tabular-nums outline-none focus:border-white/50"
                />
              </label>
            </div>
          </div>
        </aside>
      )}

      {!isOpen && (
        <button
          type="button"
          onClick={onToggle}
          className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#13151A]/75 px-3 py-1.5 text-[11px] font-medium text-white/75 backdrop-blur-sm transition-colors hover:bg-[#13151A]/95 hover:text-white"
          title="미리보기 패널 열기 (Shift + P)"
        >
          <ChevronUp className="h-3.5 w-3.5" />
          <span>미리보기</span>
        </button>
      )}
    </div>
  );
}
