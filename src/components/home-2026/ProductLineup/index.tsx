import type { CSSProperties } from 'react';
import '../home.css';
import ShinyButtonCMS from '@/components/common/ShinyButtonCMS';
import HomeVideo from '../HomeVideo';
import StepNavigator from '../StepNavigator';
import LineupMotion from '../LineupMotion';
import type { CMSProductLineupPanel } from '@/types';
import styles from './index.module.scss';

/* eslint-disable @next/next/no-img-element -- Product logos keep the wireframe's image geometry. */

// PC / mobile media variants: the breakpoint matches the lineup's phone layout,
// and the same contract as the hero — the browser picks one at load, so no JS.
const PC_QUERY = '(min-width: 701px)';
const PHONE_QUERY = '(max-width: 700px)';

// Site-wide click tracking for lineup CTAs; the CMS button's own `content` wins.
const LINEUP_BUTTON_TRACK = {
  event_name: 'PageClick',
  custom: { page_id: 10000, elements: 'button' }
};

// Logo 高度按产品家族区分（对齐 wireframe）：xbx / rog 的字标比例特殊，
// 各自比 XREAL 系字标更高 / 更矮。CMS 没有家族字段，从运营上传的 logo
// 文件名推导；匹配不到时走统一的默认高度。
const LOGO_FAMILY_CLASS: [RegExp, string][] = [
  [/xbx/i, 'product-logo-xbx'],
  [/rog/i, 'product-logo-rog']
];

function logoFamilyClass(logoSrc: string) {
  const hit = LOGO_FAMILY_CLASS.find(([pattern]) => pattern.test(logoSrc));
  return hit ? hit[1] : '';
}

/**
 * 首页 ProductLineup（CMS `home-lineup-panel`）：每张面板是全幅卡片，媒体铺满、
 * logo 与按钮叠在上面，滚动推进轨道。面板任意张、顺序由 `order` 决定；
 * 文案对齐由 `data-text-align` 交给 CSS；卡片上会变色的只有 logo（图自带颜色）
 * 与按钮（配色由按钮自己的 `buttonType` 决定），没有整卡黑白开关。
 */
export default async function ProductLineup({ panels }: { panels?: CMSProductLineupPanel[] | null }) {
  const items = panels ?? [];
  // 该语言没有配置面板时整段不渲染 —— 下面 500svh 的滚动剧场是这一段的一部分。
  if (!items.length) return null;
  const single = items.length < 2;
  return (
    <section
      className={`lineup home-2026 ${styles.root}`}
      id="lineup"
      aria-label="Product families"
      // 滚动剧场的高度按面板数走：面板越多，轨道越长（见 index.module.scss）。
      style={{ '--lineup-panels': items.length } as CSSProperties}
      data-lineup-single={single ? '' : undefined}
    >
      <div className="immersive-hero-whiteout" data-hero-whiteout="" aria-hidden="true"></div>
      <div className="lineup-grid" data-lineup="">
        <div className="lineup-floating-heading" data-lineup-heading="" aria-live="polite"></div>
        <div className="lineup-rail" data-lineup-rail="">
          {items.map((panel, index) => (
            <article key={panel.documentId} className={index === 0 ? 'lineup-panel is-active' : 'lineup-panel'} data-text-align={panel.textAlign}>
              {panel.media.map((media, mediaIndex) => {
                // 第一条媒体默认可见；≥2 条时由 lineupController 交叉淡入轮换。
                const className = mediaIndex === 0 ? 'lineup-panel-media is-visible' : 'lineup-panel-media';
                if (media.kind === 'image') {
                  return (
                    <picture key={`${panel.documentId}-${mediaIndex}`}>
                      {media.mobileSrc ? <source media={PHONE_QUERY} srcSet={media.mobileSrc} /> : null}
                      <img
                        className={className}
                        src={media.src}
                        alt=""
                        loading={mediaIndex === 0 ? 'eager' : 'lazy'}
                        fetchPriority={mediaIndex === 0 ? 'high' : undefined}
                        aria-hidden="true"
                      />
                    </picture>
                  );
                }
                return (
                  <HomeVideo
                    key={`${panel.documentId}-${mediaIndex}`}
                    lazy
                    className={className}
                    fallbackPoster={panel.poster}
                    poster={panel.poster}
                    autoPlay={mediaIndex === 0}
                    muted
                    playsInline
                    // 单条视频播完会停在最后一帧，循环播放；多条由控制器接力。
                    loop={panel.media.length < 2}
                    preload={mediaIndex === 0 ? 'auto' : 'metadata'}
                    aria-hidden="true"
                  >
                    {media.mobileSrc ? (
                      <>
                        <source media={PC_QUERY} src={media.src} />
                        <source media={PHONE_QUERY} src={media.mobileSrc} />
                      </>
                    ) : (
                      <source src={media.src} />
                    )}
                  </HomeVideo>
                );
              })}
              {/* CMS heading 可能是空白串（/us 线上 5 个 tab 全是 aria-label=" "），
                  trim 后回退到 title，保证 button-name 审计可过；h2 视觉不受影响 */}
              <button className="tab" type="button" aria-label={panel.heading.trim() || panel.title} aria-expanded={index === 0}>
                <h2>{panel.heading}</h2>
              </button>
              <div className="product-track">
                <article className="product-card">
                  <div className="image-box">
                    <span>{panel.title}</span>
                  </div>
                  <h3 className="product-logo-title">
                    <img className={`product-logo ${logoFamilyClass(panel.logoSrc)}`} src={panel.logoSrc} alt={panel.title} />
                  </h3>
                  <div className="btn-row">
                    {panel.buttons.map((button, buttonIndex) => (
                      <ShinyButtonCMS key={`${button.text}-${button.link}-${buttonIndex}`} content={LINEUP_BUTTON_TRACK} {...button} />
                    ))}
                  </div>
                </article>
              </div>
            </article>
          ))}
        </div>
        <StepNavigator className="lineup-dots" data-lineup-dots="" role="tablist" aria-label="Product families" showArrows={false}>
          {items.map((panel, index) => (
            <button
              key={panel.documentId}
              className={index === 0 ? 'lineup-dot is-active' : 'lineup-dot'}
              type="button"
              role="tab"
              aria-selected={index === 0}
              aria-label={`Show ${panel.title}`}
            ></button>
          ))}
        </StepNavigator>
      </div>
      <LineupMotion />
    </section>
  );
}
