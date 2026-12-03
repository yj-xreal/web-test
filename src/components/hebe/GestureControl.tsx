'use client';

import { useTranslations } from 'next-intl';
import VideoFeatureSection from './VideoFeatureSection';
import { Hebe_Gesture_video_Desktop } from '@/constants/videos/hebe';
import { Hebe_Gesture_BG_Mobile } from '@/constants/images/hebe';

export default function GestureControl() {
  const t = useTranslations('HebePage');

  return (
    <VideoFeatureSection
      id="hebe-gesture"
      videoSrc={Hebe_Gesture_video_Desktop}
      mobileImageSrc={Hebe_Gesture_BG_Mobile}
      title={t('hebe_gesture_title')}
      desc={t('hebe_gesture_desc')}
      mobileContentAlign="bottom"
      mobileTitleMaxWidth={324}
      mobileDescMaxWidth={303}
      eyebrow={t('hebe_gesture_desc1')}
      eyebrowColor="#F2F3F1"
      showOverlay={false}
    />
  );
}
