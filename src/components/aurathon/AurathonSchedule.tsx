'use client';

import { useState } from 'react';
import type { CSSProperties } from 'react';
import { useTranslations } from 'next-intl';
import type { ScheduleItem } from '@/constants/aurathon';
import { AURATHON_IMG } from '@/constants/images/aurathon';
import styles from './sections.module.scss';

type ScheduleCopy = { headline: string; note: string; items: ScheduleItem[] };

export default function AurathonSchedule() {
  const t = useTranslations('AurathonPage');
  const copy = t.raw('schedule') as ScheduleCopy;
  // 桌面端靠 CSS :hover（及键盘 :focus-visible）展开；触屏点击用 openIndex 切换
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const bgVars = {
    '--step-bg': `url(${AURATHON_IMG.stepDesktop})`,
    '--step-bg-open': `url(${AURATHON_IMG.stepUnfoldDesktop})`,
    '--step-bg-mobile': `url(${AURATHON_IMG.stepMobile})`,
    '--step-bg-open-mobile': `url(${AURATHON_IMG.stepUnfoldMobile})`
  } as CSSProperties;

  const toggleTouch = (index: number) => {
    if (window.matchMedia('(hover: hover)').matches) return;
    setOpenIndex(current => (current === index ? null : index));
  };

  return (
    <section className={styles.pageSection} id="schedule">
      <div className={styles.container}>
        <h2 className={styles.heading}>{copy.headline}</h2>
        <div className={styles.scheduleList}>
          {copy.items.map((item, index) => {
            const open = openIndex === index;
            return (
              <article
                key={item.no}
                className={`${styles.scheduleRow} ${open ? styles.scheduleRowOpen : ''}`}
                style={bgVars}
                role="button"
                tabIndex={0}
                aria-expanded={open}
                onClick={() => toggleTouch(index)}
                onKeyDown={event => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    setOpenIndex(current => (current === index ? null : index));
                  }
                }}
              >
                <div className={styles.scheduleMeta}>
                  <h3 className={styles.scheduleLabel}>{item.label}</h3>
                  <div className={styles.scheduleBodyWrap}>
                    <div className={styles.scheduleBodyInner}>
                      <p className={styles.scheduleBody}>{item.body}</p>
                    </div>
                  </div>
                  <p className={styles.scheduleDate}>
                    {item.date}
                    <span className={styles.scheduleSub}>{item.sub}</span>
                  </p>
                </div>
                <div className={styles.scheduleNo} aria-hidden="true">
                  {item.no}
                </div>
              </article>
            );
          })}
        </div>
        <p className={styles.footnote}>{copy.note}</p>
      </div>
    </section>
  );
}
