'use client';

import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { useTranslations } from 'next-intl';
import type { GuideTab } from '@/constants/aurathon';
import styles from './sections.module.scss';

type GuideCopy = { headline: string; footnote: string; tabs: GuideTab[] };

export default function AurathonGuide() {
  const t = useTranslations('AurathonPage');
  const guide = t.raw('guide') as GuideCopy;
  const [activeId, setActiveId] = useState(guide.tabs[0].id);
  const activeIndex = Math.max(
    0,
    guide.tabs.findIndex(tab => tab.id === activeId)
  );
  const activeTab = guide.tabs[activeIndex];

  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [indicator, setIndicator] = useState({ x: 0, y: 0, width: 0, height: 0 });

  useLayoutEffect(() => {
    const measure = () => {
      const el = tabRefs.current[activeIndex];
      if (el) setIndicator({ x: el.offsetLeft, y: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [activeIndex]);

  return (
    <section className={`${styles.pageSection} ${styles.padB}`} id="guide">
      <div className={styles.container}>
        <h2 className={styles.heading}>{guide.headline}</h2>
        <div className={styles.guideLayout}>
          <div className={styles.guideTabs} role="tablist" aria-label={guide.headline}>
            <span
              className={styles.guideIndicator}
              aria-hidden="true"
              style={
                {
                  '--ind-x': `${indicator.x}px`,
                  '--ind-y': `${indicator.y}px`,
                  '--ind-w': `${indicator.width}px`,
                  '--ind-h': `${indicator.height}px`
                } as CSSProperties
              }
            />
            {guide.tabs.map((tab, index) => (
              <button
                key={tab.id}
                ref={el => {
                  tabRefs.current[index] = el;
                }}
                type="button"
                role="tab"
                aria-selected={tab.id === activeId}
                className={`${styles.guideTab} ${tab.id === activeId ? styles.guideTabActive : ''}`}
                onClick={() => setActiveId(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className={styles.guidePanel} role="tabpanel">
            <div key={activeId} className={styles.guidePanelContent}>
              {activeTab.blocks.map((block, index) => {
                if (block.type === 'heading') {
                  return (
                    <h3 key={index} className={styles.guideBlockHeading}>
                      {block.text}
                    </h3>
                  );
                }
                if (block.type === 'bullets') {
                  return (
                    <ul key={index} className={styles.guideBullets}>
                      {block.items.map((item, itemIndex) => (
                        <li key={itemIndex}>{item}</li>
                      ))}
                    </ul>
                  );
                }
                if (block.type === 'links') {
                  return (
                    <ul key={index} className={styles.guideBullets}>
                      {block.items.map((item, itemIndex) => (
                        <li key={itemIndex}>
                          <a href={item.url} target="_blank" rel="noopener noreferrer">
                            {item.label}
                          </a>
                        </li>
                      ))}
                    </ul>
                  );
                }
                return (
                  <p key={index} className={styles.guideParagraph}>
                    {block.text}
                  </p>
                );
              })}
            </div>
          </div>
        </div>
        <p className={styles.footnote}>{guide.footnote}</p>
      </div>
    </section>
  );
}
