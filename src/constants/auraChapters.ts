/**
 * Aura 页章节屏（第 2/5/7/9 屏）媒体资源配置。
 * 资源为图片或视频二选一（kind 区分），桌面/移动端可分别指定。
 * 占位说明：当前统一使用 Aura_Product_Hero_Loop 视频占位，正式资源上线 CDN 后替换。
 */

import {
  Made_For_Everyday_Life,
  Ost_Presence_2x,
  Lightweight_Portable,
  Natural_Multimodal_Interaction,
  AndroidXR_2x_Design,
  Gemini_Device_Control_2x,
  Gemini_Learn_More_2x,
  Gemini_Is_Here_To_Help,
  Rich_Spatial_Experience,
  Into_Memories,
  Visit_Before_You_Go,
  VR_180t,
  Packed_With_Innovation
} from './images/aura';

export type ChapterMedia = {
  /** 图片或视频 */
  kind: 'image' | 'video';
  /** 桌面端资源地址 */
  src: string;
  /** 移动端资源地址（缺省复用 src） */
  mobileSrc?: string;
  /** 视频 MIME 类型 */
  type?: string;
};

/** rail 章节子项（第 3/6/8 屏 sticky 滚动切换的最小单元） */
export type RailChapterItem = {
  /** 子项 id（用于 aria 与调试，全局唯一） */
  id: string;
  /** 标题 i18n key（PC 36px / 移动端 24px Bold） */
  titleKey: string;
  /** 正文 i18n key（PC 16px / 移动端 16px，#ffffffb2） */
  bodyKey: string;
  /** 媒体（750×422 圆角卡片；src 为空时渲染固定尺寸占位框） */
  media: ChapterMedia;
};

export type RailChapterConfig = {
  /** section 锚点 id */
  id: string;
  /** 无障碍标签 i18n key */
  ariaLabelKey: string;
  /** sticky 滚动切换的子项列表 */
  items: RailChapterItem[];
};

export type ChapterConfig = {
  /** section 锚点 id（沿用页面既有锚点） */
  id: string;
  /** i18n keys */
  eyebrowKey: string;
  titleKey: string;
  bodyKey: string;
  ariaLabelKey: string;
  /** 主媒体（眼镜渲染图等） */
  media: ChapterMedia;
};

export const AURA_CHAPTERS = {
  /** 第 2屏 Wireframe-78：Made for Everyday Life */
  experience: {
    id: 'experience',
    eyebrowKey: 'chapter_experience_eyebrow',
    titleKey: 'chapter_experience_title',
    bodyKey: 'chapter_experience_body',
    ariaLabelKey: 'chapter_experience_aria_label',
    media: { kind: 'video', src: Made_For_Everyday_Life }
  },
  /** 第 5屏 Wireframe-82：Gemini Is Here to Help */
  gemini: {
    id: 'gemini',
    eyebrowKey: 'chapter_gemini_eyebrow',
    titleKey: 'chapter_gemini_title',
    bodyKey: 'chapter_gemini_body',
    ariaLabelKey: 'chapter_gemini_aria_label',
    media: { kind: 'image', src: Gemini_Is_Here_To_Help }
  },
  /** 第 7屏 Frame 2147231290：Rich Spatial Experiences */
  spatial: {
    id: 'why',
    eyebrowKey: 'chapter_spatial_eyebrow',
    titleKey: 'chapter_spatial_title',
    bodyKey: 'chapter_spatial_body',
    ariaLabelKey: 'chapter_spatial_aria_label',
    media: { kind: 'video', src: Rich_Spatial_Experience }
  },
  /** 第 9屏 Wireframe-79：Packed with Innovation */
  technology: {
    id: 'technology',
    eyebrowKey: 'chapter_technology_eyebrow',
    titleKey: 'chapter_technology_title',
    bodyKey: 'chapter_technology_body',
    ariaLabelKey: 'chapter_technology_aria_label',
    media: { kind: 'image', src: Packed_With_Innovation }
  }
} as const satisfies Record<string, ChapterConfig>;

/** rail 章节子项工厂：src 为空时渲染固定尺寸占位框（CDN 资源后期替换）；按扩展名自动识别图片/视频 */
const railItem = (id: string, titleKey: string, bodyKey: string, src = ''): RailChapterItem => ({
  id,
  titleKey,
  bodyKey,
  media: src.endsWith('.mp4') ? { kind: 'video', src, type: 'video/mp4' } : { kind: 'image', src }
});

/**
 * rail 章节（第 3/6/8 屏）：sticky 一屏 + 滚动逐项切换 + 左侧指示条轨道。
 * PC：Frame 2147231325 / 2147231326 / 2147231327（1440×~3300）。
 * 移动端：Frame 2147231356 / 2147231355 / 2147231357（390×~2400，静态堆叠）。
 */
export const AURA_RAIL_CHAPTERS = {
  /** 第 3屏 Frame 2147231325：跟着第 2 屏 experience 之后 */
  experienceFeatures: {
    id: 'experience-features',
    ariaLabelKey: 'rail_experience_aria_label',
    items: [
      railItem('optical-see-through', 'rail_experience_1_title', 'rail_experience_1_body', Ost_Presence_2x),
      railItem('lightweight-portable', 'rail_experience_2_title', 'rail_experience_2_body', Lightweight_Portable),
      railItem('multimodal-interaction', 'rail_experience_3_title', 'rail_experience_3_body', Natural_Multimodal_Interaction),
      railItem('android-xr-ecosystem', 'rail_experience_4_title', 'rail_experience_4_body', AndroidXR_2x_Design)
    ]
  },
  /** 第 6屏 Frame 2147231326：跟着第 5 屏 gemini 之后 */
  geminiFeatures: {
    id: 'gemini-features',
    ariaLabelKey: 'rail_gemini_aria_label',
    items: [
      railItem('pick-a-recipe', 'rail_gemini_1_title', 'rail_gemini_1_body', Gemini_Device_Control_2x),
      railItem('tell-me-about-this', 'rail_gemini_2_title', 'rail_gemini_2_body', Gemini_Learn_More_2x)
      // railItem('find-a-cool-spot', 'rail_gemini_3_title', 'rail_gemini_3_body', Gemini_Search_Discover_2x),
      // railItem('give-me-a-spark', 'rail_gemini_4_title', 'rail_gemini_4_body', Gemini_Get_Instant_Help_2x)
    ]
  },
  /** 第 8屏 Frame 2147231327：跟着第 7 屏 spatial 之后 */
  spatialFeatures: {
    id: 'spatial-features',
    ariaLabelKey: 'rail_spatial_aria_label',
    items: [
      railItem('spatial-photos', 'rail_spatial_1_title', 'rail_spatial_1_body', Into_Memories),
      railItem('immersive-3d', 'rail_spatial_2_title', 'rail_spatial_2_body', Visit_Before_You_Go),
      // railItem('circle-to-search', 'rail_spatial_3_title', 'rail_spatial_3_body', Spatial_Experience_Search),
      railItem('vr180-360', 'rail_spatial_4_title', 'rail_spatial_4_body', VR_180t)
    ]
  }
} as const satisfies Record<string, RailChapterConfig>;
