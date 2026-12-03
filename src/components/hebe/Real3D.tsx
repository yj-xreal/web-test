'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import VideoFeatureSection from './VideoFeatureSection';
import { Hebe_Real3D_video_Desktop, Hebe_Real3D_video_Mobile } from '@/constants/videos/hebe';

export default function Real3D() {
  const t = useTranslations('HebePage');

  return (
    <VideoFeatureSection
      id="hebe-real3d"
      videoSrc={Hebe_Real3D_video_Desktop}
      videoMobileSrc={Hebe_Real3D_video_Mobile}
      eyebrow={t('hebe_real3d_eyebrow')}
      title={t('hebe_real3d_title')}
      desc={t('hebe_real3d_desc')}
      mobileContentAlign="bottom"
      mobileTitleMaxWidth={324}
      mobileDescMaxWidth={303}
    />
  );
}
