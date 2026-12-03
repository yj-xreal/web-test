import { product_OnePro, product_1ProPlus, product_Aura } from '@/constants/images/ipd';
import { LogoAura, LogoOnePro, Logo1ProPlus } from '@/assets/svg/ipd';

/** IPD 推荐产品卡（落地页「The Best For You」与测量结果弹窗共用），顺序：AURA → 1 Pro+ → One Pro */
export const IPD_PRODUCT_CARDS = [
  { name: 'XREAL AURA', image: product_Aura, Logo: LogoAura },
  { name: 'XREAL 1 Pro+', image: product_1ProPlus, Logo: Logo1ProPlus },
  { name: 'XREAL One Pro', image: product_OnePro, Logo: LogoOnePro }
];
