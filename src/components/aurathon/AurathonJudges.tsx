'use client';

/* eslint-disable @next/next/no-img-element */
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { JUDGES_TOTAL_SLOTS, type Judge } from '@/constants/aurathon';
import { JudgeAvatars } from '@/constants/images/aurathon';
import styles from './sections.module.scss';

type JudgesCopy = { headline: string; note: string; items: Judge[] };

export default function AurathonJudges() {
  const t = useTranslations('AurathonPage');
  const copy = t.raw('judges') as JudgesCopy;
  // 桌面靠 CSS :hover 交叉淡化到简介；键盘 :focus-visible；触屏用 openIndex 切换
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const placeholderCount = Math.max(0, JUDGES_TOTAL_SLOTS - copy.items.length);

  const toggleTouch = (index: number) => {
    if (window.matchMedia('(hover: hover)').matches) return;
    setOpenIndex(current => (current === index ? null : index));
  };

  return (
    <section className={`${styles.pageSection} ${styles.padT} ${styles.padB}`} id="judges">
      <div className={styles.container}>
        <h2 className={styles.heading}>{copy.headline}</h2>
        <div className={styles.judgeGrid}>
          {copy.items.map((judge, index) => {
            const hasBio = Boolean(judge.bio);
            const open = openIndex === index;
            return (
              <article
                key={`${judge.name}-${index}`}
                className={`${styles.judgeCard} ${hasBio ? styles.judgeHasBio : ''} ${open ? styles.judgeCardOpen : ''}`}
                tabIndex={hasBio ? 0 : undefined}
                onClick={() => toggleTouch(index)}
                onKeyDown={
                  hasBio
                    ? event => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          setOpenIndex(current => (current === index ? null : index));
                        }
                      }
                    : undefined
                }
              >
                <div className={styles.judgeFace}>
                  <div className={styles.judgeAvatar}>{JudgeAvatars[index] ? <img src={JudgeAvatars[index]} alt={judge.name} loading="lazy" /> : null}</div>
                  <p className={styles.judgeName}>{judge.name}</p>
                  <p className={styles.judgeOrg}>{judge.org}</p>
                  <p className={styles.judgeRole}>{judge.role}</p>
                </div>
                {hasBio ? (
                  <div className={styles.judgeBio}>
                    <p>{judge.bio}</p>
                  </div>
                ) : null}
              </article>
            );
          })}
          {Array.from({ length: placeholderCount }).map((_, index) => (
            <article key={`placeholder-${index}`} className={`${styles.judgeCard} ${styles.judgePlaceholder}`}>
              <div className={styles.judgeFace}>
                <div className={styles.judgeAvatar} aria-hidden="true" />
                <p className={styles.judgeName}>COMING SOON</p>
                <p className={styles.judgeOrg}>—</p>
                <p className={styles.judgeRole}>—</p>
              </div>
            </article>
          ))}
        </div>
        <p className={styles.footnote}>{copy.note}</p>
      </div>
    </section>
  );
}
