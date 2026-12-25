/**
 * ============================================================================
 * 인터랙티브 프러포즈 & 1000일 기념 웹 — 통합 설정 파일
 * ----------------------------------------------------------------------------
 * 문구, 걸음 수, 주마등 간격, 이미지 경로를 이 파일 한 곳에서 수정할 수 있습니다.
 * 실제 이미지로 교체할 때는 public/images/ 폴더에 파일을 넣은 뒤 아래 경로만 변경하세요.
 * ============================================================================
 */

export interface MemoryItem {
  /** 이미지 경로 (public/ 기준 루트 상대 경로) */
  src: string;
  /** 대체 텍스트 및 접근성 설명 */
  alt: string;
  /**
   * 캔버스에서 이미지 픽셀 색상을 읽지 못할 때 사용할 대표 색상(HEX).
   * 상단 안내 문구의 반대색/보색 자동 계산 폴백으로 쓰입니다.
   */
  fallbackColor: string;
}

/** 기준 캔버스 해상도 (모든 기기에서 비율 유지 스케일링) */
export const CANVAS_WIDTH = 2950;
export const CANVAS_HEIGHT = 1630;

/**
 * 배경화면 기준 상하좌우 패딩(px)
 * 캐릭터와 상단 안내 문구에만 적용되며, 주마등 사진에는 적용되지 않습니다.
 */
export const STAGE_PADDING = 200;

/**
 * [수정 위치] 캐릭터 원본 크기 / 표시 배율 / 렌더링 크기
 * - 원본 크기: 470 × 560px
 * - 기본 배율: 0.8배 → 표시 크기 376 × 448px (비율 유지, 크롭 없음)
 * - 추후 실제 이미지로 교체할 때는 비율(470:560)과 파일 경로만 맞추면 코드 수정 없이 반영됩니다.
 */
export const CHARACTER_BASE_SIZE = {
  width: 470,
  height: 560,
} as const;

export const CHARACTER_SCALE = 0.8;

export const CHARACTER_SIZE = {
  width: Math.round(CHARACTER_BASE_SIZE.width * CHARACTER_SCALE),
  height: Math.round(CHARACTER_BASE_SIZE.height * CHARACTER_SCALE),
} as const;

/**
 * [수정 위치] 캐릭터 수직 위치 오프셋(px)
 * - 0: 2950 × 1630 캔버스 기준 정확한 수직 중앙(top: 50%, translateY(-50%))
 * - 음수: 중앙보다 위로 이동 / 양수: 중앙보다 아래로 이동
 *   (상하 200px 패딩 및 상단 안내 문구와 겹치지 않도록 자동 제한)
 */
export const CHARACTER_VERTICAL_OFFSET_Y = 0;

/** 도착 시 두 캐릭터가 겹치지 않고 나란히 서는 간격(px) */
export const CHARACTER_MEETING_GAP = 14;

/**
 * [수정 위치] 총 걸음 수
 * 1번 캐릭터가 2번 캐릭터에게 도착하기 위한 총 걸음 수(1클릭/1터치/1화살표 = 1걸음).
 */
export const TOTAL_STEPS = 41;

/**
 * [수정 위치] 주마등 노출 간격 수동 고정값
 * - null: 자동 계산식 사용 → Math.max(1, Math.floor((TOTAL_STEPS - 1) / memories.length))
 *   예) TOTAL_STEPS = 20, 사진 9장 → 2걸음마다 1장씩 노출(2, 4, 6, ..., 18걸음)
 * - 숫자 입력(예: 3): 수동으로 3걸음마다 1장씩 노출
 */
export const STEP_INTERVAL_OVERRIDE: number | null = null;

/**
 * [수정 위치] 1페이지 상단 고정 안내 문구
 */
export const TOP_NOTICE_TEXT =
  '화면터치/오른쪽 화살표를 눌러 전진하세요. 후진은 불가능 합니다. 걸으면서 주마등이 나오니 천천히 가시길 바랍니다.';

/**
 * [수정 위치] 1페이지 상단 안내 문구 색상 (HEX/CSS 색상값)
 */
export const TOP_NOTICE_COLOR = '#FFFFFF';

/**
 * [수정 위치] 주마등 사진이 떠 있을 때 상단 중앙에 표시되는 안내 문구
 * (글자 색상은 현재 사진의 보색/반대색 계열로 자동 계산됩니다.)
 */
export const OVERLAY_HINT_TEXT = '오른쪽 화살표/화면 터치를 통해 계속 이동하세요';

/**
 * [수정 위치] 2페이지 하단 흰색 문구
 */
export const SECOND_PAGE_CAPTION = ' 1000일 기념 ';

/**
 * [수정 위치] 도착 후 순백 화면에서 순서대로 재생되는 대사
 */
export const PROPOSAL_LINES = {
  line1: '나와 결혼해주시겠습니까?',
  line2: '네!',
} as const;

/**
 * 연출 타이밍 설정(ms)
 */
export const TIMING = {
  /** 걸음 이동 애니메이션 시간 */
  walkMoveMs: 280,
  /** 이동 후 정지 포즈(char1Idle)로 돌아오기까지 대기 시간 */
  walkPoseHoldMs: 420,
  /** 주마등 사진 등장 페이드/스케일 시간 */
  overlayInMs: 220,
  /** 주마등 사진 닫기 페이드 시간 */
  overlayOutMs: 180,
  /** [수정 위치] 마지막 걸음(TOTAL_STEPS) 도착 후 몽타주 시작 전 대기 시간(0.5초) */
  arrivalPauseMs: 500,
  /**
   * [수정 위치] 도착 몽타주 사진 1장당 통과 기준 시간(기본 600ms = 약 0.6s)
   * 기존 0.3s(300ms) 대비 2배 느리게 설정되어 있습니다.
   * MONTAGE_SPEED_PX_PER_SEC가 null일 때 전체 트랙 이동 시간 계산에 사용됩니다.
   */
  montagePerPhotoMs: 600,
  /** 몽타주 이후 순백 화면 페이드인 시간 */
  whiteFadeInMs: 420,
  /** 순백 화면 유지 후 대사 1 시작 전 호흡 */
  whiteHoldBeforeLine1Ms: 320,
  /** 대사 1 페이드인(0.3s) → 유지(3.0s) → 페이드아웃(0.5s) */
  line1FadeInMs: 300,
  line1HoldMs: 3000,
  line1FadeOutMs: 500,
  /** 대사 1과 대사 2 사이 짧은 호흡 */
  betweenLinesGapMs: 220,
  /** 대사 2 페이드인 → 유지(1.0s) → 페이드아웃 */
  line2FadeInMs: 300,
  line2HoldMs: 1000,
  line2FadeOutMs: 500,
  /** 배경 분할 개방(좌우 열림) 시간 */
  splitRevealMs: 1100,
} as const;

/**
 * [수정 위치] 도착 주마등 몽타주 가로 트랙 설정
 * - MONTAGE_GAP_PX: 앞 사진 오른쪽 변과 다음 사진 왼쪽 변 사이 간격(px, 권장 12~24)
 * - MONTAGE_DIRECTION: 'rtl' (오른쪽 → 왼쪽 이동) / 'ltr' (왼쪽 → 오른쪽 이동)
 * - MONTAGE_SPEED_PX_PER_SEC:
 *   - null: 전체 트랙 거리 / (사진 수 × TIMING.montagePerPhotoMs)로 자동 속도 계산 (장당 약 0.6s)
 *   - 숫자 입력: 지정한 속도(px/s)로 고정 (예: 기존 0.3s 속도 대비 절반 값 입력 시 2배 느림)
 * - MONTAGE_SPEED_MULTIPLIER:
 *   - 1.0: 위 기준 속도 그대로 사용 (기본: 장당 약 0.6s)
 *   - 0.5: 2배 느리게 / 2.0: 2배 빠르게 (배율만 바꿔 손쉽게 조절 가능)
 */
export const MONTAGE_GAP_PX = 18;
export const MONTAGE_DIRECTION: 'rtl' | 'ltr' = 'rtl';
export const MONTAGE_SPEED_PX_PER_SEC: number | null = null;
export const MONTAGE_SPEED_MULTIPLIER = 1.0;

/**
 * [수정 위치] 에셋 교체 슬롯
 * - 허용 확장자: .png, .jpg, .jpeg (대소문자 .PNG, .JPG, .JPEG 포함)
 * - .svg, .webp 등 기타 확장자는 사용하지 않으며 설정에 적혀 있어도 안전하게 폴백/제외 처리됩니다.
 * - public/images/ 폴더에 실제 파일명과 확장자를 그대로 맞춰 넣고 아래 경로에 적으면 바로 적용됩니다.
 */
export const ASSETS = {
  /** 1페이지 배경 (기본: 장식 없는 순수 회색 단색 박스) */
  bgPage1: '/images/bg-page1.png',
  /** 2페이지 배경 (기본: 장식 없는 순수 단색 박스, 1페이지와 다른 색상) */
  bgPage2: '/images/bg-page2.png',
  /** 1번 캐릭터 포즈 3종 (원본 470×560, 0.8배 → 376×448px 단색 더미 박스) */
  char1Idle: '/images/char1-idle.png',
  char1WalkRight: '/images/char1-walk-right.png',
  char1WalkLeft: '/images/char1-walk-left.png',
  /** 2번 캐릭터 멈춤 포즈 1종 (원본 470×560, 0.8배 → 376×448px 단색 더미 박스) */
  char2Idle: '/images/char2-idle.png',
  /**
   * 주마등 이미지 배열 (기본 9장: 빨·주·노·초·파·남·보·핑크·갈색 순수 단색 박스)
   * 사진 개수나 파일명(.png/.jpg/.jpeg/.PNG/.JPG/.JPEG)을 자유롭게 변경하면 노출 간격이 자동으로 재계산됩니다.
   */
  memories: [
    { src: '/images/memory-01.jpg', alt: '주마등 01', fallbackColor: '#D9383A' },
    { src: '/images/memory-02.jpg', alt: '주마등 02', fallbackColor: '#E87A24' },
    { src: '/images/memory-03.jpg', alt: '주마등 03', fallbackColor: '#EBC229' },
    { src: '/images/memory-04.jpg', alt: '주마등 04', fallbackColor: '#2E9B5B' },
    { src: '/images/memory-05.jpg', alt: '주마등 05', fallbackColor: '#2563C8' },
    { src: '/images/memory-06.jpg', alt: '주마등 06', fallbackColor: '#28368C' },
    { src: '/images/memory-07.jpg', alt: '주마등 07', fallbackColor: '#7C3CAD' },
    { src: '/images/memory-08.png', alt: '주마등 08', fallbackColor: '#E05E9B' },
    { src: '/images/memory-09.png', alt: '주마등 09', fallbackColor: '#7D5236' },
    // ▼ 추가된 10~12번 (실제 파일 확장자에 맞게 .png / .jpg 확인)
    { src: '/images/memory-10.png', alt: '주마등 10', fallbackColor: '#4A5568' },
    { src: '/images/memory-11.png', alt: '주마등 11', fallbackColor: '#2B6CB0' },
    { src: '/images/memory-12.png', alt: '주마등 12', fallbackColor: '#9C4221' },
  ] satisfies MemoryItem[],
} as const;
