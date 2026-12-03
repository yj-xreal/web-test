// xbx フロントフレーム・デザインチャレンジ 2026 落地页图片
// CDN 目录：www-xreal-com/images/xbx-frame-challenge-2026/
const HeroKvPc = `${process.env.NEXT_PUBLIC_RESOURCE_URL}images/xbx-frame-challenge-2026/hero-kv-pc.webp`;
const HeroKvMobile = `${process.env.NEXT_PUBLIC_RESOURCE_URL}images/xbx-frame-challenge-2026/hero-kv-mobile.webp`;
const BrandCollage = `${process.env.NEXT_PUBLIC_RESOURCE_URL}images/xbx-frame-challenge-2026/brand-collage.webp`;
const PrizeMakerGrand = `${process.env.NEXT_PUBLIC_RESOURCE_URL}images/xbx-frame-challenge-2026/prize-maker-grand.webp`;
const PrizeMakerCreative = `${process.env.NEXT_PUBLIC_RESOURCE_URL}images/xbx-frame-challenge-2026/prize-maker-creative.webp`;
const PrizeMakerDesign = `${process.env.NEXT_PUBLIC_RESOURCE_URL}images/xbx-frame-challenge-2026/prize-maker-design.webp`;
const PrizeIdeaGrand = `${process.env.NEXT_PUBLIC_RESOURCE_URL}images/xbx-frame-challenge-2026/prize-idea-grand.webp`;
const PrizeDiyGrand = `${process.env.NEXT_PUBLIC_RESOURCE_URL}images/xbx-frame-challenge-2026/prize-diy-grand.webp`;
const PrizeDiyCreative = `${process.env.NEXT_PUBLIC_RESOURCE_URL}images/xbx-frame-challenge-2026/prize-diy-creative.webp`;
const HowToWhiteFrame = `${process.env.NEXT_PUBLIC_RESOURCE_URL}images/xbx-frame-challenge-2026/howto-white-frame.webp`;
const HowToBg = `${process.env.NEXT_PUBLIC_RESOURCE_URL}images/xbx-frame-challenge-2026/howto-bg.webp`;
const SponsorBambulab = `${process.env.NEXT_PUBLIC_RESOURCE_URL}images/xbx-frame-challenge-2026/sponsor-bambulab.webp`;
const JudgeAvatar01 = `${process.env.NEXT_PUBLIC_RESOURCE_URL}images/xbx-frame-challenge-2026/judge-avatar-01.webp`;
const JudgeAvatar02 = `${process.env.NEXT_PUBLIC_RESOURCE_URL}images/xbx-frame-challenge-2026/judge-avatar-02.webp`;

// 受賞ギャラリー（winner-list）：p1-p3 各 8 张，顺序即设计稿第 1/2/3 行，400×225，图片内已含作者名
const WinnerKolImages = Array.from({ length: 24 }, (_, index) => {
  const group = Math.floor(index / 8) + 1;
  return `${process.env.NEXT_PUBLIC_RESOURCE_URL}images/xbx-frame-challenge-2026/winner-list/p${group}/kol${index + 1}_1x.webp`;
});

// 受賞作品画像（winner-list 直下、設計稿 734:* の各カードに対応）
const WinnerAwardImages = {
  makerGrand: `${process.env.NEXT_PUBLIC_RESOURCE_URL}images/xbx-frame-challenge-2026/winner-list/rectangle_4479.webp`,
  makerCreative: `${process.env.NEXT_PUBLIC_RESOURCE_URL}images/xbx-frame-challenge-2026/winner-list/rectangle_4482.webp`,
  makerDesign1: `${process.env.NEXT_PUBLIC_RESOURCE_URL}images/xbx-frame-challenge-2026/winner-list/rectangle_4483.webp`,
  makerDesign2: `${process.env.NEXT_PUBLIC_RESOURCE_URL}images/xbx-frame-challenge-2026/winner-list/rectangle_4484.webp`,
  makerDesign3: `${process.env.NEXT_PUBLIC_RESOURCE_URL}images/xbx-frame-challenge-2026/winner-list/rectangle_4485.webp`,
  ideaGrand: `${process.env.NEXT_PUBLIC_RESOURCE_URL}images/xbx-frame-challenge-2026/winner-list/rectangle_4486.webp`
};

export {
  HeroKvPc,
  HeroKvMobile,
  BrandCollage,
  PrizeMakerGrand,
  PrizeMakerCreative,
  PrizeMakerDesign,
  PrizeIdeaGrand,
  PrizeDiyGrand,
  PrizeDiyCreative,
  HowToWhiteFrame,
  HowToBg,
  SponsorBambulab,
  JudgeAvatar01,
  JudgeAvatar02,
  WinnerKolImages,
  WinnerAwardImages
};
