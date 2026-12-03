'use client';
import '../home.css';
import ShinyButtonCMS from '@/components/common/ShinyButtonCMS';
import { home2026_Hero1sPoster, home2026_HeroAssemblyPc } from '@/constants/images/home-2026';
import StepNavigator from '../StepNavigator';
import styles from './index.module.scss';
import HeroScreenMotion from '../HeroScreenMotion';
import GradualBlur from '../GradualBlur';
import { useHeroController, type HeroSlide, type HeroSlideMedia } from '../hooks/useHeroController';
import { ASSEMBLY_NEAR_VIEWPORT } from '../hooks/useHeroAssembly';
import { useNavBlurGuard } from '../hooks/useNavBlurGuard';
import HomeVideo from '../HomeVideo';

// A slide title marks its line breaks with `<br>` (as typed in the CMS) or a
// real newline; each line becomes its own span so the reveal animation keeps
// per-line progress. 运营有时会用“空格行”给首屏占位，这里把纯空白行转成不换行
// 空格，让浏览器保留这条行盒；真正完全为空字符串时仍视为缺失文案。
const TITLE_LINE_BREAK = /<\/?br\s*\/?>|\r?\n/i;
const DESCRIPTION_LINE_BREAK = /\r?\n/;
const PLACEHOLDER_SPACE = '\u00A0';

// PC / mobile media variants: the breakpoint matches the hero's phone layout
// (useHeroController / the styles below). The browser picks one at load, so a
// CMS slide can carry a lighter phone encode without any JS.
const PC_QUERY = '(min-width: 701px)';
const PHONE_QUERY = '(max-width: 700px)';

/**
 * 视频的两端媒体：有手机变体时按断点分工，浏览器自己选，缩放/切屏都不需要 JS；
 * 只有 PC 版时必须给一条不带 media 的 source —— `<source media>` 全都不匹配时
 * Chrome 会把视频判成 NETWORK_NO_SOURCE 直接放弃加载，手机上就只剩 poster 了。
 */
function videoSources(media: HeroSlideMedia) {
  if (!media.mobileSrc) return <source src={media.src} />;
  return (
    <>
      <source media={PC_QUERY} src={media.src} />
      <source media={PHONE_QUERY} src={media.mobileSrc} />
    </>
  );
}

// Site-wide click tracking for hero CTAs; the CMS button's own `content` wins.
const HERO_BUTTON_TRACK = {
  event_name: 'PageClick',
  custom: { page_id: 10000, elements: 'button' }
};

export default function HeroSection({ slides }: { slides?: HeroSlide[] }) {
  const { root, active, product, products, setActive } = useHeroController(slides);
  useNavBlurGuard(root);
  // No slides configured for this locale (CMS empty) means no hero at all —
  // the scroll theatre below is part of the section and goes with it.
  if (!products.length) return null;
  // The assembly screen starts on the first slide's media and swaps per slide;
  // both of its slots hold that same media until the first switch.
  const initialMedia = products[0].media;
  const initialIsImage = initialMedia.kind === 'image';
  // Videos declare their sources (the browser picks the variant at load); a
  // still has no media-query source, so its primary src is rendered directly.
  const initialSources = initialIsImage ? null : videoSources(initialMedia);
  const initialImageSrc = initialIsImage ? initialMedia.src : undefined;
  const titleLines = product.title === '' ? [] : product.title.split(TITLE_LINE_BREAK).map(line => (line.trim() === '' ? PLACEHOLDER_SPACE : line));
  const hasTitle = titleLines.length > 0;
  const descriptionLines = product.description.split(DESCRIPTION_LINE_BREAK);
  const hasWhitespaceOnlyDescription = product.description !== '' && descriptionLines.every(line => line.trim() === '');
  const descriptionPlaceholderLines = hasWhitespaceOnlyDescription ? descriptionLines.map(() => PLACEHOLDER_SPACE) : [];
  const descriptionText = hasWhitespaceOnlyDescription ? descriptionPlaceholderLines.join('\n') : product.description;
  const hasDescription = descriptionText !== '';
  const descriptionClassName = !hasDescription ? styles.copyDescriptionEmpty : undefined;
  // `data-homepage` is the style-diff baseline's Y anchor (upstream puts it on
  // the page root; in the hero-only phase this section is the page content).
  return (
    <section ref={root} className={`immersive-hero home-2026 ${styles.root}`} data-homepage="" data-hero="" aria-label="Featured XREAL products">
      <div className="immersive-stage" data-scroll-hero-stage="" data-step-surface="">
        <div className={styles.blurLayer}>
          <GradualBlur
            target="parent"
            position="top"
            height="var(--nav-blur-height, 4.5rem)"
            strength={2}
            divCount={6}
            curve="bezier"
            exponential
            opacity={1}
          />
        </div>
        <div className="immersive-hero-media" data-hero-media="" aria-hidden="true">
          <div className="immersive-video-frame" data-hero-video-frame="">
            {products.map((item, index) => (
              <div key={item.id} className={index === active ? 'immersive-slide is-active' : 'immersive-slide'}>
                {item.media.kind === 'image' ? (
                  <picture>
                    {item.media.mobileSrc ? <source media={PHONE_QUERY} srcSet={item.media.mobileSrc} /> : null}
                    {/* Same fetch mode as the assembly screen stills below: the
                        browser partitions its HTTP cache by CORS mode, so this
                        slide's still would otherwise be downloaded a second time
                        for the screen that shares its URL. */}
                    <img
                      src={item.media.src}
                      alt=""
                      crossOrigin="anonymous"
                      loading={index === 0 ? 'eager' : 'lazy'}
                      fetchPriority={index === 0 ? 'high' : undefined}
                    />
                  </picture>
                ) : (
                  <HomeVideo
                    fallbackPoster={home2026_Hero1sPoster}
                    // Same fetch mode as the assembly screen videos below: the
                    // screen replays this slide's clip from the HTTP cache, and a
                    // no-CORS request would not share that partition, so the clip
                    // would be downloaded a second time.
                    crossOrigin="anonymous"
                    autoPlay={index === 0}
                    muted
                    loop
                    playsInline
                    webkit-playsinline=""
                    preload={index === 0 ? 'auto' : 'metadata'}
                  >
                    {videoSources(item.media)}
                  </HomeVideo>
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="immersive-sequence-mask" data-hero-sequence-mask="" aria-hidden="true"></div>
        <div className="immersive-hero-blur" data-hero-blur="" aria-hidden="true"></div>
        <div className="immersive-copy" data-hero-copy="" aria-live="polite">
          <h1 className={hasTitle ? undefined : styles.copyTitleEmpty} data-gradient-title="" data-gradient-load="true" data-page-title="">
            {titleLines.map((line, index) => (
              <span key={`${index}-${line === PLACEHOLDER_SPACE ? 'placeholder' : line}`} className="gradient-line" data-gradient-line="">
                {line}
              </span>
            ))}
          </h1>
          <p className={descriptionClassName} data-supporting-copy="inverse">
            {hasWhitespaceOnlyDescription
              ? descriptionPlaceholderLines.map((line, index) => (
                  <span key={`placeholder-${index}`} className={styles.copyDescriptionPlaceholderLine}>
                    {line}
                  </span>
                ))
              : descriptionText}
          </p>
          <div data-hero-actions="">
            {product.buttons.map((button, index) => (
              <ShinyButtonCMS key={`${button.text}-${button.link}-${index}`} content={HERO_BUTTON_TRACK} {...button} />
            ))}
          </div>
        </div>
        <div className="immersive-controls" data-hero-controls="">
          <StepNavigator className="immersive-dots" role="tablist" aria-label="Featured products" arrowPlacement="edges" swipe>
            {products.map((item, index) => (
              <button
                key={item.id}
                onClick={() => setActive(index)}
                className={index === active ? 'immersive-dot is-active' : 'immersive-dot'}
                type="button"
                role="tab"
                aria-selected={index === active}
                aria-label={item.dotLabel}
              ></button>
            ))}
          </StepNavigator>
        </div>
      </div>
      <div className="immersive-assembly" data-assembly="" aria-label="XREAL product assembly animation">
        <div className="immersive-assembly-stage" data-assembly-stage="">
          {/* `lazy` keeps the 4MB film out of the first-paint bandwidth window;
              it loads once the assembly nears the viewport, like the scrub.
              The film lives in a `position: fixed` stage whose box always
              covers the viewport — watching it (or the video) would report near
              at once. Watch the scroll-driven assembly container instead, with
              the shared margin that reaches half a viewport above it. */}
          <HomeVideo
            fallbackPoster={home2026_Hero1sPoster}
            className="immersive-assembly-video"
            data-assembly-video=""
            muted
            playsInline
            preload="metadata"
            lazy
            lazyWatch={{ closest: '.immersive-assembly', ahead: ASSEMBLY_NEAR_VIEWPORT }}
          >
            <source src={home2026_HeroAssemblyPc} type="video/mp4" />
          </HomeVideo>
          <div className="immersive-assembly-screen" data-assembly-screen="" data-assembly-screen-active-slot="0" aria-hidden="true">
            <div className="immersive-assembly-screen-content" data-assembly-screen-content="">
              <canvas className="immersive-assembly-three-screen" data-assembly-three-screen=""></canvas>
              <HomeVideo
                fallbackPoster={home2026_Hero1sPoster}
                className={initialIsImage ? undefined : 'is-active'}
                data-assembly-screen-video="0"
                crossOrigin="anonymous"
                muted
                loop
                playsInline
                // The same clip as the hero slide; useHeroController starts it
                // once the slide has buffered so it comes from the HTTP cache.
                preload="none"
              >
                {initialSources}
              </HomeVideo>
              <HomeVideo
                fallbackPoster={home2026_Hero1sPoster}
                data-assembly-screen-video="1"
                crossOrigin="anonymous"
                muted
                loop
                playsInline
                // Only used once a slide change loads the next clip into it;
                // until then it would download the same clip a second time.
                preload="none"
              >
                {initialSources}
              </HomeVideo>
              {/* Still slots: both the 3D texture source and the no-WebGL / reduced-motion fallback layer */}
              {/* eslint-disable-next-line @next/next/no-img-element -- the renderer re-sources these two imperatively, so they must stay plain <img> */}
              <img className={initialIsImage ? 'is-active' : undefined} data-assembly-screen-image="0" crossOrigin="anonymous" src={initialImageSrc} alt="" />
              {/* eslint-disable-next-line @next/next/no-img-element -- same element, second slot */}
              <img data-assembly-screen-image="1" crossOrigin="anonymous" src={initialImageSrc} alt="" />
            </div>
          </div>
        </div>
      </div>
      <HeroScreenMotion />
    </section>
  );
}
