'use client';

import { useEffect } from 'react';
import { useHeader } from '@/components/index';
import { AURATHON_IMG } from '@/constants/images/aurathon';
import AurathonHero from './AurathonHero';
import AurathonAbout from './AurathonAbout';
import AurathonGuide from './AurathonGuide';
import AurathonCtaCard from './AurathonCtaCard';
import AurathonEntryPerks from './AurathonEntryPerks';
import AurathonAwards from './AurathonAwards';
import AurathonSchedule from './AurathonSchedule';
import AurathonJudges from './AurathonJudges';
import AurathonRules from './AurathonRules';
import styles from './sections.module.scss';

export default function AurathonPage() {
  const { setTheme } = useHeader();

  useEffect(() => {
    setTheme('transparent');
    return () => setTheme('light');
  }, [setTheme]);

  return (
    <main lang="ja" className="relative w-full overflow-hidden bg-black">
      <AurathonHero />
      <AurathonAbout />
      <AurathonGuide />
      <AurathonCtaCard
        id="your-turn"
        copyKey="yourTurn"
        desktopSrc={AURATHON_IMG.yourTurnDesktop}
        mobileSrc={AURATHON_IMG.yourTurnMobile}
        className={styles.padB}
      />
      <AurathonEntryPerks />
      <AurathonAwards />
      <AurathonSchedule />
      <AurathonJudges />
      <AurathonCtaCard id="last-call" copyKey="lastCall" desktopSrc={AURATHON_IMG.lastCallDesktop} mobileSrc={AURATHON_IMG.lastCallMobile} />
      <AurathonRules />
    </main>
  );
}
