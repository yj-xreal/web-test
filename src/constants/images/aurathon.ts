// XREAL AURATHON 图片 / 外链常量。资源桶：www-xreal-com/images/aurathon/
const RESOURCE = process.env.NEXT_PUBLIC_RESOURCE_URL ?? '';
const aurathon = (file: string) => `${RESOURCE}images/aurathon/${file}`;

export const AURATHON_SHOP_URL = 'https://jp.shop.xreal.com/';

export const AURATHON_IMG = {
  aura: aurathon('aura.webp'),
  yourTurnDesktop: aurathon('YourTurn_Desktop.webp'),
  yourTurnMobile: aurathon('YourTurn_Mobile.webp'),
  lastCallDesktop: aurathon('ANewAura_Desktop.webp'),
  lastCallMobile: aurathon('ANewAura_Mobile.webp'),
  couponDesktop: aurathon('Coupon_Desktop.webp'),
  couponMobile: aurathon('Coupon_Mobile.webp'),
  stepDesktop: aurathon('step_desktop.webp'),
  stepMobile: aurathon('step_mobile.webp'),
  stepUnfoldDesktop: aurathon('step_unfold_desktop.webp'),
  stepUnfoldMobile: aurathon('step_unfold_mobile.webp')
} as const;

// 整张奖项卡图（已含标题/角标/产品/文案），顺序对应 AWARDS items
export const AurathonAwardImages = ['award1', 'award2', 'award3', 'award4', 'award5', 'award6'].map(name => aurathon(`${name}.webp`));

// 顺序对应 JUDGES items（文档顺序）：
// 岩﨑 p7 • 久保田 p9 • 小林 p4 • せきぐち p3 • 高橋 p1 • 鳴海 p8 • 三上 p10 • 吉田 p2 • 渡邊 p11 • 劉 p6 • 高天夫 p5
export const JudgeAvatars: string[] = ['p7', 'p9', 'p4', 'p3', 'p1', 'p8', 'p10', 'p2', 'p11', 'p6', 'p5'].map(name => aurathon(`${name}.webp`));
