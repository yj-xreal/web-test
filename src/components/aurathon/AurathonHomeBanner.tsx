import { Link } from '@/i18n/navigation';
import styles from './sections.module.scss';

/** /jp 首页 AURATHON 推广 Banner。 */
export default function AurathonHomeBanner() {
  return (
    <aside className={styles.homeBanner} aria-label="XREAL AURATHON">
      <div className={styles.homeBannerInner}>
        <div>
          <p className={styles.homeBannerTitle}>XREAL AURATHON</p>
          <p className={styles.homeBannerSlogan}>GIVE REALITY A NEW AURA</p>
        </div>
        <Link className={styles.pill} href="/aurathon">
          詳細はこちら
        </Link>
      </div>
    </aside>
  );
}
