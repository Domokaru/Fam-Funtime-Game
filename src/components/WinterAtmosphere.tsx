import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';

interface StardustParticle {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  phase: number;
  twinklePhase: number;
  twinkleSpeed: number;
  amp: number;
  baseOpacity: number;
  isStarFlare: boolean;
  tint: string;
}

const STARDUST_TINTS = [
  '244, 196, 48',  // Holiday Gold
  '255, 224, 130', // Champagne Gold
  '255, 241, 184', // Bright Sparkle Gold
  '234, 179, 8',   // Burnished Gold
] as const;

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerRadius: number,
  innerRadius: number,
  fillStyle: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const angle = (i * Math.PI) / 4;
    const radius = i % 2 === 0 ? outerRadius : innerRadius;
    const px = Math.cos(angle) * radius;
    const py = Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
  ctx.restore();
}

/**
 * Ambient gold sparkling stardust canvas behind UI, capped at ~35fps (28ms frame interval).
 * Drifting twinkling golden specks & 4-point star flares; intensified during FINAL_LEADERBOARD.
 * Disabled when prefers-reduced-motion is enabled.
 */
export const AmbientGoldStardustCanvas: React.FC<{ celebrate?: boolean }> = ({
  celebrate = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width;
      canvas.height = height;
    };
    resize();
    window.addEventListener('resize', resize);

    const count = celebrate ? 135 : 74;
    const particles: StardustParticle[] = Array.from({ length: count }, (_, idx) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: celebrate ? 1.5 + Math.random() * 2.8 : 1.0 + Math.random() * 2.2,
      // Gentle magical upward & drifting stardust float
      vy: celebrate ? -(0.35 + Math.random() * 0.95) : -(0.18 + Math.random() * 0.52),
      vx: (Math.random() - 0.5) * 0.28,
      phase: Math.random() * Math.PI * 2,
      twinklePhase: Math.random() * Math.PI * 2,
      twinkleSpeed: 0.045 + Math.random() * 0.075,
      amp: 0.25 + Math.random() * 0.65,
      baseOpacity: 0.35 + Math.random() * 0.55,
      isStarFlare: idx % (celebrate ? 3 : 5) === 0,
      tint: STARDUST_TINTS[idx % STARDUST_TINTS.length],
    }));

    let rafId = 0;
    let lastDraw = 0;
    const FRAME_INTERVAL = 28;

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (now - lastDraw < FRAME_INTERVAL) return;
      lastDraw = now;

      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        p.y += p.vy;
        p.phase += 0.022;
        p.twinklePhase += p.twinkleSpeed;
        p.x += Math.sin(p.phase) * p.amp + p.vx;

        if (p.y < -14) {
          p.y = height + 14;
          p.x = Math.random() * width;
        }
        if (p.x < -14) p.x = width + 14;
        if (p.x > width + 14) p.x = -14;

        const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(p.twinklePhase));
        const alpha = Math.min(0.98, p.baseOpacity * twinkle);

        // Soft golden aura halo
        const haloRadius = p.isStarFlare ? p.r * 3.6 : p.r * 2.4;
        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, haloRadius);
        grad.addColorStop(0, `rgba(${p.tint}, ${alpha * 0.65})`);
        grad.addColorStop(1, `rgba(${p.tint}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, haloRadius, 0, Math.PI * 2);
        ctx.fill();

        if (p.isStarFlare) {
          const outer = p.r * (1.8 + twinkle * 1.1);
          const inner = Math.max(0.7, outer * 0.26);
          drawFourPointStar(ctx, p.x, p.y, outer, inner, `rgba(${p.tint}, ${alpha})`);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * (0.75 + twinkle * 0.45), 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${p.tint}, ${alpha})`;
          ctx.fill();
        }
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [celebrate]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-10 pointer-events-none"
    />
  );
};

// Backwards-compatible alias
export const AmbientSnowCanvas = AmbientGoldStardustCanvas;

const BULB_COLORS = ['#F4C430', '#FFE082', '#E63946', '#2A9D8F'] as const;
const BULB_COUNT = 16;

function buildBlinkPattern(): boolean[][] {
  const frames: boolean[][] = [];
  for (let step = 0; step < 15; step += 1) {
    const row: boolean[] = [];
    let litCount = 0;
    for (let i = 0; i < BULB_COUNT; i += 1) {
      const lit = (i * 7 + step * 5) % 11 < 6;
      row.push(lit);
      if (lit) litCount += 1;
    }
    if (litCount < 5) {
      row[step % BULB_COUNT] = true;
      row[(step + 4) % BULB_COUNT] = true;
      row[(step + 8) % BULB_COUNT] = true;
    }
    if (litCount > BULB_COUNT - 3) {
      row[(step + 2) % BULB_COUNT] = false;
      row[(step + 9) % BULB_COUNT] = false;
    }
    frames.push(row);
  }
  frames.push(Array.from({ length: BULB_COUNT }, () => true));
  return frames;
}

/**
 * Draped top holiday string lights bar with 16 glowing warm gold, crimson, and emerald bulbs.
 */
export const HolidayStringLights: React.FC = () => {
  const pattern = useMemo(() => buildBlinkPattern(), []);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setStep(15);
      return;
    }
    const timer = window.setInterval(() => {
      setStep((prev) => (prev + 1) % pattern.length);
    }, 420);
    return () => window.clearInterval(timer);
  }, [pattern.length]);

  const activeRow = pattern[step] ?? pattern[15];

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 z-20 pointer-events-none select-none h-11 overflow-hidden"
    >
      <svg
        viewBox="0 0 1600 44"
        preserveAspectRatio="none"
        className="w-full h-11 block"
      >
        <path
          d="M 0,6 Q 200,32 400,10 T 800,10 T 1200,10 T 1600,6"
          fill="none"
          stroke="rgba(244, 196, 48, 0.38)"
          strokeWidth="2.5"
        />
      </svg>
      <div className="absolute inset-0 flex items-start justify-around px-3">
        {Array.from({ length: BULB_COUNT }, (_, i) => {
          const color = BULB_COLORS[i % BULB_COLORS.length];
          const lit = activeRow[i];
          const phase = ((i + 0.5) / BULB_COUNT) * Math.PI * 4;
          const topOffset = 10 + Math.round(Math.abs(Math.sin(phase)) * 12);
          return (
            <div
              key={i}
              className="flex flex-col items-center"
              style={{ transform: `translateY(${topOffset}px)` }}
            >
              <span className="h-1.5 w-1.5 rounded-t-sm bg-[#F4C430]/75" />
              <span
                className="h-3 w-2.5 rounded-full transition-opacity duration-300"
                style={{
                  backgroundColor: color,
                  opacity: lit ? 0.98 : 0.22,
                  boxShadow: lit ? `0 0 13px 3px ${color}` : 'none',
                }}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
};

export type StardustWipeDirection =
  | 'left-to-right'
  | 'right-to-left'
  | 'top-to-bottom'
  | 'bottom-to-top'
  | 'top-left-to-bottom-right'
  | 'top-right-to-bottom-left'
  | 'bottom-left-to-top-right'
  | 'bottom-right-to-top-left';

export const STARDUST_WIPE_DIRECTIONS: readonly StardustWipeDirection[] = [
  'left-to-right',
  'right-to-left',
  'top-to-bottom',
  'bottom-to-top',
  'top-left-to-bottom-right',
  'top-right-to-bottom-left',
  'bottom-left-to-top-right',
  'bottom-right-to-top-left',
];

const WIPE_DIRECTION_VECTORS: Record<StardustWipeDirection, { dx: number; dy: number; angleDeg: number }> = {
  'left-to-right': { dx: 1, dy: 0, angleDeg: 0 },
  'right-to-left': { dx: -1, dy: 0, angleDeg: 180 },
  'top-to-bottom': { dx: 0, dy: 1, angleDeg: 90 },
  'bottom-to-top': { dx: 0, dy: -1, angleDeg: 270 },
  'top-left-to-bottom-right': { dx: 0.78, dy: 0.62, angleDeg: 38 },
  'top-right-to-bottom-left': { dx: -0.78, dy: 0.62, angleDeg: 142 },
  'bottom-left-to-top-right': { dx: 0.78, dy: -0.62, angleDeg: -38 },
  'bottom-right-to-top-left': { dx: -0.78, dy: -0.62, angleDeg: -142 },
};

export function pickRandomWipeDirection(
  previous: StardustWipeDirection | null,
  rng: () => number = Math.random
): StardustWipeDirection {
  const pool = previous
    ? STARDUST_WIPE_DIRECTIONS.filter((dir) => dir !== previous)
    : STARDUST_WIPE_DIRECTIONS;
  return pool[Math.floor(rng() * pool.length)] ?? 'left-to-right';
}

interface WipeStarParticle {
  /** Normalized position perpendicular to wipe travel (-0.55 to 0.55 of screen span) */
  perpOffset: number;
  /** Lag behind the leading gold curtain edge in pixels */
  lagPx: number;
  /** Drift perpendicular to wipe travel */
  perpDrift: number;
  size: number;
  rotation: number;
  rotSpeed: number;
  twinkleOffset: number;
  kind: 'star4' | 'star6' | 'mote';
  tint: string;
}

function drawSixPointChristmasStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerRadius: number,
  innerRadius: number,
  rotation: number,
  fillStyle: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.beginPath();
  for (let i = 0; i < 12; i += 1) {
    const angle = (i * Math.PI) / 6;
    const radius = i % 2 === 0 ? outerRadius : innerRadius;
    const px = Math.cos(angle) * radius;
    const py = Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
  ctx.restore();
}

/**
 * Full-screen magical gold Christmas stardust curtain wipe sweeping across the stage
 * from a freshly randomized direction on every question and phase transition.
 */
export const GoldStardustTransition: React.FC<{ phaseKey: string }> = ({ phaseKey }) => {
  const [transition, setTransition] = useState<{
    key: string;
    direction: StardustWipeDirection;
  } | null>(null);
  const firstMountRef = useRef(true);
  const lastDirectionRef = useRef<StardustWipeDirection | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (firstMountRef.current) {
      firstMountRef.current = false;
      return;
    }
    const direction = pickRandomWipeDirection(lastDirectionRef.current);
    lastDirectionRef.current = direction;
    setTransition({ key: `${phaseKey}_${Date.now()}`, direction });
    const timer = window.setTimeout(() => setTransition(null), 920);
    return () => window.clearTimeout(timer);
  }, [phaseKey]);

  useEffect(() => {
    if (!transition) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = window.innerWidth;
    const height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const { dx, dy } = WIPE_DIRECTION_VECTORS[transition.direction];
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    // Perpendicular unit vector
    const px = -uy;
    const py = ux;

    const cx = width / 2;
    const cy = height / 2;
    const halfSpanAlong = Math.abs(ux) * (width / 2) + Math.abs(uy) * (height / 2);
    const halfSpanPerp = Math.abs(px) * (width / 2) + Math.abs(py) * (height / 2);
    const bandWidth = Math.max(220, Math.min(width, height) * 0.34);
    const startDist = -halfSpanAlong - bandWidth * 0.9;
    const endDist = halfSpanAlong + bandWidth * 1.15;

    const particles: WipeStarParticle[] = Array.from({ length: 104 }, (_, idx) => {
      const r = Math.random();
      return {
        perpOffset: (Math.random() * 2 - 1) * (halfSpanPerp + 60),
        lagPx: Math.random() * bandWidth * 1.35 - bandWidth * 0.2,
        perpDrift: (Math.random() - 0.5) * 46,
        size: r < 0.22 ? 6 + Math.random() * 8 : r < 0.5 ? 3.5 + Math.random() * 5 : 1.5 + Math.random() * 3,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 5.2,
        twinkleOffset: Math.random() * Math.PI * 2,
        kind: r < 0.22 ? 'star6' : r < 0.56 ? 'star4' : 'mote',
        tint: STARDUST_TINTS[idx % STARDUST_TINTS.length],
      };
    });

    const DURATION_MS = 880;
    const startTime = performance.now();
    let rafId = 0;

    const renderFrame = (now: number) => {
      const rawT = Math.min(1, (now - startTime) / DURATION_MS);
      // Smooth magical ease-in-out cubic
      const eased =
        rawT < 0.5 ? 4 * rawT * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 3) / 2;
      const envelope =
        rawT < 0.16 ? rawT / 0.16 : rawT > 0.78 ? Math.max(0, (1 - rawT) / 0.22) : 1;

      ctx.clearRect(0, 0, width, height);

      const frontDist = startDist + (endDist - startDist) * eased;

      // 1. Luminous golden stardust ribbon sweeping along (ux, uy)
      const gStartX = cx + ux * (frontDist - bandWidth * 1.15);
      const gStartY = cy + uy * (frontDist - bandWidth * 1.15);
      const gEndX = cx + ux * (frontDist + bandWidth * 0.42);
      const gEndY = cy + uy * (frontDist + bandWidth * 0.42);
      const sweepGrad = ctx.createLinearGradient(gStartX, gStartY, gEndX, gEndY);
      sweepGrad.addColorStop(0, 'rgba(244, 196, 48, 0)');
      sweepGrad.addColorStop(0.32, `rgba(217, 119, 6, ${0.14 * envelope})`);
      sweepGrad.addColorStop(0.62, `rgba(244, 196, 48, ${0.34 * envelope})`);
      sweepGrad.addColorStop(0.78, `rgba(255, 241, 184, ${0.52 * envelope})`);
      sweepGrad.addColorStop(0.9, `rgba(255, 224, 130, ${0.24 * envelope})`);
      sweepGrad.addColorStop(1, 'rgba(255, 224, 130, 0)');

      ctx.fillStyle = sweepGrad;
      ctx.fillRect(0, 0, width, height);

      // 2. Crisp leading magical stardust shimmer filament
      const lineStartX = cx + ux * frontDist - px * (halfSpanPerp + 80);
      const lineStartY = cy + uy * frontDist - py * (halfSpanPerp + 80);
      const lineEndX = cx + ux * frontDist + px * (halfSpanPerp + 80);
      const lineEndY = cy + uy * frontDist + py * (halfSpanPerp + 80);
      ctx.save();
      ctx.strokeStyle = `rgba(255, 248, 220, ${0.42 * envelope})`;
      ctx.lineWidth = 3;
      ctx.shadowColor = 'rgba(244, 196, 48, 0.9)';
      ctx.shadowBlur = 22;
      ctx.beginPath();
      ctx.moveTo(lineStartX, lineStartY);
      ctx.lineTo(lineEndX, lineEndY);
      ctx.stroke();
      ctx.restore();

      // 3. Sparkling gold Christmas stars & stardust trail
      for (let i = 0; i < particles.length; i += 1) {
        const pt = particles[i];
        const along = frontDist - pt.lagPx * (0.7 + rawT * 0.45);
        const perp = pt.perpOffset + pt.perpDrift * rawT;
        const x = cx + ux * along + px * perp;
        const y = cy + uy * along + py * perp;

        if (x < -40 || x > width + 40 || y < -40 || y > height + 40) continue;

        const twinkle = 0.45 + 0.55 * Math.sin(rawT * 14 + pt.twinkleOffset);
        const lagFade = Math.max(0.12, 1 - Math.abs(pt.lagPx) / (bandWidth * 1.45));
        const alpha = Math.min(1, envelope * lagFade * twinkle * 1.05);
        if (alpha <= 0.02) continue;

        // Warm golden halo
        const haloR = pt.size * 2.4;
        const halo = ctx.createRadialGradient(x, y, 0, x, y, haloR);
        halo.addColorStop(0, `rgba(${pt.tint}, ${alpha * 0.7})`);
        halo.addColorStop(1, `rgba(${pt.tint}, 0)`);
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(x, y, haloR, 0, Math.PI * 2);
        ctx.fill();

        const rot = pt.rotation + pt.rotSpeed * rawT;
        if (pt.kind === 'star6') {
          drawSixPointChristmasStar(
            ctx,
            x,
            y,
            pt.size * (0.85 + twinkle * 0.35),
            pt.size * 0.3,
            rot,
            `rgba(255, 245, 205, ${alpha})`
          );
        } else if (pt.kind === 'star4') {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(rot);
          drawFourPointStar(
            ctx,
            0,
            0,
            pt.size * (0.9 + twinkle * 0.35),
            Math.max(1, pt.size * 0.25),
            `rgba(${pt.tint}, ${alpha})`
          );
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(x, y, pt.size, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${pt.tint}, ${alpha})`;
          ctx.fill();
        }
      }

      if (rawT < 1) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [transition]);

  if (!transition) return null;

  return (
    <div
      key={transition.key}
      data-wipe-direction={transition.direction}
      aria-hidden="true"
      className="fixed inset-0 z-50 pointer-events-none overflow-hidden"
    >
      <canvas ref={canvasRef} className="h-full w-full block" />
    </div>
  );
};

// Backwards-compatible alias
export const SnowFlurryTransition = GoldStardustTransition;

/**
 * Lightweight randomized-direction magical gold stardust wipe triggered on Player
 * question and phase transitions.
 */
export const GoldShimmerTransition: React.FC<{ phaseKey: string }> = ({ phaseKey }) => {
  const [transition, setTransition] = useState<{
    key: string;
    direction: StardustWipeDirection;
  } | null>(null);
  const firstMountRef = useRef(true);
  const lastDirectionRef = useRef<StardustWipeDirection | null>(null);

  const sparkles = useMemo(
    () =>
      Array.from({ length: 18 }, (_, idx) => ({
        id: idx,
        offset: 6 + ((idx * 37) % 88),
        size: 10 + ((idx * 5) % 12),
        delay: (idx % 6) * 28,
      })),
    []
  );

  useEffect(() => {
    if (firstMountRef.current) {
      firstMountRef.current = false;
      return;
    }
    const direction = pickRandomWipeDirection(lastDirectionRef.current);
    lastDirectionRef.current = direction;
    setTransition({ key: `${phaseKey}_${Date.now()}`, direction });
    const timer = window.setTimeout(() => setTransition(null), 580);
    return () => window.clearTimeout(timer);
  }, [phaseKey]);

  if (!transition) return null;

  const { angleDeg } = WIPE_DIRECTION_VECTORS[transition.direction];

  return (
    <div
      key={transition.key}
      data-wipe-direction={transition.direction}
      aria-hidden="true"
      className="fixed inset-0 z-40 pointer-events-none overflow-hidden"
    >
      <div
        className="absolute left-1/2 top-1/2 h-[180vmax] w-[180vmax] -translate-x-1/2 -translate-y-1/2"
        style={{ transform: `translate(-50%, -50%) rotate(${angleDeg}deg)` }}
      >
        <div className="animate-stardust-directional-wipe absolute inset-y-0 left-0 w-[44%] bg-gradient-to-r from-transparent via-[#F4C430]/38 to-transparent blur-md" />
        <div className="animate-stardust-directional-wipe absolute inset-y-0 left-[21%] w-[3px] bg-[#FFF5CC]/75 shadow-[0_0_18px_4px_rgba(244,196,48,0.85)]" />
        {sparkles.map((s) => (
          <div
            key={s.id}
            className="animate-stardust-sparkle-trail absolute left-0 text-[#FFE082] drop-shadow-[0_0_6px_rgba(244,196,48,0.9)]"
            style={{
              top: `${s.offset}%`,
              animationDelay: `${s.delay}ms`,
            }}
          >
            <Sparkles style={{ width: s.size, height: s.size }} />
          </div>
        ))}
      </div>
    </div>
  );
};

// Backwards-compatible alias
export const FrostShimmerTransition = GoldShimmerTransition;

