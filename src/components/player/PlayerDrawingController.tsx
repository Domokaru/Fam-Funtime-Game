import React, { useState } from 'react';
import { Check, Eraser, Trash2, Undo2 } from 'lucide-react';
import {
  BRUSH_SIZES,
  DRAWING_COLORS,
  formatCountdown,
  type DrawingStroke,
  type StrokePoint,
} from '../../shared/gameTypes';
import { DrawingCanvasView } from '../DrawingCanvasView';

interface PlayerDrawingControllerProps {
  strokes: DrawingStroke[];
  drawerUid: string;
  remainingSeconds: number;
  durationSec: number;
  onCreateStroke: (stroke: DrawingStroke) => Promise<void>;
  onUpdateStrokePoints: (strokeId: string, points: StrokePoint[]) => Promise<void>;
  onDeleteStroke: (strokeId: string) => Promise<void>;
  onClearAllStrokes: () => Promise<void>;
  onDoneDrawing: () => Promise<void>;
}

export const PlayerDrawingController: React.FC<PlayerDrawingControllerProps> = ({
  strokes,
  drawerUid,
  remainingSeconds,
  durationSec,
  onCreateStroke,
  onUpdateStrokePoints,
  onDeleteStroke,
  onClearAllStrokes,
  onDoneDrawing,
}) => {
  const [activeColor, setActiveColor] = useState<string>(DRAWING_COLORS[0].hex);
  const [activeSize, setActiveSize] = useState<4 | 9 | 16>(9);
  const [submittingDone, setSubmittingDone] = useState(false);

  const progressPct = Math.max(0, Math.min(100, (remainingSeconds / Math.max(1, durationSec)) * 100));
  const isUrgent = remainingSeconds <= 10 && remainingSeconds > 0;

  const handleUndo = () => {
    const myStrokes = strokes.filter((s) => s.drawerUid === drawerUid);
    const last = myStrokes[myStrokes.length - 1];
    if (last) {
      void onDeleteStroke(last.id);
    }
  };

  const handleDone = async () => {
    if (submittingDone) return;
    setSubmittingDone(true);
    try {
      await onDoneDrawing();
    } finally {
      setSubmittingDone(false);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col justify-between gap-2">
      {/* Gold Countdown Strip */}
      <div className="flex items-center gap-2.5 shrink-0">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#360914]">
          <div
            className={`h-full transition-[width] duration-300 ease-linear ${
              isUrgent ? 'bg-[#E63946]' : 'bg-gradient-to-r from-[#B91C1C] via-[#F4C430] to-[#FFE082]'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <span
          className={`font-mono-tabular text-xs font-bold shrink-0 ${
            isUrgent ? 'text-[#E63946]' : 'text-[#F4C430]'
          }`}
        >
          {formatCountdown(remainingSeconds)}
        </span>
      </div>

      {/* 4:3 Interactive Canvas */}
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <div className="w-full max-w-[460px]">
          <DrawingCanvasView
            strokes={strokes}
            interactive={true}
            activeColor={activeColor}
            activeSize={activeSize}
            drawerUid={drawerUid}
            onCreateStroke={onCreateStroke}
            onUpdateStrokePoints={onUpdateStrokePoints}
          />
        </div>
      </div>

      {/* Compact 3-Row Thumb-Friendly Toolbar */}
      <div className="shrink-0 space-y-2 rounded-2xl border border-[#F4C430]/20 bg-[#360914]/92 p-2.5">
        {/* Row 1: 8 Color Swatches */}
        <div className="grid grid-cols-8 gap-1.5">
          {DRAWING_COLORS.map((swatch) => {
            const selected = activeColor === swatch.hex;
            return (
              <button
                key={swatch.hex}
                type="button"
                aria-label={swatch.name}
                aria-pressed={selected}
                onClick={() => setActiveColor(swatch.hex)}
                className={`flex h-9 w-full items-center justify-center rounded-xl border-2 transition cursor-pointer ${
                  selected
                    ? 'scale-105 border-[#F4C430] ring-2 ring-[#F4C430]/55'
                    : 'border-white/20 hover:border-white/50'
                }`}
                style={{ backgroundColor: swatch.hex }}
              >
                {swatch.isEraser && <Eraser className="h-4 w-4 text-[#1F050B]" aria-hidden="true" />}
              </button>
            );
          })}
        </div>

        {/* Row 2: 3 Brush Sizes + Undo + Clear */}
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5">
            {BRUSH_SIZES.map((b) => {
              const selected = activeSize === b.size;
              return (
                <button
                  key={b.size}
                  type="button"
                  aria-label={`${b.label} brush`}
                  aria-pressed={selected}
                  onClick={() => setActiveSize(b.size)}
                  className={`flex h-10 min-w-[44px] items-center justify-center rounded-xl border px-2 text-xs font-semibold transition cursor-pointer ${
                    selected
                      ? 'border-[#F4C430] bg-[#F4C430]/20 text-[#FFE082]'
                      : 'border-[#F4C430]/15 bg-[#1F050B]/75 text-[#E8D5CE]'
                  }`}
                >
                  <span
                    className="rounded-full bg-current"
                    style={{ width: b.size / 1.5 + 3, height: b.size / 1.5 + 3 }}
                  />
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleUndo}
              disabled={strokes.length === 0}
              aria-label="Undo last stroke"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#F4C430]/20 bg-[#1F050B]/75 px-3 text-xs font-semibold text-[#FFF8F0] transition hover:bg-[#F4C430]/15 disabled:opacity-40 cursor-pointer"
            >
              <Undo2 className="h-4 w-4" />
              Undo
            </button>
            <button
              type="button"
              onClick={() => void onClearAllStrokes()}
              disabled={strokes.length === 0}
              aria-label="Clear canvas"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#E63946]/45 bg-[#E63946]/20 px-3 text-xs font-semibold text-[#FFE082] transition hover:bg-[#E63946]/30 disabled:opacity-40 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              Clear
            </button>
          </div>
        </div>

        {/* Row 3: Dedicated Full-Width Green Done Drawing Button */}
        <button
          type="button"
          onClick={() => void handleDone()}
          disabled={submittingDone}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#1B7F5C] text-sm font-bold text-white shadow-md transition hover:bg-[#2A9D8F] active:scale-[0.99] disabled:opacity-60 cursor-pointer"
        >
          <Check className="h-4 w-4" />
          {submittingDone ? 'Finishing...' : 'Done Drawing'}
        </button>
      </div>
    </div>
  );
};
