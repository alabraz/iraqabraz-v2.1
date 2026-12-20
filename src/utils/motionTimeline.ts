export const CONTACT_SEQUENCE_DURATION = 10;
export const HOW_WE_WORK_DURATION = 15;
export const TEAM_SHOWCASE_DURATION = 15;
export const REACH_TIMELINE_DURATION = 30;

export function wrapTime(tSec: number, duration: number): number {
  if (!Number.isFinite(tSec) || duration <= 0) return 0;
  const mod = tSec % duration;
  return mod < 0 ? mod + duration : mod;
}

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export interface ContactSequenceNotification {
  id: 'slider' | 'gravity' | 'messages';
  title: string;
  body: string;
  progress: number;
  visible: boolean;
}

export interface ContactSequenceState {
  t: number;
  phase:
    | 'toggle'
    | 'slider'
    | 'notifications'
    | 'expand_reply'
    | 'typing'
    | 'send'
    | 'pullback';
  toggleOn: boolean;
  ballFree: boolean;
  ballX: number; // 0..1 normalized scene X
  ballY: number; // 0..1 normalized scene Y
  ballScale: number;
  sliderValue: number; // 0..100
  cursorX: number; // 0..1
  cursorY: number; // 0..1
  cursorPressed: boolean;
  notifications: ContactSequenceNotification[];
  replyExpanded: number; // 0..1
  typedText: string;
  activeKey: string | null;
  returnPressed: boolean;
  sendActive: boolean;
  sentFlash: number; // 0..1
  cameraScale: number;
  cameraX: number; // % offset
  cameraY: number; // % offset
  loopFade: number; // 1 = full crisp, slight blend at reset boundary
}

const TARGET_WORD = 'retry';

export function getContactSequenceState(tSec: number): ContactSequenceState {
  const t = wrapTime(tSec, CONTACT_SEQUENCE_DURATION);

  // Subtle seamless boundary reset: last 0.45s gently returns UI to calm resting state
  const resetBlend = t >= 9.35 ? easeInOutCubic((t - 9.35) / 0.65) : 0;

  let phase: ContactSequenceState['phase'] = 'toggle';
  if (t < 1.2) phase = 'toggle';
  else if (t < 3.15) phase = 'slider';
  else if (t < 5.25) phase = 'notifications';
  else if (t < 6.05) phase = 'expand_reply';
  else if (t < 7.95) phase = 'typing';
  else if (t < 8.75) phase = 'send';
  else phase = 'pullback';

  const toggleOn = t >= 0.62 && t < 9.7;
  const ballFree = t >= 0.68 && t < 9.6;

  // Ball trajectory: rests inside toggle (0.28, 0.25), drops to slider rail (0.24, 0.44), pushes slider to 100 (0.76, 0.44)
  let ballX = 0.25;
  let ballY = 0.24;
  let ballScale = 1;
  let sliderRaw = 0;

  if (t < 0.62) {
    ballX = 0.25;
    ballY = 0.24;
  } else if (t < 1.35) {
    const p = easeOutCubic((t - 0.62) / 0.73);
    ballX = lerp(0.25, 0.23, p);
    ballY = lerp(0.24, 0.44, p * p);
    ballScale = 1 + Math.sin(p * Math.PI) * 0.14;
  } else if (t < 3.05) {
    const p = easeInOutCubic((t - 1.35) / 1.7);
    ballX = lerp(0.23, 0.77, p);
    ballY = 0.44 - Math.sin(p * Math.PI) * 0.015;
    sliderRaw = p * 100;
  } else if (t < 9.35) {
    const settle = clamp01((t - 3.05) / 0.5);
    ballX = lerp(0.77, 0.8, easeOutCubic(settle));
    ballY = lerp(0.44, 0.48, easeOutCubic(settle));
    sliderRaw = 100;
  } else {
    ballX = lerp(0.8, 0.25, resetBlend);
    ballY = lerp(0.48, 0.24, resetBlend);
    sliderRaw = lerp(100, 0, resetBlend);
  }

  const sliderValue = Math.round(sliderRaw);

  // Staggered notifications
  const makeNotif = (
    id: ContactSequenceNotification['id'],
    title: string,
    body: string,
    start: number
  ): ContactSequenceNotification => {
    const inP = easeOutCubic((t - start) / 0.42);
    const visible = t >= start && t < 9.85;
    const progress = visible ? inP * (1 - resetBlend) : 0;
    return { id, title, body, progress, visible };
  };

  const notifications: ContactSequenceNotification[] = [
    makeNotif('slider', 'Slider', 'Reached 100', 3.15),
    makeNotif('gravity', 'Gravity', 'Something is falling', 3.85),
    makeNotif('messages', 'Messages', 'What now?', 4.55),
  ];

  // Reply pill expands 5.25 -> 6.05
  let replyExpanded = 0;
  if (t >= 5.25 && t < 9.35) {
    replyExpanded = easeOutCubic((t - 5.25) / 0.65);
  } else if (t >= 9.35) {
    replyExpanded = lerp(1, 0, resetBlend);
  }

  // Keyboard typing "retry" 6.05 -> 7.95
  let typedText = '';
  let activeKey: string | null = null;
  if (t >= 6.05 && t < 9.35) {
    const step = 0.34;
    const elapsed = t - 6.05;
    const count = Math.min(TARGET_WORD.length, Math.floor(elapsed / step) + 1);
    typedText = TARGET_WORD.slice(0, count);
    if (elapsed < TARGET_WORD.length * step) {
      const idx = Math.min(TARGET_WORD.length - 1, Math.floor(elapsed / step));
      const localP = (elapsed - idx * step) / step;
      activeKey = localP < 0.62 ? TARGET_WORD[idx] : null;
    }
  } else if (t >= 9.35) {
    typedText = resetBlend < 0.35 ? TARGET_WORD : '';
  }

  const returnPressed = t >= 8.0 && t < 8.45;
  const sendActive = t >= 8.08 && t < 9.4;
  const sentFlash =
    t >= 8.15 && t < 8.95 ? Math.sin(clamp01((t - 8.15) / 0.8) * Math.PI) : 0;

  // Cursor guides attention cleanly
  let cursorX = 0.16;
  let cursorY = 0.18;
  let cursorPressed = false;

  if (t < 0.65) {
    const p = easeInOutCubic(t / 0.58);
    cursorX = lerp(0.14, 0.28, p);
    cursorY = lerp(0.16, 0.25, p);
    cursorPressed = t >= 0.54 && t <= 0.72;
  } else if (t < 3.15) {
    const p = easeInOutCubic((t - 0.65) / 2.2);
    cursorX = lerp(0.28, 0.74, p);
    cursorY = lerp(0.25, 0.44, p);
  } else if (t < 5.35) {
    const p = easeInOutCubic((t - 3.15) / 1.9);
    cursorX = lerp(0.74, 0.5, p);
    cursorY = lerp(0.44, 0.72, p);
  } else if (t < 6.05) {
    const p = easeInOutCubic((t - 5.35) / 0.6);
    cursorX = lerp(0.5, 0.44, p);
    cursorY = lerp(0.72, 0.72, p);
    cursorPressed = t >= 5.26 && t <= 5.44;
  } else if (t < 8.0) {
    const p = easeInOutCubic((t - 6.05) / 1.8);
    cursorX = lerp(0.44, 0.72, p);
    cursorY = lerp(0.72, 0.86, p);
  } else if (t < 8.75) {
    cursorX = 0.78;
    cursorY = 0.72;
    cursorPressed = returnPressed;
  } else {
    const p = easeInOutCubic((t - 8.75) / 1.25);
    cursorX = lerp(0.78, 0.14, p);
    cursorY = lerp(0.72, 0.16, p);
  }

  // Camera framing subtly zooms toward active action, then pulls back to full UI
  let cameraScale = 1.0;
  let cameraX = 0;
  let cameraY = 0;
  if (t < 1.2) {
    const p = easeInOutCubic(t / 1.2);
    cameraScale = lerp(1.0, 1.12, p);
    cameraX = lerp(0, 6, p);
    cameraY = lerp(0, 6, p);
  } else if (t < 3.15) {
    const p = easeInOutCubic((t - 1.2) / 1.95);
    cameraScale = lerp(1.12, 1.08, p);
    cameraX = lerp(6, -2, p);
    cameraY = lerp(6, 2, p);
  } else if (t < 5.25) {
    const p = easeInOutCubic((t - 3.15) / 1.2);
    cameraScale = lerp(1.08, 1.04, p);
    cameraX = lerp(-2, -1, p);
    cameraY = lerp(2, -1, p);
  } else if (t < 8.55) {
    const p = easeInOutCubic((t - 5.25) / 1.1);
    cameraScale = lerp(1.04, 1.1, p);
    cameraX = lerp(-1, 0, p);
    cameraY = lerp(-1, -5, p);
  } else {
    const p = easeInOutCubic((t - 8.55) / 1.45);
    cameraScale = lerp(1.1, 1.0, p);
    cameraX = lerp(0, 0, p);
    cameraY = lerp(-5, 0, p);
  }

  const loopFade = t > 9.65 ? lerp(1, 0.92, (t - 9.65) / 0.35) : 1;

  return {
    t,
    phase,
    toggleOn,
    ballFree,
    ballX,
    ballY,
    ballScale,
    sliderValue,
    cursorX,
    cursorY,
    cursorPressed,
    notifications,
    replyExpanded,
    typedText,
    activeKey,
    returnPressed,
    sendActive,
    sentFlash,
    cameraScale,
    cameraX,
    cameraY,
    loopFade,
  };
}

export interface HowWeWorkState {
  t: number;
  activeStageIndex: number; // 0..6
  stageProgress: number; // 0..1 within active stage
  overallProgress: number; // 0..1 across full 15s loop
}

export const HOW_WE_WORK_STAGE_COUNT = 7;

export function getHowWeWorkState(tSec: number): HowWeWorkState {
  const t = wrapTime(tSec, HOW_WE_WORK_DURATION);
  const overallProgress = t / HOW_WE_WORK_DURATION;
  const stageDuration = HOW_WE_WORK_DURATION / HOW_WE_WORK_STAGE_COUNT;
  const activeStageIndex = Math.min(
    HOW_WE_WORK_STAGE_COUNT - 1,
    Math.floor(t / stageDuration)
  );
  const stageProgress = clamp01(
    (t - activeStageIndex * stageDuration) / stageDuration
  );
  return { t, activeStageIndex, stageProgress, overallProgress };
}

export interface TeamShowcaseState {
  t: number;
  activeIndex: number;
  nextIndex: number;
  slideProgress: number;
  overallProgress: number;
}

export function getTeamShowcaseState(
  tSec: number,
  memberCount: number
): TeamShowcaseState {
  const count = Math.max(0, Math.floor(memberCount));
  const t = wrapTime(tSec, TEAM_SHOWCASE_DURATION);
  const overallProgress = t / TEAM_SHOWCASE_DURATION;
  if (count === 0) {
    return { t, activeIndex: 0, nextIndex: 0, slideProgress: 0, overallProgress };
  }
  const slotDuration = TEAM_SHOWCASE_DURATION / count;
  const activeIndex = Math.min(count - 1, Math.floor(t / slotDuration));
  const nextIndex = (activeIndex + 1) % count;
  const slideProgress = clamp01((t - activeIndex * slotDuration) / slotDuration);
  return { t, activeIndex, nextIndex, slideProgress, overallProgress };
}

export interface ReachTimelineState {
  t: number;
  chapterIndex: number; // 0..4 across 30s (6s per chapter)
  chapterProgress: number; // 0..1
  overallProgress: number; // 0..1
  orbitAngle: number; // radians, full revolution over 30s
  cameraElevation: number; // subtle smooth arc
}

export const REACH_CHAPTER_COUNT = 5;

export function getReachTimelineState(tSec: number): ReachTimelineState {
  const t = wrapTime(tSec, REACH_TIMELINE_DURATION);
  const overallProgress = t / REACH_TIMELINE_DURATION;
  const chapterDuration = REACH_TIMELINE_DURATION / REACH_CHAPTER_COUNT;
  const chapterIndex = Math.min(
    REACH_CHAPTER_COUNT - 1,
    Math.floor(t / chapterDuration)
  );
  const chapterProgress = clamp01(
    (t - chapterIndex * chapterDuration) / chapterDuration
  );
  const orbitAngle = overallProgress * Math.PI * 2;
  const cameraElevation = 0.34 + Math.sin(overallProgress * Math.PI * 2) * 0.08;
  return {
    t,
    chapterIndex,
    chapterProgress,
    overallProgress,
    orbitAngle,
    cameraElevation,
  };
}

export const HOW_WE_WORK_SCROLL_STAGE_COUNT = 6;

export interface HowWeWorkScrollState {
  progress: number; // 0..1 clamped
  stageIndex: number; // 0..5
  stageProgress: number; // 0..1 inside active stage
  discoverWeight: number;
  analyzeWeight: number;
  planWeight: number;
  buildWeight: number;
  launchWeight: number;
  growWeight: number;
}

export function getHowWeWorkScrollState(rawProgress: number): HowWeWorkScrollState {
  const progress = clamp01(rawProgress);
  const scaled = progress * HOW_WE_WORK_SCROLL_STAGE_COUNT;
  const stageIndex = Math.min(
    HOW_WE_WORK_SCROLL_STAGE_COUNT - 1,
    Math.floor(scaled)
  );
  const stageProgress =
    stageIndex === HOW_WE_WORK_SCROLL_STAGE_COUNT - 1 && progress >= 1
      ? 1
      : clamp01(scaled - stageIndex);

  const ramp = (start: number, span = 0.14) =>
    easeOutCubic(clamp01((progress - start) / span));

  return {
    progress,
    stageIndex,
    stageProgress,
    discoverWeight: ramp(0.0, 0.1),
    analyzeWeight: ramp(0.14, 0.15),
    planWeight: ramp(0.31, 0.15),
    buildWeight: ramp(0.48, 0.16),
    launchWeight: ramp(0.66, 0.15),
    growWeight: ramp(0.82, 0.16),
  };
}

