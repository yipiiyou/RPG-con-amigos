import { useEffect, useRef } from 'react';
import { spriteAtlas } from '../game/sprites.ts';

interface PixelSpritePreviewProps {
  spriteKey: string;
  size?: number;
  className?: string;
}

export function PixelSpritePreview({
  spriteKey,
  size = 48,
  className = '',
}: PixelSpritePreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const sprite = spriteAtlas.get(spriteKey);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;
    if (sprite) {
      ctx.drawImage(sprite, 0, 0, canvas.width, canvas.height);
    }
  }, [spriteKey, size]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      className={`pixelated shrink-0 ${className}`}
      aria-hidden="true"
    />
  );
}
