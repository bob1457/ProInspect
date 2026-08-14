import React, { useEffect, useRef } from 'react';
import { Eraser } from 'lucide-react';

interface SignaturePadProps {
  value?: string;
  onChange: (dataUrl: string | undefined) => void;
  placeholder?: string;
  disabled?: boolean;
  height?: number;
}

/**
 * Lightweight canvas signature pad. Captures pointer strokes (mouse + touch),
 * exports them as a PNG data URL, and supports clearing. No external dependency.
 */
export default function SignaturePad({
  value,
  onChange,
  placeholder,
  disabled,
  height = 110,
}: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const hasInkRef = useRef(false);

  // If a value is provided from outside (e.g. re-opened modal), draw it back.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (value) {
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        hasInkRef.current = true;
      };
      img.src = value;
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      hasInkRef.current = false;
    }
  }, [value]);

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled) return;
    e.preventDefault();
    drawingRef.current = true;
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    const { x, y } = getPos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.1, y + 0.1);
    ctx.stroke();
    canvas.setPointerCapture(e.pointerId);
  };

  const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || disabled) return;
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    const { x, y } = getPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    hasInkRef.current = true;
  };

  const endDraw = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    onChange(canvasRef.current!.toDataURL('image/png'));
  };

  const clear = () => {
    if (disabled) return;
    const canvas = canvasRef.current!;
    canvas.getContext('2d')!.clearRect(0, 0, canvas.width, canvas.height);
    hasInkRef.current = false;
    onChange(undefined);
  };

  return (
    <div className={`space-y-1 ${disabled ? 'opacity-60' : ''}`}>
      <div className="relative border border-slate-200 rounded-xl overflow-hidden bg-white">
        <canvas
          ref={canvasRef}
          width={520}
          height={height * 2}
          style={{ width: '100%', height, touchAction: 'none' }}
          onPointerDown={startDraw}
          onPointerMove={moveDraw}
          onPointerUp={endDraw}
          onPointerLeave={endDraw}
          className="block w-full"
        />
        {!value && !hasInkRef.current && (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[10px] text-slate-300 font-semibold select-none">
            {placeholder || 'Sign here'}
          </span>
        )}
      </div>
      {!disabled && (
        <button
          type="button"
          onClick={clear}
          className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
        >
          <Eraser className="w-3 h-3" />
          Clear signature
        </button>
      )}
    </div>
  );
}
