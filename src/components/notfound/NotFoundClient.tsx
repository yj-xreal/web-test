'use client';

import Image from 'next/image';
import { ArrowButton } from '@/components/common';
import { useSticker } from '@/hooks/useSticker';
import { useRegion } from '@/hooks/useRegion';

import { notFound_Desktop, notFound_Mobile } from '@/constants/images/common';

export default function NotFoundClient({ stickerCms }: { stickerCms: string[] | null }) {
  const lang = useRegion();
  const texts: Record<string, { title: string; description: string; btn: string }> = {
    en: {
      title: 'You’ve reached a blank dimension…',
      description: 'Click to create a fragment, or go back to the homepage to find the mapped universe.',
      btn: 'Home'
    },
    cn: {
      title: '这里什么都没有……',
      description: '除非你点一下，创造点痕迹。或者，你也可以回到首页，继续探索真实的宇宙。',
      btn: '首页'
    },
    jp: {
      title: '空白の次元に到達しました…',
      description: 'クリックして断片を作成するか、ホームページに戻って探索を続けてください。',
      btn: 'ホーム'
    }
  };
  const defaultLang = 'en';
  const currentLang = texts[lang] ? lang : defaultLang;
  const { title, description, btn } = texts[currentLang];

  const { StickerLayer, addSticker } = useSticker({
    size: 100,
    images: stickerCms && stickerCms.length > 0 ? stickerCms : []
  });

  return (
    <main className="relative flex min-h-screen flex-col items-center bg-white pb-[40px] rounded-b-[40px]" onClick={addSticker}>
      {/* Desktop */}
      <div className="relative w-full max-w-7xl hidden md:block">
        <Image src={notFound_Desktop} alt="404" width={1280} height={640} className="w-full h-auto" priority unoptimized />
      </div>

      {/* Mobile */}
      <div className="relative w-full max-w-md block md:hidden">
        <Image src={notFound_Mobile} alt="404 mobile" width={390} height={600} className="w-full h-auto" priority unoptimized />
      </div>

      {/* 文案 */}
      <div className="relative z-10 px-[30px] flex flex-col items-center">
        <p className="mb-5 text-center text-black text-lg font-medium">
          {title}
          <br />
          {description}
        </p>

        <button onClick={e => e.stopPropagation()}>
          <ArrowButton text={btn} href={`/${lang}`} />
        </button>
      </div>

      {/* Sticker */}

      {stickerCms && stickerCms.length > 0 && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <StickerLayer />
        </div>
      )}
    </main>
  );
}
