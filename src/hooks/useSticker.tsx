'use client';

import { useState, useRef, useCallback, useLayoutEffect, useEffect } from 'react';
import gsap from 'gsap';
import StickerPeel from '@/components/notfound/StickerPeel';

const MAX_STICKERS = 20;

type Sticker = {
  id: number;
  x: number;
  y: number;
  src: string;
  isNew: boolean;
  rotation: number;
  offsetX: number;
  offsetY: number;
};

type Options = {
  size?: number;
  images: string[];
};

type StickerLayerProps = {
  stickers: Sticker[];
  size: number;
  onDone: (id: number) => void;
};

function appendSticker(prev: Sticker[], sticker: Sticker) {
  const next = [...prev, sticker];

  if (next.length > MAX_STICKERS) {
    next.shift();
  }

  return next;
}

function markStickerDone(prev: Sticker[], id: number) {
  return prev.map(sticker => (sticker.id === id ? { ...sticker, isNew: false } : sticker));
}

function createShuffledIndexes(length: number) {
  const indexes = Array.from({ length }, (_, index) => index);

  for (let i = indexes.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [indexes[i], indexes[j]] = [indexes[j], indexes[i]];
  }

  return indexes;
}

function StickerLayerContent({ stickers, size, onDone }: StickerLayerProps) {
  return (
    <>
      {stickers.map(sticker => (
        <StickerItem key={sticker.id} {...sticker} size={size} onDone={() => onDone(sticker.id)} />
      ))}
    </>
  );
}

export function useSticker(options: Options) {
  const { size = 80, images } = options;

  const [stickers, setStickers] = useState<Sticker[]>([]);
  const idRef = useRef(0);
  const imageOrderRef = useRef<number[]>([]);
  const imageCursorRef = useRef(0);

  useEffect(() => {
    imageOrderRef.current = [];
    imageCursorRef.current = 0;
  }, [images]);

  const getNextImage = useCallback(() => {
    if (images.length === 0) {
      return null;
    }

    if (imageOrderRef.current.length === 0 || imageCursorRef.current >= imageOrderRef.current.length) {
      imageOrderRef.current = createShuffledIndexes(images.length);
      imageCursorRef.current = 0;
    }

    const nextIndex = imageOrderRef.current[imageCursorRef.current];
    imageCursorRef.current += 1;

    return images[nextIndex] ?? null;
  }, [images]);

  const addSticker = useCallback(
    (e: React.MouseEvent) => {
      const nextImage = getNextImage();
      if (!nextImage) return;

      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const rotation = Math.random() * 60 - 30;
      const offsetX = Math.random() * 10 - 5;
      const offsetY = Math.random() * 10 - 5;
      const sticker: Sticker = {
        id: idRef.current++,
        x,
        y,
        src: nextImage,
        isNew: true,
        rotation,
        offsetX,
        offsetY
      };

      setStickers(prev => appendSticker(prev, sticker));
    },
    [getNextImage]
  );

  const handleDone = useCallback((id: number) => {
    setStickers(prev => markStickerDone(prev, id));
  }, []);

  const StickerLayer = useCallback(() => {
    return <StickerLayerContent stickers={stickers} size={size} onDone={handleDone} />;
  }, [handleDone, size, stickers]);

  return { StickerLayer, addSticker };
}

function StickerItem({
  x,
  y,
  src,
  size,
  isNew,
  rotation,
  offsetX,
  offsetY,
  onDone
}: {
  x: number;
  y: number;
  src: string;
  size: number;
  isNew: boolean;
  rotation: number;
  offsetX: number;
  offsetY: number;
  onDone: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;

    const finalX = x + offsetX;
    const finalY = y + offsetY;

    if (!isNew) {
      gsap.set(el, {
        x: finalX,
        y: finalY,
        xPercent: -50,
        yPercent: -50,
        rotation,
        opacity: 1
      });
      return;
    }

    gsap.set(el, {
      x: finalX,
      y: finalY - 10,
      xPercent: -50,
      yPercent: -50,
      rotation,
      opacity: 0
    });

    const tl = gsap.timeline();

    tl.to(el, {
      x: finalX,
      y: finalY,
      opacity: 1,
      duration: 0.2,
      ease: 'power2.out'
    });

    return () => {
      tl.kill();
    };
  }, [isNew, x, y, rotation, offsetX, offsetY]);

  return (
    <div
      ref={ref}
      className="absolute pointer-events-none"
      style={{
        width: size,
        height: size
      }}
    >
      <StickerPeel
        imageSrc={src}
        width={size}
        rotate={rotation}
        peelBackHoverPct={80}
        shadowIntensity={0.1}
        lightingIntensity={0.1}
        peelDirection={180}
        play={isNew}
        onDone={onDone}
      />
    </div>
  );
}
