'use client';
import { useRef } from 'react';
import { useTranslations } from 'next-intl';
import '../home.css';
import styles from './index.module.scss';
import { useWhyReveal } from '../hooks/useWhyReveal';

type Fact = {
  label: string;
  /** Sentence words ahead of the figure, kept in sentence order. */
  before?: string;
  /** The figure the fact turns on: its own line, at the display tier. */
  lead: string;
  /** The rest of the sentence, after the figure, at the step below it. */
  tail: string;
  note?: string;
};

/** Years at #1. */
const LEAD_YEARS = 9;

/** One Hairline figure per fact (public/hairline), in the facts' order. */
const FIGURES = ['unbox', 'podium', 'stacks'];

// The first fact answers "The original."; the other two, "Still the leader."
// The sentence reads in its own order, top to bottom: the words ahead of the
// figure, the figure alone on the display line, then the words after it.
// 每句的 `label` 只是 React key（英文标识，不上屏），文案本身走 i18n，
// 故数组在组件内按当前语言构造。
function buildFacts(t: (key: string, values?: { years: number }) => string): Fact[] {
  return [
    {
      label: 'First to consumers',
      lead: t('fact_01_lead'),
      tail: t('fact_01_tail'),
      note: t('fact_01_note')
    },
    {
      label: 'Global leader',
      before: t('fact_02_before'),
      lead: t('fact_02_lead'),
      tail: t('fact_02_tail', { years: LEAD_YEARS })
    },
    {
      label: 'Pairs sold',
      before: t('fact_03_before'),
      lead: t('fact_03_lead'),
      tail: t('fact_03_tail')
    }
  ];
}

export default function WhyXrealSection() {
  const t = useTranslations('Home2026.why');
  const facts = buildFacts(t);
  const sectionRef = useRef<HTMLElement>(null);
  useWhyReveal(sectionRef);
  return (
    <section className={`section why-section home-2026 ${styles.root}`} id="why" data-layout-name="company-interlude" ref={sectionRef}>
      <div className="why-stage">
        <div className="shell why-frame" data-why-frame="">
          {/* Static chapter marker: one line, no reveal — it never moves. */}
          <h2 className="why-title" data-page-title="">
            {t('title')}
          </h2>

          <div className="why-stagebox" data-why-stagebox="">
            <div className="why-hairline" data-why-hairline="">
              {FIGURES.map(name => (
                <div key={name} className="why-hl" data-why-hl={name} />
              ))}
            </div>
          </div>

          <div className="why-figures">
            {facts.map(fact => (
              <article key={fact.label} className="why-figure" data-why-figure="">
                <h3 className="why-figure-title">
                  {/* One leaf element per fact: the sweep paints on it and the
                      entrance reels it through the box, so the transforms must
                      not sit on a descendant. */}
                  <span className="why-figure-text" data-why-value="" data-title-reveal="" data-title-reveal-manual="">
                    {fact.before ? <span className="why-figure-before">{fact.before}</span> : null} <span className="why-figure-lead">{fact.lead}</span>{' '}
                    <span className="why-figure-tail">{fact.tail}</span>
                  </span>
                </h3>
                <p className="why-figure-note" data-why-caption="">
                  {fact.note ?? ''}
                </p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
