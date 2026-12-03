'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  Hebe_Feature_01_Desktop,
  Hebe_Feature_01_Mobile,
  Hebe_Feature_02_Desktop,
  Hebe_Feature_02_Mobile,
  Hebe_Feature_03_Desktop,
  Hebe_Feature_03_Mobile,
  Hebe_Feature_04_Desktop,
  Hebe_Feature_04_Mobile,
  Hebe_Feature_05_Desktop,
  Hebe_Feature_05_Mobile,
  Hebe_Id_01_Desktop,
  Hebe_Id_01_Mobile,
  Hebe_Id_02_Desktop,
  Hebe_Id_02_Mobile,
  Hebe_Id_03_Desktop,
  Hebe_Id_03_Mobile,
  Hebe_Id_04_Desktop,
  Hebe_Id_04_Mobile
} from '@/constants/images/hebe';
import ArrowLeftChevron from '@/assets/svg/arrow-left-chevron.svg';
import ArrowRightChevron from '@/assets/svg/arrow-right-chevron.svg';
import ArrowLeftChevronWhite from '@/assets/svg/arrow-left-chevron-w.svg';
import ArrowRightChevronWhite from '@/assets/svg/arrow-right-chevron-w.svg';
interface FeatureCardItem {
  desktop: string;
  mobile: string;
  title: string;
  desc: string;
}

interface FeatureCardsProps {
  /** 根节点 DOM id，用于 useSectionTracker 埋点定位 */
  id?: string;
  /** dark = 07 功能卖点（黑底）；light = 09 ID（浅灰底） */
  theme: 'dark' | 'light';
  title: string;
  cards: FeatureCardItem[];
  /** 桌面端卡片宽度：07 屏 630，09 屏 600 */
  cardWidth: number;
  /** 卡片横向间距：07 屏 50px，09 屏 20px */
  cardGap: number;
  /** 移动端图片高度（宽固定 340）：07 屏 190（横图），09 屏 420（竖图） */
  mobileImageHeight: number;
}

/** 滚动位置判定容差（px），避免亚像素导致箭头状态抖动 */
const SCROLL_EPSILON = 4;

/**
 * 通用横向滑动卖点卡片屏：触摸板/触摸横滑 + 右下角箭头步进，
 * 箭头随可滚方向高亮（到达边界该侧置灰禁用）。
 */
function FeatureCards({ id, theme, title, cards, cardWidth, cardGap, mobileImageHeight }: FeatureCardsProps) {
  const isDark = theme === 'dark';
  const trackRef = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);

  const updateArrows = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const max = track.scrollWidth - track.clientWidth;
    setCanPrev(track.scrollLeft > SCROLL_EPSILON);
    setCanNext(track.scrollLeft < max - SCROLL_EPSILON);
  }, []);

  useEffect(() => {
    updateArrows();
    window.addEventListener('resize', updateArrows);
    return () => window.removeEventListener('resize', updateArrows);
  }, [updateArrows]);

  /** 按卡片步进滚动：目标位置 = 卡片 offsetLeft - 首卡内缩（与 scroll-padding 对齐，卡片吸附后与内容区左缘对齐） */
  const scrollByCard = (dir: 1 | -1) => {
    const track = trackRef.current;
    if (!track) return;
    const items = Array.from(track.querySelectorAll<HTMLElement>('[data-feature-card]'));
    if (!items.length) return;
    const inset = items[0].offsetLeft; // 首卡 offsetLeft 即左侧留白宽度
    const current = track.scrollLeft;
    const positions = items.map(item => item.offsetLeft - inset);
    let target: number;
    if (dir === 1) {
      target = positions.find(pos => pos > current + SCROLL_EPSILON) ?? positions.at(-1)!;
    } else {
      const prev = positions.filter(pos => pos < current - SCROLL_EPSILON);
      target = prev.length ? prev.at(-1)! : positions[0];
    }
    track.scrollTo({ left: target, behavior: 'smooth' });
  };

  return (
    <section
      id={id}
      className={`relative flex w-full justify-center flex-col min-h-screen py-[60px] md:py-[80px] ${isDark ? 'bg-[#000000]' : 'bg-[#f6f6f6]'}`}
      style={
        {
          '--card-w': `${cardWidth}px`,
          '--card-gap': `${cardGap}px`,
          '--m-img-h': `${mobileImageHeight}px`,
          '--card-ratio': `${cardWidth} / 480`
        } as React.CSSProperties
      }
    >
      {/* 标题：内容区左缘对齐（<768 100%+padding25；768–1280 100%+padding20；1280–1536 max-1280；>1536 max-1440） */}
      <div className="mx-auto w-full max-w-[1280px] 2xl:max-w-[1440px]">
        <h2
          className={`px-[25px] md:px-0 md:mb-[80px] mb-[60px] tracking-[-0.03em] font-medium ${
            isDark
              ? 'text-white text-[24px] leading-[29px] tracking-[-0.72px] md:text-[48px] md:leading-[58px]'
              : 'text-[#141414] text-[36px] leading-[43px] tracking-[-1.08px] md:text-[70px] md:leading-[84px] md:font-bold md:tracking-[-2.8px]'
          }`}
          dangerouslySetInnerHTML={{ __html: title }}
        />
      </div>

      {/* 横滑轨道：全出血；首末卡外边距贴内容区两缘（同 1s BuildingAR）；scroll-padding 与首卡内缩保持一致（xl 起为动态值），保证首卡吸附点为 0、卡片吸附后与内容区左缘对齐 */}
      {/* items-start：卡片顶部对齐，文案行数差异只向下延伸，图片在各卡间保持水平对齐 */}
      <div
        ref={trackRef}
        onScroll={updateArrows}
        className="relative flex w-full items-start overflow-x-auto scroll-smooth snap-x snap-mandatory [scroll-padding-left:25px] md:[scroll-padding-left:20px] xl:[scroll-padding-left:calc((100vw-1280px)/2)] 2xl:[scroll-padding-left:calc((100vw-1440px)/2)] [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
      >
        {cards.map((card, index) => {
          const isFirst = index === 0;
          const isLast = index === cards.length - 1;
          return (
            <div
              key={card.title}
              data-feature-card
              className={`shrink-0 snap-start w-[340px] md:w-(--card-w) ${
                isFirst ? 'ml-[25px] md:ml-[20px] xl:ml-[calc((100vw-1280px)/2)] 2xl:ml-[calc((100vw-1440px)/2)]' : ''
              } ${isLast ? 'mr-[20px] xl:mr-[calc((100vw-1280px)/2)] 2xl:mr-[calc((100vw-1440px)/2)]' : 'mr-[10px] md:mr-(--card-gap)'}`}
            >
              <div className="relative w-full rounded-[12px] md:rounded-[24px] overflow-hidden h-(--m-img-h) md:h-auto md:aspect-(--card-ratio)">
                <picture className="absolute inset-0 md:static md:aspect-(--card-ratio)">
                  <source media="(min-width: 768px)" srcSet={card.desktop} />
                  <img className="w-full h-full object-cover" src={card.mobile} alt={card.title.replace(/<[^<>]*>/g, '')} loading="lazy" />
                </picture>
              </div>
              <div className="flex flex-col gap-[6px] md:gap-[10px] mt-[20px] pb-[12px] md:pb-0">
                <h3
                  className={`font-medium text-[18px] leading-[22px] tracking-[-0.36px] md:text-[24px] md:leading-[29px] md:tracking-[-0.72px] ${
                    isDark ? 'text-white' : 'text-black'
                  }`}
                  dangerouslySetInnerHTML={{ __html: card.title }}
                />
                {/* 小字颜色按主题区分：dark #ffffff 40%，light #000000 50% */}
                <p
                  className={`text-[10px] leading-[12px] font-medium tracking-[-0.2px] md:text-[16px] md:leading-[21px] md:tracking-[-0.32px] ${
                    isDark ? 'text-[#ffffff66]' : 'text-[#00000080]'
                  }`}
                  dangerouslySetInnerHTML={{ __html: card.desc }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* 右下角箭头：36×36 圆形描边按钮（对齐设计稿 Group 资产），可滚方向高亮可点，到达边界该侧置灰禁用；对齐内容区右缘 */}
      <div className="mx-auto w-full max-w-[1280px] 2xl:max-w-[1440px] flex justify-end gap-[12px] px-[25px] md:px-[60px] md:mt-[100px] mt-[80px]">
        <button
          type="button"
          aria-label="previous"
          disabled={!canPrev}
          onClick={() => scrollByCard(-1)}
          className={`border-0 w-[36px] h-[36px] flex items-center justify-center rounded-full border cursor-pointer transition-opacity duration-200 ${
            isDark ? 'bg-[#717171]' : 'bg-[#bebebe]'
          } ${canPrev ? 'opacity-100' : 'opacity-50 cursor-not-allowed'}`}
        >
          {isDark ? <ArrowLeftChevronWhite /> : <ArrowLeftChevron />}
        </button>
        <button
          type="button"
          aria-label="next"
          disabled={!canNext}
          onClick={() => scrollByCard(1)}
          className={`border-0 w-[36px] h-[36px] flex items-center justify-center rounded-full border cursor-pointer transition-opacity duration-200 ${
            isDark ? 'bg-[#717171]' : 'bg-[#bebebe]'
          } ${canNext ? 'opacity-100' : 'opacity-50 cursor-not-allowed'}`}
        >
          {isDark ? <ArrowRightChevronWhite /> : <ArrowRightChevron />}
        </button>
      </div>
    </section>
  );
}

/** 第 7 屏：功能卖点（黑底，5 张卡，卡片 630×400） */
export function Features() {
  const t = useTranslations('HebePage');
  const cards: FeatureCardItem[] = [
    {
      desktop: Hebe_Feature_01_Desktop,
      mobile: Hebe_Feature_01_Mobile,
      title: t('hebe_feature_01_title'),
      desc: t('hebe_feature_01_desc')
    },
    {
      desktop: Hebe_Feature_02_Desktop,
      mobile: Hebe_Feature_02_Mobile,
      title: t('hebe_feature_02_title'),
      desc: t('hebe_feature_02_desc')
    },
    {
      desktop: Hebe_Feature_03_Desktop,
      mobile: Hebe_Feature_03_Mobile,
      title: t('hebe_feature_03_title'),
      desc: t('hebe_feature_03_desc')
    },
    {
      desktop: Hebe_Feature_04_Desktop,
      mobile: Hebe_Feature_04_Mobile,
      title: t('hebe_feature_04_title'),
      desc: t('hebe_feature_04_desc')
    },
    {
      desktop: Hebe_Feature_05_Desktop,
      mobile: Hebe_Feature_05_Mobile,
      title: t('hebe_feature_05_title'),
      desc: t('hebe_feature_05_desc')
    }
  ];
  return <FeatureCards id="hebe-features" theme="dark" title={t('hebe_feature_title')} cards={cards} cardWidth={800} cardGap={20} mobileImageHeight={200} />;
}

/** 第 9 屏：Designed Around You.（浅灰底，4 张卡，卡片 600×400） */
export function DesignedAroundYou() {
  const t = useTranslations('HebePage');
  const cards: FeatureCardItem[] = [
    {
      desktop: Hebe_Id_01_Desktop,
      mobile: Hebe_Id_01_Mobile,
      title: t('hebe_id_01_title'),
      desc: t('hebe_id_01_desc')
    },
    {
      desktop: Hebe_Id_02_Desktop,
      mobile: Hebe_Id_02_Mobile,
      title: t('hebe_id_02_title'),
      desc: t('hebe_id_02_desc')
    },
    {
      desktop: Hebe_Id_03_Desktop,
      mobile: Hebe_Id_03_Mobile,
      title: t('hebe_id_03_title'),
      desc: t('hebe_id_03_desc')
    },
    {
      desktop: Hebe_Id_04_Desktop,
      mobile: Hebe_Id_04_Mobile,
      title: t('hebe_id_04_title'),
      desc: t('hebe_id_04_desc')
    }
  ];
  return (
    <FeatureCards id="hebe-designed-around-you" theme="light" title={t('hebe_id_title')} cards={cards} cardWidth={800} cardGap={20} mobileImageHeight={420} />
  );
}
