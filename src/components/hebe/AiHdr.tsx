'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import VideoFeatureSection from './VideoFeatureSection';
import { Hebe_AiHdr_video_Desktop, Hebe_AiHdr_video_Mobile } from '@/constants/videos/hebe';

export default function AiHdr() {
  const t = useTranslations('HebePage');

  return (
    <VideoFeatureSection
      id="hebe-ai-hdr"
      videoSrc={Hebe_AiHdr_video_Desktop}
      videoMobileSrc={Hebe_AiHdr_video_Mobile}
      eyebrow={t('hebe_aihdr_eyebrow')}
      title={t('hebe_aihdr_title')}
      desc={t('hebe_aihdr_desc')}
      descTone="white"
      tone="light"
    />
  );
}
