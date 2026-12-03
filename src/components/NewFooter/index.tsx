'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import style from './index.module.scss';
import DiaGradient from './DiaGradient';
import ServiceLinks from './ServiceLinks';
import NewSocialMedia from './NewSocialMedia';
import NewPrivacyGlobal from './NewPrivacyGlobal';
import NewCnStores from './NewCnStores';
import { Email } from '@/components/common';
import { CountryCode, footerEmailList } from '@/constants/regions';
import { useRegion } from '@/hooks/useRegion';
import { useFooterConfig } from '@/hooks/useFooterConfig';
import type { FooterItemResolved } from '@/hooks/useFooterConfig';
import { Link } from '@/i18n/navigation';
import { wx_qr_code } from '@/constants/images/common';

export default function NewFooter() {
  const t = useTranslations('Footer');
  const region: CountryCode = useRegion();
  const footer_list_arr = useFooterConfig();
  const [emailValue, setEmailValue] = useState('');
  /* Email 组件状态（default/loading/success/error），驱动胶囊的 sending/success 视觉。 */
  const [signupStatus, setSignupStatus] = useState('default');
  /* shake 作用于整个霓虹胶囊 pill（.inputField），而非其内部透明输入容器。 */
  const inputFieldRef = useRef<HTMLDivElement>(null);
  // 移动端（<= 700px）：链接组折叠为手风琴，默认全部收起，一次只展开一组。
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [foldable, setFoldable] = useState(false);
  useEffect(() => {
    const query = window.matchMedia('(max-width: 700px)');
    const sync = () => setFoldable(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  const email_data = {
    ifDesktop: true,
    placeholder: t('signup_label_v2'),
    inputTipsMessage: {
      error: t('email_error_tip')
    },
    tipsCusSty: style.emailTips,
    inputCusSty: style.emailInput,
    formBoxCusSty: style.emailFormBox,
    submitBtn: {
      ifText: true,
      goSubmit: t('signup_button'),
      loadingSubmit: t('signup_button'),
      endSubmit: t('signup_button')
    },
    defaultBtnBgColor: '#f5f5f7',
    defaultBtnTextColor: '#04060c',
    /* wireframe .signupForm button:disabled：空输入的玻璃态（白 10% 底 / 白 40% 字） */
    disabledBtnBgColor: 'rgba(255, 255, 255, 0.1)',
    disabledBtnTextColor: 'rgba(255, 255, 255, 0.4)',
    boxButtonCusSty: style.emailSubmitBtn,
    kmailUrl: footerEmailList[region],
    disabledWhenEmpty: true,
    statusIcons: true,
    shakeOnInvalid: true,
    shakeTargetRef: inputFieldRef,
    successResetMs: 3500,
    onStatusChange: setSignupStatus,
    onRevicedEmailInputValue: setEmailValue
  };

  return (
    <div className={style.section}>
      <div className={style.root}>
        {region === 'cn' ? <NewCnStores /> : <h2 className={style.title}>{t('footer_title_v2')}</h2>}

        <div className={style.services}>
          <ServiceLinks embedded />
        </div>

        <div className={style.content}>
          <div className={style.brandRow}>
            {region !== 'cn' && (
              <div
                ref={inputFieldRef}
                className={[
                  style.inputField,
                  (emailValue.trim() || signupStatus === 'loading' || signupStatus === 'success') && style.inputFieldFilled,
                  signupStatus === 'loading' && style.inputFieldSending,
                  signupStatus === 'success' && style.inputFieldSuccess
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                <span className={style.halo} aria-hidden="true">
                  <span className={style.ring} />
                </span>
                <span className={style.glow} aria-hidden="true">
                  <span className={style.glowWide}>
                    <span className={style.ring} />
                  </span>
                  <span className={style.glowSoft}>
                    <span className={style.ring}>
                      <i className={style.specTop} />
                      <i className={style.specBottom} />
                    </span>
                  </span>
                  <span className={style.glowLine}>
                    <span className={style.ring}>
                      <i className={style.specTop} />
                      <i className={style.specBottom} />
                    </span>
                  </span>
                  {/* 成功时白光沿胶囊边缘扫一圈；key 保证每次成功重播（wireframe 对齐）。 */}
                  {signupStatus === 'success' ? <span className={`${style.ring} ${style.sweep}`} key={emailValue} /> : null}
                </span>
                {/* 成功文案替换邮箱显示在胶囊内（wireframe .successText） */}
                {signupStatus === 'success' ? <span className={style.successText}>{t('signup_success_tip')}</span> : null}
                <Email {...email_data} />
              </div>
            )}
            <div className={style.socials}>
              <NewSocialMedia />
            </div>
          </div>

          <div className={style.groups}>
            {footer_list_arr.map(group => {
              const open = openGroup === group.title;
              const panelId = `footer-group-${group.title}`;
              return (
                <div className={style.group} key={group.title} data-open={open || undefined}>
                  <h3>
                    {/* 移动端将每组折叠在标题后；桌面端保持纯标题 + 链接常显。 */}
                    {foldable ? (
                      <button
                        type="button"
                        className={style.groupToggle}
                        aria-expanded={open}
                        aria-controls={panelId}
                        onClick={() => setOpenGroup(open ? null : group.title)}
                      >
                        {t(group.title)}
                        <span className={style.groupChevron} aria-hidden="true" />
                      </button>
                    ) : (
                      t(group.title)
                    )}
                  </h3>
                  <div className={style.groupLinks} id={panelId}>
                    <div className={style.groupLinksInner}>
                      {group.list.map((item: FooterItemResolved) => {
                        const label = item.translate ? t(item.name) : item.name;
                        if (item.popup) {
                          return (
                            <span className={style.weixin} key={item.key}>
                              {label}
                              <span className={style.weixinWindow}>
                                <Image className={style.weixinImg} src={wx_qr_code} alt="微信公众号" width={100} height={110} unoptimized />
                              </span>
                            </span>
                          );
                        }
                        if (item.outlink) {
                          return (
                            <a href={item.link} target="_blank" rel="noreferrer" key={item.key}>
                              {label}
                            </a>
                          );
                        }
                        return (
                          <Link href={item.link} key={item.key}>
                            {label}
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className={style.bottom}>
          <NewPrivacyGlobal />
        </div>
      </div>
      <DiaGradient />
    </div>
  );
}
