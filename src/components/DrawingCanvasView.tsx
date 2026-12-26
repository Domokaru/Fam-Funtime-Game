import React, { useEffect, useRef } from 'react';
import { ROOM_CODE, type DrawingStroke, type StrokePoint } from '../shared/gameTypes';

const LOGICAL_WIDTH = 800;
const LOGICAL_HEIGHT = 600;
const JITTER_SQ_THRESHOLD = 0.000008;
const MAX_POINTS_PER_STROKE = 250;
const LOCAL_BATCH_MS = 28;
const REMOTE_SYNC_MS = 450;

interface DrawingCanvasViewProps {
  strokes: DrawingStroke[];
  interactive?: boolean;
  activeColor?: string;
  activeSize?: 4 | 9 | 16;
  drawerUid?: string;
  roomId?: string;
  onCreateStroke?: (stroke: DrawingStroke) => Promise<void>;
  onUpdateStrokePoints?: (strokeId: string, points: StrokePoint[]) => Promise<void>;
}

function drawSmoothStroke(
  ctx: CanvasRenderingContext2D,
  color: string,
  size: number,
  points: readonly StrokePoint[]
) {
  if (points.length === 0) return;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = size;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (points.length === 1) {
    const px = points[0].x * LOGICAL_WIDTH;
    const py = points[0].y * LOGICAL_HEIGHT;
    ctx.beginPath();
    ctx.arc(px, py, size / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(points[0].x * LOGICAL_WIDTH, points[0].y * LOGICAL_HEIGHT);

  for (let i = 1; i < points.length - 1; i += 1) {
    const currX = points[i].x * LOGICAL_WIDTH;
    const currY = points[i].y * LOGICAL_HEIGHT;
    const nextX = points[i + 1].x * LOGICAL_WIDTH;
    const nextY = points[i + 1].y * LOGICAL_HEIGHT;
    const midX = (currX + nextX) / 2;
    const midY = (currY + nextY) / 2;
    ctx.quadraticCurveTo(currX, currY, midX, midY);
  }

  const last = points[points.length - 1];
  ctx.lineTo(last.x * LOGICAL_WIDTH, last.y * LOGICAL_HEIGHT);
  ctx.stroke();
  ctx.restore();
}

export const DrawingCanvasView: React.FC<DrawingCanvasViewProps> = ({
  strokes,
  interactive = false,
  activeColor = '#1A1E2E',
  activeSize = 9,
  drawerUid = '',
  roomId = ROOM_CODE,
  onCreateStroke,
  onUpdateStrokePoints,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeStrokeRef = useRef<DrawingStroke | null>(null);
  const strokesRef = useRef<DrawingStroke[]>(strokes);
  const lastLocalRenderRef = useRef<number>(0);
  const lastRemoteSyncRef = useRef<number>(0);
  const createdRemoteRef = useRef<boolean>(false);
  const activePointerIdRef = useRef<number | null>(null);

  strokesRef.current = strokes;

  const renderCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    const remoteStrokes = strokesRef.current;
    const localActive = activeStrokeRef.current;

    for (let i = 0; i < remoteStrokes.length; i += 1) {
      const s = remoteStrokes[i];
      if (localActive && s.id === localActive.id) continue;
      drawSmoothStroke(ctx, s.color, s.size, s.points);
    }

    if (localActive) {
      drawSmoothStroke(ctx, localActive.color, localActive.size, localActive.points);
    }
  };

  useEffect(() => {
    renderCanvas();
  }, [strokes]);

  const getNormalizedPoint = (e: React.PointerEvent<HTMLCanvasElement>): StrokePoint | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    return {
      x: Math.round(x * 10000) / 10000,
      y: Math.round(y * 10000) / 10000,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!interactive) return;
    if (activePointerIdRef.current !== null) return;
    const pt = getNormalizedPoint(e);
    if (!pt) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    activePointerIdRef.current = e.pointerId;

    const strokeId = `s_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const nextStroke: DrawingStroke = {
      id: strokeId,
      roomId,
      drawerUid,
      color: activeColor,
      size: activeSize,
      points: [pt],
      createdAt: Date.now(),
    };

    activeStrokeRef.current = nextStroke;
    createdRemoteRef.current = false;
    lastLocalRenderRef.current = performance.now();
    lastRemoteSyncRef.current = performance.now();
    renderCanvas();

    if (onCreateStroke) {
      createdRemoteRef.current = true;
      void onCreateStroke(nextStroke);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!interactive || activePointerIdRef.current !== e.pointerId) return;
    const active = activeStrokeRef.current;
    if (!active || active.points.length >= MAX_POINTS_PER_STROKE) return;

    const pt = getNormalizedPoint(e);
    if (!pt) return;

    const lastPt = active.points[active.points.length - 1];
    const dx = pt.x - lastPt.x;
    const dy = pt.y - lastPt.y;
    if (dx * dx + dy * dy < JITTER_SQ_THRESHOLD) return;

    active.points.push(pt);

    const now = performance.now();
    if (now - lastLocalRenderRef.current >= LOCAL_BATCH_MS) {
      lastLocalRenderRef.current = now;
      renderCanvas();
    }

    if (createdRemoteRef.current && onUpdateStrokePoints && now - lastRemoteSyncRef.current >= REMOTE_SYNC_MS) {
      lastRemoteSyncRef.current = now;
      void onUpdateStrokePoints(active.id, [...active.points]);
    }
  };

  const finishStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!interactive || activePointerIdRef.current !== e.pointerId) return;
    activePointerIdRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const finished = activeStrokeRef.current;
    if (!finished) return;

    renderCanvas();
    if (onUpdateStrokePoints && finished.points.length > 1) {
      void onUpdateStrokePoints(finished.id, [...finished.points]);
    }
    activeStrokeRef.current = null;
  };

  return (
    <div className="relative w-full aspect-[4/3] overflow-hidden rounded-2xl border border-white/15 bg-white shadow-inner">
      <canvas
        ref={canvasRef}
        width={LOGICAL_WIDTH}
        height={LOGICAL_HEIGHT}
        data-testid="drawing-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
        className={`h-full w-full block ${interactive ? 'drawing-canvas-surface cursor-crosshair' : 'pointer-events-none'}`}
      />
    </div>
  );
};
