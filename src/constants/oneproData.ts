import { gina_enhanced, X1_Silicon_1, audio } from '@/constants/videos/onepro';
import { madetofit, madetofit_mobile } from '@/constants/images/onepro';

const xPrism_content = {
  localKeyPage: 'OneProPage',
  titleKey: 'onepro_xprism_title',
  descKey: 'onepro_xprism_subtitle',
  tipKey: 'onepro_xprism_slogan',
  video: gina_enhanced
};

const x1Chip_content = {
  localKeyPage: 'OneProPage',
  titleKey: 'onepro_x1chip_intro_title',
  descKey: 'onepro_x1chip_intro_subtitle',
  tipKey: 'onepro_x1chip_intro_desc',
  video: X1_Silicon_1
};

const audio_content = {
  localKeyPage: 'OneProPage',
  titleKey: 'onepro_audio_intro_title1',
  descKey: 'onepro_audio_intro_subtitle1',
  tipKey: 'onepro_audio_intro_desc1',
  video: audio
};

const fit_content = {
  localKeyPage: 'OneProPage',
  titleKey: 'onepro_comfort_design_title',
  descKey: 'onepro_comfort_design_subtitle',
  tipKey: 'onepro_comfort_design_desc',
  pcBgSrc: madetofit,
  mobileBgSrc: madetofit_mobile
};

export { xPrism_content, x1Chip_content, audio_content, fit_content };
