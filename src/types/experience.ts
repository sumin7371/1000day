export type StagePhase =
  | 'page1'
  | 'overlay'
  | 'ending_wait'
  | 'ending_montage'
  | 'ending_white'
  | 'ending_line1'
  | 'ending_line2'
  | 'ending_split'
  | 'page2';

export type CharacterPose = 'idle' | 'walkRight' | 'walkLeft';

export const PHASE_LABELS: Record<StagePhase, string> = {
  page1: '1페이지 · 이동 대기',
  overlay: '1페이지 · 주마등 표시',
  ending_wait: '엔딩 0 · 도착 대기 (0.5초)',
  ending_montage: '엔딩 1 · 주마등 몽타주',
  ending_white: '엔딩 2 · 순백 화면',
  ending_line1: '엔딩 3 · 대사 1',
  ending_line2: '엔딩 4 · 대사 2',
  ending_split: '엔딩 5 · 배경 분할 개방',
  page2: '2페이지 · 1000일 기념',
};
