'use client';

import { useTranslations } from 'next-intl';

const QUOTE_COUNT = 16;

interface HebeQuote {
  quoteKey: string;
  nameKey: string;
}

const quotes: HebeQuote[] = Array.from({ length: QUOTE_COUNT }, (_, index) => ({
  quoteKey: `hebe_reviews_quote_${index + 1}`,
  nameKey: `hebe_reviews_name_${index + 1}`
}));

/**
 * 第 11 屏（信任和背书）：上下两排引言卡片自动轮播（参考 aura ReviewsSection）。
 * 每排内容渲染两遍实现无缝循环，第二排反向且 aria-hidden；尺寸遵新设计稿（桌面 413×320 卡片）。
 */
export default function ReviewsSection() {
  const t = useTranslations('HebePage');

  const renderCard = (quote: HebeQuote, key: string) => (
    <figure
      className="flex h-[200px] w-[340px] shrink-0 flex-col justify-between rounded-[12px] bg-[#1f1f1f] p-[16px] md:h-[320px] md:w-[413px] md:rounded-[24px] md:bg-[#1c1c1c] md:p-[40px]"
      key={key}
    >
      <div>
        <p className="text-[48px] leading-[58px] font-medium tracking-[-0.04em] text-white">&ldquo;</p>
        <blockquote className="m-0 -mt-[20px] text-[16px] leading-[21px] font-medium tracking-[-0.02em] text-[#ffffff91] md:mt-0 md:text-[20px] md:leading-[26px]">
          {t(quote.quoteKey)}
        </blockquote>
      </div>
      <figcaption className="text-[16px] leading-[21px] font-medium tracking-[-0.02em] text-[#ffffff91] md:text-[20px] md:leading-[26px]">
        {t(quote.nameKey)}
      </figcaption>
    </figure>
  );

  const renderGroup = (keyPrefix: string) => (
    <div className="flex shrink-0 gap-[10px] pr-[10px]" key={keyPrefix}>
      {quotes.map(quote => renderCard(quote, `${keyPrefix}-${quote.quoteKey}`))}
    </div>
  );

  /** 轨道：w-max（max-content）与 marquee 动画必须在同一元素上，translateX(-50%) 才等于一组卡片宽度，无缝循环 */
  const renderTrack = (animationClass: string, ariaHidden?: boolean) => (
    <div className={`flex w-max ${animationClass}`} aria-hidden={ariaHidden ? 'true' : undefined}>
      {[0, 1].map(group => renderGroup(ariaHidden ? `hidden-${group}` : `visible-${group}`))}
    </div>
  );

  return (
    <section id="hebe-reviews" className="w-full overflow-hidden bg-black md:px-[25px] pt-[60px] pb-[100px] md:bg-[#141414] md:px-0 md:py-[120px]">
      {/* 标题宽度：<768 100%+padding25；768–1280 100%+padding20；1280–1536 max-1280；>1536 max-1440；轮播轨道保持全出血 */}
      <div className="mx-auto w-full max-w-[1280px] 2xl:max-w-[1440px] px-[20px] xl:px-0">
        <h2 className="w-full text-left text-[36px] font-medium leading-[43px] tracking-[-0.03em] text-white md:text-[48px] md:leading-[58px] md:tracking-[-0.04em]">
          {t('hebe_reviews_title')}
        </h2>
      </div>

      <div
        className="mt-[30px] flex flex-col gap-[10px] md:mt-[40px] md:gap-[10px] [-webkit-mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)] [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)]"
        aria-label={t('hebe_reviews_quotes_aria_label')}
      >
        {renderTrack('animate-marquee-hebe')}
        {renderTrack('animate-marquee-hebe-reverse', true)}
      </div>
    </section>
  );
}
