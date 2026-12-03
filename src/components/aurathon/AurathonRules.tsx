'use client';

import { useTranslations } from 'next-intl';
import styles from './sections.module.scss';

type RulesCopy = { headline: string; note: string; paragraphs: string[] };

const URL_RE = /(https?:\/\/[^\s]+)/g;

/** 把段落里的 http(s) 链接渲染成可点击的 <a>，其余文本原样保留（\n 交给 pre-line 换行） */
function renderWithLinks(text: string) {
  return text.split(URL_RE).map((part, index) =>
    /^https?:\/\//.test(part) ? (
      <a key={index} href={part} target="_blank" rel="noopener noreferrer">
        {part}
      </a>
    ) : (
      part
    )
  );
}

export default function AurathonRules() {
  const t = useTranslations('AurathonPage');
  const copy = t.raw('rules') as RulesCopy;

  return (
    <section className={`${styles.pageSection} ${styles.padT} ${styles.padB}`} id="rules">
      <div className={styles.container}>
        <h2 className={`${styles.heading} ${styles.headingJp}`}>{copy.headline}</h2>
        <div className={styles.rulesPanel}>
          <div className={styles.rulesBody}>
            {copy.paragraphs.map((paragraph, index) => (
              <p key={index}>{renderWithLinks(paragraph)}</p>
            ))}
          </div>
        </div>
        <p className={styles.rulesNote}>{copy.note}</p>
      </div>
    </section>
  );
}
