import React, { useCallback, useEffect, useRef, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowLeft01Icon, Mic01Icon } from '@hugeicons/core-free-icons';
import { Trash2, Mic, AlertCircle } from 'lucide-react';
import type { Language } from '../../types/platform';

const LOOP = 4.8;
const SYLLABLES: Array<[number, number, number]> = [
  [0.1, 0.16, 0.9],
  [0.3, 0.12, 0.7],
  [0.5, 0.2, 1],
  [0.95, 0.14, 0.8],
  [1.15, 0.1, 0.6],
  [1.3, 0.22, 0.95],
  [1.9, 0.16, 0.85],
  [2.12, 0.12, 0.7],
  [2.3, 0.18, 0.9],
  [2.55, 0.1, 0.5],
  [3.05, 0.24, 1],
  [3.4, 0.12, 0.75],
  [3.6, 0.16, 0.9],
];
const MIC_BINS: Array<[number, number]> = [
  [1, 4],
  [4, 11],
  [11, 33],
];
const MIC_GAIN = 2.2;
const DT_MAX = 0.05;
const SLIDE_MIN = 4;
const WAVE_EVERY = 4;
const WAVE_MAX = 80;

export interface VoiceRecordingResult {
  blob: Blob;
  file: File;
  mimeType: string;
  filename: string;
  durationSeconds: number;
  size: number;
  objectUrl: string;
}

interface VoiceAudioState {
  ctx: AudioContext;
  stream: MediaStream | null;
  src: MediaStreamAudioSourceNode | null;
  analyser: AnalyserNode | null;
  buf: Uint8Array<ArrayBuffer> | null;
  recorder: MediaRecorder | null;
  chunks: BlobPart[];
  mimeType: string;
}

const simulatedLevel = (t: number) => {
  const u = t % LOOP;
  let a = 0.06;
  for (const [s, d, p] of SYLLABLES) {
    const x = (u - s) / d;
    if (x >= 0 && x <= 1) a = Math.max(a, p * 0.5 * (1 - Math.cos(2 * Math.PI * x)));
  }
  return a * (0.7 + 0.3 * Math.abs(Math.sin(2 * Math.PI * 7.1 * u)));
};

const micLevel = (analyser: AnalyserNode, buf: Uint8Array<ArrayBuffer>) => {
  analyser.getByteFrequencyData(buf);
  let total = 0;
  for (const [lo, hi] of MIC_BINS) {
    let s = 0;
    for (let i = lo; i < hi; i += 1) s += buf[i];
    total += s / ((hi - lo) * 255);
  }
  return (total / MIC_BINS.length) * MIC_GAIN;
};

interface InternalVoiceState {
  listening: boolean;
  pointerId: number | null;
  ownPress: boolean;
  downX: number;
  sliding: boolean;
  hist: number[];
  tick: number;
  acc: number;
  downAt: number;
  startedAt: number;
  raf: number;
  last: number;
  env: number;
  t0: number;
  audio: VoiceAudioState | null;
  cancelNextStop: boolean;
}

const drawWave = (
  s: InternalVoiceState,
  canvas: HTMLCanvasElement,
  level: number,
  color: string,
  floor: number
) => {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const rect = canvas.getBoundingClientRect();
  const W = Math.max(1, Math.round(rect.width * dpr));
  const H = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== W || canvas.height !== H) {
    canvas.width = W;
    canvas.height = H;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  s.acc = Math.max(s.acc, level);
  s.tick = (s.tick + 1) % WAVE_EVERY;
  if (s.tick === 0) {
    s.hist.push(s.acc);
    s.acc = 0;
    if (s.hist.length > WAVE_MAX) s.hist.shift();
  }
  const bw = 2 * dpr;
  const step = 3 * dpr;
  const shift = (s.tick / WAVE_EVERY) * step;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = color;
  for (let i = 0; i < s.hist.length; i += 1) {
    const v = s.hist[s.hist.length - 1 - i];
    const x = W - (i + 1) * step - shift;
    if (x + bw < 0) break;
    const h = Math.max(bw, (floor + (1 - floor) * v) * H);
    const t = Math.min(1, Math.max(0, (x + bw / 2) / (W * 0.55)));
    const fade = t * t * (3 - 2 * t);
    ctx.globalAlpha = (0.35 + 0.65 * v) * fade;
    ctx.beginPath();
    ctx.roundRect(x, (H - h) / 2, bw, h, bw / 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
};

const clock = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

function negotiateAudioMime(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  for (const m of candidates) {
    if (MediaRecorder.isTypeSupported(m)) return m;
  }
  return '';
}

function extensionForMime(mime: string): string {
  const lower = mime.toLowerCase();
  if (lower.includes('mp4') || lower.includes('m4a')) return 'm4a';
  if (lower.includes('ogg')) return 'ogg';
  if (lower.includes('wav')) return 'wav';
  return 'webm';
}

export interface VoicePillProps {
  accentColor?: string;
  iconColor?: string;
  background?: string;
  size?: number;
  shape?: 'pill' | 'rounded';
  reach?: number;
  showTime?: boolean;
  waveform?: boolean;
  slideToCancel?: boolean;
  cancelDistance?: number;
  attack?: number;
  release?: number;
  sensitivity?: number;
  floor?: number;
  openDuration?: number;
  pressScale?: number;
  mode?: 'auto' | 'hold' | 'toggle';
  holdAfter?: number;
  reactive?: 'simulated' | 'mic';
  maxDurationSeconds?: number;
  disabled?: boolean;
  ariaLabel?: string;
  lang?: Language;
  onStart?: (info: { source: 'simulated' | 'mic' }) => void;
  onStop?: (info: { reason: string; duration: number }) => void;
  onRecorded?: (result: VoiceRecordingResult) => void;
  className?: string;
}

export const VoicePill: React.FC<VoicePillProps> = ({
  accentColor = '#38bdf8',
  iconColor = '#94a3b8',
  background = '#0f172a',
  size = 36,
  shape = 'pill',
  reach = 10,
  showTime = true,
  waveform = true,
  slideToCancel = true,
  cancelDistance = 64,
  attack = 40,
  release = 240,
  sensitivity = 1,
  floor = 0.1,
  openDuration = 200,
  pressScale = 0.95,
  mode = 'auto',
  holdAfter = 300,
  reactive = 'mic',
  maxDurationSeconds = 180,
  disabled = false,
  ariaLabel = 'Record voice message',
  lang = 'ar',
  onStart,
  onStop,
  onRecorded,
  className = '',
}) => {
  const [listening, setListening] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [input, setInput] = useState<'pointer' | 'key'>('pointer');
  const [micError, setMicError] = useState<string | null>(null);
  const [preview, setPreview] = useState<VoiceRecordingResult | null>(null);

  const timeRef = useRef<HTMLSpanElement | null>(null);
  const rootRef = useRef<HTMLButtonElement | null>(null);
  const waveRef = useRef<HTMLCanvasElement | null>(null);

  const st = useRef<InternalVoiceState>({
    listening: false,
    pointerId: null,
    ownPress: false,
    downX: 0,
    sliding: false,
    hist: [],
    tick: 0,
    acc: 0,
    downAt: 0,
    startedAt: 0,
    raf: 0,
    last: 0,
    env: 0,
    t0: 0,
    audio: null,
    cancelNextStop: false,
  });

  const cfg = useRef({
    attack,
    release,
    sensitivity,
    floor,
    mode,
    holdAfter,
    reactive,
    maxDurationSeconds,
    showTime,
    waveform,
    slideToCancel,
    cancelDistance,
    accentColor,
    lang,
    onStart,
    onStop,
    onRecorded,
  });

  cfg.current = {
    attack,
    release,
    sensitivity,
    floor,
    mode,
    holdAfter,
    reactive,
    maxDurationSeconds,
    showTime,
    waveform,
    slideToCancel,
    cancelDistance,
    accentColor,
    lang,
    onStart,
    onStop,
    onRecorded,
  };

  const closeMic = (s: InternalVoiceState) => {
    const a = s.audio;
    if (!a) return;
    if (a.recorder && a.recorder.state !== 'inactive') {
      try {
        a.recorder.stop();
      } catch {
        // ignore stop errors
      }
    }
    a.stream?.getTracks().forEach((t) => t.stop());
    a.src?.disconnect();
    a.stream = null;
    a.src = null;
    a.analyser = null;
    a.buf = null;
  };

  const end = useCallback((reason: string) => {
    const s = st.current;
    const c = cfg.current;
    if (!s.listening) return;
    s.listening = false;
    s.cancelNextStop = reason === 'cancel' || reason === 'mic-denied' || reason === 'unmount';
    closeMic(s);
    setListening(false);
    setInput(reason === 'key' || reason === 'escape' ? 'key' : 'pointer');
    c.onStop?.({ reason, duration: Math.round(performance.now() - s.startedAt) });
  }, []);

  const openMic = async (s: InternalVoiceState) => {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx || !navigator.mediaDevices?.getUserMedia) {
      throw new Error('unsupported');
    }
    if (!s.audio) {
      s.audio = {
        ctx: new Ctx(),
        stream: null,
        src: null,
        analyser: null,
        buf: null,
        recorder: null,
        chunks: [],
        mimeType: '',
      };
    }
    const a = s.audio;
    if (a.ctx.state === 'suspended') {
      await a.ctx.resume();
    }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (!s.listening) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    a.stream = stream;
    a.src = a.ctx.createMediaStreamSource(stream);
    a.analyser = a.ctx.createAnalyser();
    a.analyser.fftSize = 256;
    a.analyser.smoothingTimeConstant = 0;
    a.src.connect(a.analyser);
    a.buf = new Uint8Array(new ArrayBuffer(a.analyser.frequencyBinCount));

    if (typeof MediaRecorder !== 'undefined') {
      const mimeType = negotiateAudioMime();
      a.mimeType = mimeType;
      a.chunks = [];
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      a.recorder = recorder;
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          a.chunks.push(ev.data);
        }
      };
      recorder.onstop = () => {
        if (s.cancelNextStop) {
          s.cancelNextStop = false;
          a.chunks = [];
          return;
        }
        const finalMime = recorder.mimeType || a.mimeType || 'audio/webm';
        const blob = new Blob(a.chunks, { type: finalMime });
        a.chunks = [];
        if (blob.size < 400) return;

        const durationSeconds = Math.max(
          1,
          Math.round((performance.now() - s.startedAt) / 1000)
        );
        const ext = extensionForMime(finalMime);
        const filename = `voice-note-${Date.now()}.${ext}`;
        const file = new File([blob], filename, { type: finalMime });
        const objectUrl = URL.createObjectURL(blob);
        const result: VoiceRecordingResult = {
          blob,
          file,
          mimeType: finalMime,
          filename,
          durationSeconds,
          size: blob.size,
          objectUrl,
        };
        setPreview((prev) => {
          if (prev?.objectUrl) URL.revokeObjectURL(prev.objectUrl);
          return result;
        });
        cfg.current.onRecorded?.(result);
      };
      recorder.start(250);
    }
  };

  const frame = useCallback(
    (now: number) => {
      const s = st.current;
      const c = cfg.current;
      const dt = Math.min((now - s.last) / 1000, DT_MAX);
      s.last = now;
      let target = 0;
      if (s.listening) {
        if (s.audio?.analyser && s.audio.buf) {
          target = micLevel(s.audio.analyser, s.audio.buf);
        } else if (c.reactive !== 'mic') {
          target = simulatedLevel((now - s.t0) / 1000);
        }
      }
      target = Math.min(1, target * c.sensitivity);
      const tau = Math.max(1, target > s.env ? c.attack : c.release) / 1000;
      s.env += (target - s.env) * (1 - Math.exp(-dt / tau));
      if (s.listening && c.showTime && timeRef.current) {
        const elapsedMs = now - s.startedAt;
        if (elapsedMs >= c.maxDurationSeconds * 1000) {
          end('max-duration');
          return;
        }
        const text = clock(elapsedMs);
        if (timeRef.current.textContent !== text) timeRef.current.textContent = text;
      }
      if (s.listening && c.waveform && waveRef.current) {
        drawWave(s, waveRef.current, s.env, c.accentColor, c.floor);
      }
      s.raf = s.listening ? requestAnimationFrame(frame) : 0;
    },
    [end]
  );

  const begin = useCallback(
    (kind: 'pointer' | 'key') => {
      const s = st.current;
      const c = cfg.current;
      if (s.listening || disabled) return;
      setMicError(null);
      s.listening = true;
      s.cancelNextStop = false;
      s.hist = [];
      s.tick = 0;
      s.acc = 0;
      s.env = 0;
      s.startedAt = performance.now();
      s.t0 = s.startedAt;
      s.last = s.startedAt;
      if (timeRef.current) timeRef.current.textContent = '0:00';
      setListening(true);
      setInput(kind);
      if (!s.raf) s.raf = requestAnimationFrame(frame);
      c.onStart?.({ source: c.reactive });
      if (c.reactive === 'mic') {
        openMic(s).catch(() => {
          setMicError(
            c.lang === 'ar'
              ? 'يرجى السماح بالوصول إلى الميكروفون من إعدادات المتصفح.'
              : 'Microphone permission is denied or unavailable.'
          );
          end('mic-denied');
        });
      }
    },
    [disabled, end, frame]
  );

  const settleSlide = () => {
    const s = st.current;
    const root = rootRef.current;
    s.sliding = false;
    if (!root) return;
    delete root.dataset.sliding;
    root.style.setProperty('--vp-slide', '0px');
    root.style.setProperty('--vp-cancel', '0');
  };

  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const s = st.current;
    const c = cfg.current;
    const root = rootRef.current;
    if (!root || s.pointerId !== e.pointerId || !c.slideToCancel || !s.listening || !s.ownPress) {
      return;
    }
    const dx = e.clientX - s.downX;
    if (!s.sliding && dx > -SLIDE_MIN) return;
    s.sliding = true;
    root.dataset.sliding = '';
    const pull = Math.min(c.cancelDistance + 24, Math.max(0, -dx));
    root.style.setProperty('--vp-slide', `${-pull}px`);
    const progress = Math.min(1, pull / c.cancelDistance);
    root.style.setProperty('--vp-cancel', progress.toFixed(3));
    if (progress >= 1) {
      settleSlide();
      end('cancel');
    }
  };

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    const s = st.current;
    if (disabled || e.button !== 0 || !e.isPrimary || s.pointerId !== null) return;
    s.pointerId = e.pointerId;
    s.downX = e.clientX;
    s.downAt = performance.now();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    setPressed(true);
    s.ownPress = !s.listening;
    if (!s.listening) begin('pointer');
  };

  const onPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const s = st.current;
    const c = cfg.current;
    if (e.pointerId !== s.pointerId) return;
    s.pointerId = null;
    setPressed(false);
    if (s.sliding) settleSlide();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    if (!s.listening) return;
    const held = performance.now() - s.downAt;
    const isHold = c.mode === 'hold' || (c.mode === 'auto' && held >= c.holdAfter);
    if (s.ownPress) {
      if (isHold) end('release');
    } else {
      end(held < c.holdAfter ? 'tap' : 'release');
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'Escape') {
      end('escape');
      return;
    }
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
      e.preventDefault();
      if (st.current.listening) end('key');
      else begin('key');
    }
  };

  const onClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (e.detail === 0 && st.current.pointerId === null && !(e.nativeEvent as PointerEvent).pointerType) {
      if (st.current.listening) end('key');
      else begin('key');
    }
  };

  useEffect(() => {
    if (!pressed) return undefined;
    const stop = () => end('blur');
    const onVis = () => {
      if (document.hidden) stop();
    };
    window.addEventListener('blur', stop);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('blur', stop);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [pressed, end]);

  useEffect(() => {
    if (disabled) end('disabled');
  }, [disabled, end]);

  useEffect(() => {
    const s = st.current;
    return () => {
      end('unmount');
      cancelAnimationFrame(s.raf);
      s.audio?.ctx.close().catch(() => {});
    };
  }, [end]);

  const radius = shape === 'rounded' ? Math.round(size * 0.29) : size / 2;
  const hit = Math.max(0, Math.min(10, (44 - size) / 2));
  const timeSize = Math.max(10, Math.round(size * 0.36));
  const clockW = showTime ? Math.round(timeSize * 2.5) + 4 : 0;
  const waveW = waveform ? Math.round(size * 1.9) : 0;
  const extra = clockW + waveW;
  const ar = lang === 'ar';

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
          <Mic className="w-4 h-4 text-cyan-500 shrink-0" />
          <span>
            {listening
              ? ar
                ? 'جاري التسجيل الصوتي... اضغط للإيقاف أو اسحب لليسار للإلغاء'
                : 'Recording... tap to stop or slide left to cancel'
              : ar
              ? 'اضغط للتحدث أو استمر بالضغط لتسجيل رسالة صوتية'
              : 'Tap or hold to record a voice message'}
          </span>
        </div>

        {/* Force internal LTR physics container so horizontal clip-path & slide-left behave reliably */}
        <div dir="ltr" className="inline-flex items-center">
          <button
            type="button"
            disabled={disabled}
            aria-label={ariaLabel}
            aria-pressed={listening}
            className={`voice-pill${className ? ` ${className}` : ''}`}
            data-state={listening ? 'listening' : 'idle'}
            data-pressed={pressed ? '' : undefined}
            data-input={input}
            data-time={showTime ? '' : undefined}
            ref={rootRef}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onLostPointerCapture={onPointerUp}
            onKeyDown={onKeyDown}
            onClick={onClick}
            onContextMenu={(e) => e.preventDefault()}
            style={
              {
                '--vp-accent': accentColor,
                '--vp-icon': iconColor,
                '--vp-bg': background,
                '--vp-size': `${size}px`,
                '--vp-radius': `${radius}px`,
                '--vp-reach': `${reach}px`,
                '--vp-extra': `${extra}px`,
                '--vp-clock-w': `${clockW}px`,
                '--vp-wave-w': `${waveW}px`,
                '--vp-stop': `${Math.round(size * 0.32)}px`,
                '--vp-icon-size': `${Math.round(size * 0.54)}px`,
                '--vp-time-size': `${timeSize}px`,
                '--vp-open': `${openDuration}ms`,
                '--vp-press': pressScale,
                '--vp-hit': `${hit}px`,
              } as React.CSSProperties
            }
          >
            <span className="voice-pill__capsule" aria-hidden="true" />
            {waveform ? <canvas ref={waveRef} className="voice-pill__wave" aria-hidden="true" /> : null}
            {slideToCancel ? (
              <span className="voice-pill__cancel" aria-hidden="true">
                <HugeiconsIcon icon={ArrowLeft01Icon} size={12} strokeWidth={2.2} />
                <span>{ar ? 'إلغاء' : 'Cancel'}</span>
              </span>
            ) : null}
            {showTime ? (
              <span ref={timeRef} className="voice-pill__time" aria-hidden="true">
                0:00
              </span>
            ) : null}
            <span className="voice-pill__glyph">
              <span className="voice-pill__mic">
                <HugeiconsIcon icon={Mic01Icon} size={Math.round(size * 0.54)} strokeWidth={2} />
              </span>
              <span className="voice-pill__stop" aria-hidden="true" />
            </span>
          </button>
        </div>
      </div>

      {micError && (
        <div className="flex items-center gap-2 text-xs text-rose-500 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{micError}</span>
        </div>
      )}

      {preview && (
        <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl border border-cyan-500/30 bg-cyan-500/5 dark:bg-cyan-950/20">
          <audio controls src={preview.objectUrl} className="h-8 max-w-full flex-1" />
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono text-slate-500 tabular-nums">
              {preview.durationSeconds}s
            </span>
            <button
              type="button"
              onClick={() => {
                if (preview.objectUrl) URL.revokeObjectURL(preview.objectUrl);
                setPreview(null);
              }}
              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10"
              aria-label={ar ? 'حذف التسجيل' : 'Remove voice recording'}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default VoicePill;
