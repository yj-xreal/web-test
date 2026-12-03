import '../home.css';
import { getTranslations } from 'next-intl/server';
import styles from './index.module.scss';
import StepNavigator from '../StepNavigator';
import ScenesMotion from '../ScenesMotion';
import {
  home2026_ScenesEntertainmentSofa,
  home2026_ScenesEntertainmentSofaMobile,
  home2026_ScenesExtraGallery,
  home2026_ScenesExtraGame,
  home2026_ScenesExtraMatch,
  home2026_ScenesExtraR1,
  home2026_ScenesPlayRacing,
  home2026_ScenesPlayRacingMobile,
  home2026_ScenesSpatial,
  home2026_ScenesSpatialMobile,
  home2026_ScenesThumbDesk,
  home2026_ScenesThumbRacing,
  home2026_ScenesThumbSofa,
  home2026_ScenesThumbSpatial,
  home2026_ScenesTileHome,
  home2026_ScenesTileRacing2,
  home2026_ScenesTileSofaGesture,
  home2026_ScenesTileStreet,
  home2026_ScenesTileTopGames,
  home2026_ScenesTileYoga,
  home2026_ScenesWorkDesk,
  home2026_ScenesWorkDeskMobile
} from '@/constants/images/home-2026';

/* 场景图与拼贴缩略图：上游放 public 目录，本站媒体走 CDN，故用资源常量 +
   原生 <img>（媒体不在 next.config 的 remotePatterns 里）。 */
/* eslint-disable @next/next/no-img-element */

// Images for the opening field, with their aspect ratio (width / height). The
// controller flies them towards the camera round the headline, alongside the
// four scene cards.
const fieldImages: Array<[string, number]> = [
  [home2026_ScenesExtraGame, 16 / 9],
  [home2026_ScenesTileYoga, 2 / 3],
  [home2026_ScenesExtraGallery, 4 / 3],
  [home2026_ScenesTileStreet, 4 / 3],
  [home2026_ScenesThumbRacing, 4 / 3],
  [home2026_ScenesTileSofaGesture, 4 / 3],
  [home2026_ScenesExtraMatch, 4 / 3],
  [home2026_ScenesTileHome, 4 / 3],
  [home2026_ScenesThumbDesk, 4 / 3],
  [home2026_ScenesTileTopGames, 4 / 3],
  [home2026_ScenesExtraR1, 4 / 3],
  [home2026_ScenesTileRacing2, 3 / 2],
  [home2026_ScenesThumbSpatial, 4 / 3],
  [home2026_ScenesThumbSofa, 4 / 3]
];
// Two passes over the images, so the field stays full.
const fieldTiles = [...fieldImages, ...fieldImages.slice(0, 10)];

export default async function ScenesSection() {
  const t = await getTranslations('Home2026.scenes');
  return (
    <section className={`section scenes-root home-2026 ${styles.root}`} id="scenes">
      <div className="shell">
        <div
          className="scenes-scroll"
          data-scenes=""
          data-active-scene="0"
          /* 控制器（scenesController）会把中心标题改写掉，英文写死在 JS 里会盖掉翻译；
             故文案随 DOM 传下去，控制器读不到时才回落到英文。 */
          data-scene-default-title={t('title_accent')}
        >
          <div className="scenes-sticky" data-step-surface="">
            <div className="scenes-center-copy">
              <h2 data-page-title="">
                {t('title_lead')}
                <span data-scene-title="">{t('title_accent')}</span>
              </h2>
              <p data-supporting-copy="">{t('body')}</p>
            </div>
            <div className="scene-orbit" aria-label="Use cases">
              <article className="scene" id="scene-entertainment" data-scene-title={t('scene_01_title')} aria-hidden="true">
                {/* The expanded scene fills the stage, so a portrait screen gets the portrait crop. */}
                <picture>
                  <source srcSet={home2026_ScenesEntertainmentSofaMobile} media="(orientation: portrait)" />
                  <img
                    loading="lazy"
                    decoding="async"
                    className="scene-media"
                    src={home2026_ScenesEntertainmentSofa}
                    alt=""
                    draggable={false}
                    aria-hidden="true"
                  />
                </picture>
                <div className="scene-content">
                  <small>{t('scene_01_index')}</small>
                  <h3>{t('scene_01_title')}</h3>
                  <p className="scene-detail">{t('scene_01_body')}</p>
                </div>
              </article>
              <article className="scene" id="scene-work" data-scene-title={t('scene_02_title')} aria-hidden="true">
                <picture>
                  <source srcSet={home2026_ScenesWorkDeskMobile} media="(orientation: portrait)" />
                  <img loading="lazy" decoding="async" className="scene-media" src={home2026_ScenesWorkDesk} alt="" draggable={false} aria-hidden="true" />
                </picture>
                <div className="scene-content">
                  <small>{t('scene_02_index')}</small>
                  <h3>{t('scene_02_title')}</h3>
                  <p className="scene-detail">{t('scene_02_body')}</p>
                </div>
              </article>
              <article className="scene" id="scene-play" data-scene-title={t('scene_03_title')} aria-hidden="true">
                <picture>
                  <source srcSet={home2026_ScenesPlayRacingMobile} media="(orientation: portrait)" />
                  <img loading="lazy" decoding="async" className="scene-media" src={home2026_ScenesPlayRacing} alt="" draggable={false} aria-hidden="true" />
                </picture>
                <div className="scene-content">
                  <small>{t('scene_03_index')}</small>
                  <h3>{t('scene_03_title')}</h3>
                  <p className="scene-detail">{t('scene_03_body')}</p>
                </div>
              </article>
              <article className="scene" id="scene-spatial" data-scene-title={t('scene_04_title')} aria-hidden="true">
                <picture>
                  <source srcSet={home2026_ScenesSpatialMobile} media="(orientation: portrait)" />
                  <img loading="lazy" decoding="async" className="scene-media" src={home2026_ScenesSpatial} alt="" draggable={false} aria-hidden="true" />
                </picture>
                <div className="scene-content">
                  <small>{t('scene_04_index')}</small>
                  <h3>{t('scene_04_title')}</h3>
                  <p className="scene-detail">{t('scene_04_body')}</p>
                </div>
              </article>
              {/* Decorative tiles for the opening field only: not scenes, so no dot and
                  no fullscreen. Placed and animated by the scenes controller. */}
              {fieldTiles.map(([src, ratio], index) => (
                <div className="scene-extra" data-scene-extra="" data-ratio={ratio.toFixed(3)} key={`${src}-${index}`} aria-hidden="true">
                  <img loading="lazy" decoding="async" src={src} alt="" draggable={false} />
                </div>
              ))}
            </div>
            <div className="scene-fullcopy">
              {/* 初始值只是首屏占位：控制器一接手就会按当前场景改写（见 setTitle）。 */}
              <h2 data-scene-full-title="">{t('scene_01_title')}</h2>
              <p data-scene-full-detail="" data-supporting-copy="inverse">
                {t('scene_01_body')}
              </p>
              {/* Arrows only, in one pill, like the X1 card navigator; centred under the copy. */}
              <StepNavigator className="scene-nav" role="tablist" aria-label="Use cases" swipe></StepNavigator>
            </div>
          </div>
        </div>
      </div>
      <ScenesMotion />
    </section>
  );
}
