/**
 * gallery 章节（标题 + 媒体卡 + tab 切换 + 滑动进度条 + 说明文字）配置。
 * PC：Frame 2147231376（1440 宽）；移动端：Frame 2147231358（390 宽）。
 * 媒体占位：src 留空 → ChapterMediaView 渲染白色占位卡，CDN 资源上线后替换。
 */

import type { ChapterMedia } from './auraChapters';
import {
  Cinematic_Viewing,
  Creative_Exploration,
  Expansibe_Entertainment,
  Flexible_Productivity,
  Selectable_IPDS_Sizes,
  Temples_Hinges,
  Nose_Pads_2x,
  Prescrition_Lenses_2x,
  Xreal_1s_Coprocessor,
  Snapdragon_Reality_Platform,
  RGB_Camera,
  Tracking_Camera
} from '@/constants/images/aura';

/** gallery 章节子项（tab + 说明 + 媒体卡的最小单元） */
export type GalleryChapterItem = {
  /** 子项 id（用于 aria 与调试，全局唯一） */
  id: string;
  /** tab 文案 i18n key（16px Medium，激活 #fff / 未激活 #ffffffb2） */
  tabKey: string;
  /** 底部说明文字 i18n key（PC 800px / 移动端 350px 居中，#ffffffb2） */
  bodyKey: string;
  /** 媒体卡（PC 1260×600 圆角 32；移动端 197px 高圆角 12） */
  media: ChapterMedia;
};

export type GalleryChapterConfig = {
  /** section 锚点 id */
  id: string;
  /** 标题 i18n key（PC 36px / 移动端 24px Bold） */
  titleKey: string;
  /** 无障碍标签 i18n key */
  ariaLabelKey: string;
  /** tab 切换的子项列表 */
  items: GalleryChapterItem[];
};

export const AURA_GALLERY_CHAPTERS = {
  /** 第 4屏 Frame 2147231331：Digital Content in Real Space，观影/娱乐/办公/创作四 tab */
  entertainment: {
    id: 'entertainment',
    titleKey: 'gallery_entertainment_title',
    ariaLabelKey: 'gallery_entertainment_aria_label',
    items: [
      {
        id: 'cinematic-viewing',
        tabKey: 'gallery_entertainment_1_tab',
        bodyKey: 'gallery_entertainment_1_body',
        media: { kind: 'image', src: Cinematic_Viewing }
      },
      {
        id: 'expansive-entertainment',
        tabKey: 'gallery_entertainment_2_tab',
        bodyKey: 'gallery_entertainment_2_body',
        media: { kind: 'video', src: Expansibe_Entertainment }
      },
      {
        id: 'flexible-productivity',
        tabKey: 'gallery_entertainment_3_tab',
        bodyKey: 'gallery_entertainment_3_body',
        media: { kind: 'image', src: Flexible_Productivity }
      },
      {
        id: 'creative-exploration',
        tabKey: 'gallery_entertainment_4_tab',
        bodyKey: 'gallery_entertainment_4_body',
        media: { kind: 'video', src: Creative_Exploration }
      }
    ]
  },
  /** 舒适细节：Selectable IPD Sizes 等四个卖点 */
  comfort: {
    id: 'comfort',
    titleKey: 'gallery_comfort_title',
    ariaLabelKey: 'gallery_comfort_aria_label',
    items: [
      {
        id: 'ipd-sizes',
        tabKey: 'gallery_comfort_1_tab',
        bodyKey: 'gallery_comfort_1_body',
        media: { kind: 'image', src: Selectable_IPDS_Sizes }
      },
      {
        id: 'temples-hinges',
        tabKey: 'gallery_comfort_2_tab',
        bodyKey: 'gallery_comfort_2_body',
        media: { kind: 'video', src: Temples_Hinges }
      },
      {
        id: 'nose-pads',
        tabKey: 'gallery_comfort_3_tab',
        bodyKey: 'gallery_comfort_3_body',
        media: { kind: 'image', src: Nose_Pads_2x }
      },
      {
        id: 'prescription-lenses',
        tabKey: 'gallery_comfort_4_tab',
        bodyKey: 'gallery_comfort_4_body',
        media: { kind: 'image', src: Prescrition_Lenses_2x }
      }
    ]
  },
  /** 芯片架构：Dual-Chip Architecture and World-Facing Sensor Array 四 tab（X1S 协处理器 / Snapdragon / RGB 相机 / 追踪相机） */
  chip: {
    id: 'chip',
    titleKey: 'gallery_chip_title',
    ariaLabelKey: 'gallery_chip_aria_label',
    items: [
      {
        id: 'chip-coprocessor',
        tabKey: 'gallery_chip_1_tab',
        bodyKey: 'gallery_chip_1_body',
        media: { kind: 'video', src: Xreal_1s_Coprocessor }
      },
      {
        id: 'chip-snapdragon',
        tabKey: 'gallery_chip_2_tab',
        bodyKey: 'gallery_chip_2_body',
        media: { kind: 'video', src: Snapdragon_Reality_Platform }
      },
      {
        id: 'chip-rgb-camera',
        tabKey: 'gallery_chip_3_tab',
        bodyKey: 'gallery_chip_3_body',
        media: { kind: 'video', src: RGB_Camera }
      },
      {
        id: 'chip-tracking-cameras',
        tabKey: 'gallery_chip_4_tab',
        bodyKey: 'gallery_chip_4_body',
        media: { kind: 'video', src: Tracking_Camera }
      }
    ]
  }
} as const satisfies Record<string, GalleryChapterConfig>;
