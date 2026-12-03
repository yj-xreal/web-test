'use client';

import { useTranslations } from 'next-intl';
import styles from './sections.module.scss';

type AboutCopy = { headline: string; intro: string; question: string; paragraphs: string[] };

export default function AurathonAbout() {
  const t = useTranslations('AurathonPage');
  const about = t.raw('about') as AboutCopy;

  return (
    <section className={`${styles.pageSection} ${styles.padT} ${styles.padB}`} id="about">
      <div className={styles.container}>
        <h2 className={styles.heading}>{about.headline}</h2>
        <div className={styles.aboutBody}>
          <p className={styles.aboutIntro}>{about.intro}</p>
          <p className={styles.aboutStrong}>{about.question}</p>
          <div className={styles.aboutParagraphs}>
            {about.paragraphs.map((text, index) => (
              <p key={index} className={styles.aboutParagraph}>
                {text}
              </p>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
