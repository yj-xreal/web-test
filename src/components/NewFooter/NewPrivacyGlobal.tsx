import React from 'react';
import { useTranslations } from 'next-intl';
import { useRegion } from '@/hooks/useRegion';
import { Link } from '@/i18n/navigation';
import style from './index.module.scss';

const NewPrivacyGlobal = () => {
  const region = useRegion();
  const t = useTranslations('Footer');
  const link_arr_default = [
    {
      name: t('terms_of_service'),
      link: '/terms-of-service',
      outlink: false
    },
    {
      name: t('privacy_policy'),
      link: '/privacy-policy',
      outlink: false
    }
  ];

  const link_arr_cn = [
    {
      name: t('internet_content_provider'),
      link: 'https://beian.miit.gov.cn/',
      outlink: true
    },
    {
      name: t('privacy_policy'),
      link: '/privacy-policy',
      outlink: false
    },
    {
      name: t('terms_of_service'),
      link: '/terms-of-service',
      outlink: false
    }
  ];

  const link_arr_us = [
    {
      name: t('terms_of_service'),
      link: '/terms-of-service',
      outlink: false
    },
    {
      name: t('privacy_policy'),
      link: '/privacy-policy',
      outlink: false
    },
    {
      name: 'California Privacy',
      // link 跳转锚点部分会重复，改成打开外部链接，后面需要优化
      link: 'https://www.xreal.com/california-privacy#additional-privacy-information-for-california-residents',
      outlink: true
    },
    {
      name: 'Consumer Health Data Notice',
      link: '/health-data-notice',
      outlink: false
    }
  ];

  let link_arr = [];
  if (region === 'cn') {
    link_arr = link_arr_cn;
  } else if (region === 'us' || region === 'en') {
    link_arr = link_arr_us;
  } else {
    link_arr = link_arr_default;
  }

  return (
    <div className={style.privacyGlobal}>
      <div className={style.privacy}>
        <span className={style.privacyRights}>{t('copyright_content')}</span>
        <span className={style.privacyPolicy}>
          {link_arr.map(item =>
            item.outlink ? (
              <a href={item.link} target="_blank" className={style.policyItem} key={item.name} rel="noreferrer">
                {item.name}
              </a>
            ) : (
              <Link className={style.policyItem} href={item.link} key={`footerMessageLink-${item.name}`}>
                {item.name}
              </Link>
            )
          )}
        </span>
      </div>
    </div>
  );
};

export default NewPrivacyGlobal;
