import HeroSection from '../HeroSection';
import type { HeroSlide, HeroSlideMedia } from '../hooks/useHeroController';
import type { CMSHeroSlide } from '@/types';

/**
 * 一张 CMS slide 的四个媒体槽位折成 hero 的媒体形态：PC 是主媒体，手机变体可缺省，
 * 缺省时手机沿用主媒体。视频优先于图片，与 ProductBoxCMS 的判断一致。
 */
function toSlideMedia(slide: CMSHeroSlide): HeroSlideMedia | null {
  const videoSrc = (slide.videoSrc ?? '').trim();
  const imageSrc = (slide.backgroundSrc ?? '').trim();
  const mobileVideoSrc = (slide.videoMobileSrc ?? '').trim();
  const mobileImageSrc = (slide.backgroundMobileSrc ?? '').trim();

  let desktop: { kind: HeroSlideMedia['kind']; src: string } | null = null;
  if (videoSrc) {
    desktop = { kind: 'video', src: videoSrc };
  } else if (imageSrc) {
    desktop = { kind: 'image', src: imageSrc };
  }

  if (!desktop) return null;
  if (mobileVideoSrc) return { ...desktop, mobileKind: 'video', mobileSrc: mobileVideoSrc };
  if (mobileImageSrc) return { ...desktop, mobileKind: 'image', mobileSrc: mobileImageSrc };
  return desktop;
}

/**
 * CMS 数据与 HeroSection 之间的适配层（首页迁移 E0-3）：
 * `home-hero-slide` 按 `order` 排好序传进来，任意张数。设计稿里大标题只有一条 ——
 * `title` 整条交给 HeroSection，`<br>` 或真实换行由它拆成多行；没有数据时整段 hero 不渲染。
 */
export default function HeroSectionCMS({ slides }: { slides?: CMSHeroSlide[] | null }) {
  const heroSlides: HeroSlide[] = [];
  for (const slide of slides ?? []) {
    const media = toSlideMedia(slide);
    if (!media) continue;
    heroSlides.push({
      id: slide.documentId,
      title: slide.title ?? '',
      description: slide.desc ?? '',
      buttons: slide.buttons ?? [],
      media,
      dotLabel: `Show slide ${heroSlides.length + 1}`
    });
  }
  return <HeroSection slides={heroSlides} />;
}
