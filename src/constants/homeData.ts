import {
  home_Air2Ultra_Desktop,
  home_Air2Ultra_Mobile,
  home_BeamPro_Desktop,
  home_BeamPro_Mobile,
  home_Air2Pro_Desktop,
  home_Air2Pro_Mobile,
  home_Hub_Desktop,
  home_Hub_Mobile,
  home_Eye_Group_Desktop,
  home_Eye_Group_Mobile,
  home_Neo_Group_Desktop,
  home_Neo_Group_Mobile,
  home_OnePro_Desktop,
  home_OnePro_Mobile,
  home_OnePro_Group_Desktop,
  home_Aura_Desktop,
  home_Aura_Mobile,
  Neo_Desktop,
  Neo_Mobile,
  home_Eye_Desktop,
  home_Eye_Mobile,
  home_herosection_BP_Mobile,
  home_herosection_BP_Desktop,
  jp_0908_Desktop,
  jp_0908_Mobile,
  home_1S_Desktop,
  home_1S_Mobile,
  home_Neo_Desktop,
  home_Neo_Mobile,
  home_Bundle_Desktop,
  home_Bundle_Mobile,
  home_Digital_human_Mobile_Cover,
  home_Digital_human_Desktop_Cover
} from '@/constants/images/home';

import { Native3DoF_video, Native3DoF_video_mobile, Digital_human_Desktop, Digital_human_Mobile } from '@/constants/videos/home';

const oneSData = {
  backgroundSrc: home_1S_Desktop,
  backgroundMobileSrc: home_1S_Mobile,
  title: 'XREAL 1S',
  subtitle: '1s_slogan',
  desc: '',
  buttons: [
    { text: 'learn_more', link: '/1s' },
    { text: 'buy_now', link: 'xreal1s', goShop: true, type: 'outline' }
  ]
} as const;

const beamproData = {
  backgroundSrc: home_BeamPro_Desktop,
  backgroundMobileSrc: home_BeamPro_Mobile,
  title: 'XREAL Beam Pro',
  subtitle: 'homenew_beam_pro_slogan',
  desc: '',
  buttons: [
    { text: 'learn_more', link: '/beampro' },
    { text: 'buy_now', link: 'beampro', goShop: true, type: 'outline' }
  ]
} as const;
const air2ultraData = {
  backgroundSrc: home_Air2Ultra_Desktop,
  backgroundMobileSrc: home_Air2Ultra_Mobile,
  title: 'XREAL Air 2 Ultra',
  subtitle: 'homenew_air2_ultra_desc',
  desc: '',
  buttons: [
    { text: 'learn_more', link: '/air2ultra' },
    { text: 'buy_now', link: 'air2ultra', goShop: true, type: 'outline' }
  ]
} as const;
const air2proData = {
  backgroundSrc: home_Air2Pro_Desktop,
  backgroundMobileSrc: home_Air2Pro_Mobile,
  title: 'XREAL Air 2 Pro',
  subtitle: 'homenew_air2_pro_desc',
  desc: '',
  buttons: [
    { text: 'learn_more', link: '/air2' },
    { text: 'buy_now', link: 'air2pro', goShop: true, type: 'outline' }
  ]
} as const;

const hubData = {
  backgroundSrc: home_Hub_Desktop,
  backgroundMobileSrc: home_Hub_Mobile,
  title: 'XREAL Hub',
  subtitle: 'homenew_hub_desc',
  desc: '',
  buttons: [{ text: 'buy_now', link: 'hub', goShop: true, type: 'outline' }]
} as const;

const eyeData = {
  backgroundSrc: home_Eye_Group_Desktop,
  backgroundMobileSrc: home_Eye_Group_Mobile,
  title: 'XREAL Eye',
  subtitle: 'homenew_eye_tip2',
  desc: '',
  buttons: [
    { text: 'learn_more', link: '/eye' },
    { text: 'buy_now', link: 'xrealeye', goShop: true, type: 'outline' }
  ]
} as const;

const oneProData = {
  backgroundSrc: home_OnePro_Group_Desktop,
  backgroundMobileSrc: home_OnePro_Mobile,
  title: 'XREAL One Pro',
  subtitle: 'homenew_one_pro_tip2',
  desc: '',
  buttons: [
    { text: 'learn_more', link: '/one-pro' },
    { text: 'buy_now', link: 'onepro', goShop: true, type: 'outline' }
  ]
} as const;

const neoData = {
  backgroundSrc: home_Neo_Group_Desktop,
  backgroundMobileSrc: home_Neo_Group_Mobile,
  title: 'XREAL Neo',
  subtitle: 'homenew_neo_tip2',
  desc: '',
  buttons: [
    { text: 'learn_more', link: '/neo' },
    { text: 'buy_now', link: 'neo', goShop: true, type: 'outline' }
  ]
} as const;

const oneSVideoData = {
  videoSrc: Native3DoF_video,
  videoMobileSrc: Native3DoF_video_mobile,
  button: { text: 'learn_more', link: '/1s' }
} as const;

const auraVideoData = {
  videoPoster: home_Digital_human_Desktop_Cover,
  videoSrc: Digital_human_Desktop,
  videoMobilePoster: home_Digital_human_Mobile_Cover,
  videoMobileSrc: Digital_human_Mobile,
  button: { text: 'learn_more', link: '/aura' }
} as const;

const oneProVideoData = {
  videoPoster: home_Digital_human_Desktop_Cover,
  videoSrc: Digital_human_Desktop,
  videoMobilePoster: home_Digital_human_Mobile_Cover,
  videoMobileSrc: Digital_human_Mobile,
  button: { text: 'learn_more', link: '/one-pro' }
} as const;

const oneProBannerData = {
  backgroundSrc: home_OnePro_Desktop,
  backgroundMobileSrc: home_OnePro_Mobile,
  title: 'XREAL One Pro',
  subtitle: 'homenew_one_pro_tip2',
  desc: 'homenew_one_pro_tip1_20250825',
  buttons: [
    {
      text: '',
      link: 'onepro',
      goShop: true,
      shopType: 'amazon',
      type: 'outline'
    },
    { text: 'buy_now', link: 'onepro', goShop: true, type: 'outline' }
  ]
} as const;

const auraBannerData = {
  backgroundSrc: home_Aura_Desktop,
  backgroundMobileSrc: home_Aura_Mobile,
  title: 'Project AURA',
  subtitle: 'aura_slogan',
  desc: 'homenew_aura_tip1',
  buttons: [{ text: 'learn_more', link: '/aura' }]
} as const;

const neoBannerData = {
  backgroundSrc: Neo_Desktop,
  backgroundMobileSrc: Neo_Mobile,
  title: 'XREAL Neo',
  subtitle: 'homenew_neo_tip2',
  desc: 'homenew_neo_tip1',
  buttons: [{ text: 'learn_more', link: '/neo' }]
} as const;

const eyeBannerData = {
  backgroundSrc: home_Eye_Desktop,
  backgroundMobileSrc: home_Eye_Mobile,
  title: 'XREAL Eye',
  subtitle: 'homenew_eye_tip2',
  desc: 'homenew_eye_tip1',
  buttons: [
    { text: 'learn_more', link: '/eye' },
    { text: 'buy_now', link: 'xrealeye', goShop: true, type: 'outline' }
  ]
} as const;

const beamproBannerData = {
  backgroundSrc: home_herosection_BP_Desktop,
  backgroundMobileSrc: home_herosection_BP_Mobile,
  title: 'XREAL Beam Pro',
  subtitle: 'homenew_beam_pro_slogan',
  desc: 'homenew_beam_pro_desc',
  buttons: [
    { text: 'learn_more', link: '/beampro' },
    { text: 'buy_now', link: 'beampro', goShop: true, type: 'outline' }
  ]
} as const;

const commonBannerData = [oneProBannerData, eyeBannerData, auraBannerData] as const;

// ---------- 中国站专属 START ----------
const oneSDataCN = {
  backgroundSrc: home_1S_Desktop,
  backgroundMobileSrc: home_1S_Mobile,
  title: 'XREAL 1S',
  subtitle: '1s_slogan',
  desc: '',
  buttons: [{ text: 'learn_more', link: '/1s' }]
} as const;

const beamproDataCN = {
  backgroundSrc: home_BeamPro_Desktop,
  backgroundMobileSrc: home_BeamPro_Mobile,
  title: 'XREAL Beam Pro',
  subtitle: 'homenew_beam_pro_slogan',
  desc: '',
  buttons: [{ text: 'learn_more', link: '/beampro' }]
} as const;

const air2ultraDataCN = {
  backgroundSrc: home_Air2Ultra_Desktop,
  backgroundMobileSrc: home_Air2Ultra_Mobile,
  title: 'XREAL Air 2 Ultra',
  subtitle: 'homenew_air2_ultra_desc',
  desc: '',
  buttons: [{ text: 'learn_more', link: '/air2ultra' }]
} as const;

const air2proDataCN = {
  backgroundSrc: home_Air2Pro_Desktop,
  backgroundMobileSrc: home_Air2Pro_Mobile,
  title: 'XREAL Air 2 Pro',
  subtitle: 'homenew_air2_pro_desc',
  desc: '',
  buttons: [{ text: 'learn_more', link: '/air2' }]
} as const;

const hubDataCN = {
  backgroundSrc: home_Hub_Desktop,
  backgroundMobileSrc: home_Hub_Mobile,
  title: 'XREAL Hub',
  subtitle: 'homenew_hub_desc',
  desc: '',
  buttons: []
} as const;

const eyeDataCN = {
  backgroundSrc: home_Eye_Group_Desktop,
  backgroundMobileSrc: home_Eye_Group_Mobile,
  title: 'XREAL Eye',
  subtitle: 'homenew_eye_tip2',
  desc: '',
  buttons: [{ text: 'learn_more', link: '/eye' }]
} as const;

const oneProDataCN = {
  backgroundSrc: home_OnePro_Group_Desktop,
  backgroundMobileSrc: home_OnePro_Mobile,
  title: 'XREAL One Pro',
  subtitle: 'homenew_one_pro_tip2',
  desc: '',
  buttons: [{ text: 'learn_more', link: '/one-pro' }]
} as const;

const oneProBannerDataCN = {
  backgroundSrc: home_OnePro_Desktop,
  backgroundMobileSrc: home_OnePro_Mobile,
  title: 'XREAL One Pro',
  subtitle: 'homenew_one_pro_tip2',
  desc: 'homenew_one_pro_tip1_20250825',
  buttons: [{ text: 'learn_more', link: '/one-pro' }]
} as const;

const eyeBannerDataCN = {
  backgroundSrc: home_Eye_Desktop,
  backgroundMobileSrc: home_Eye_Mobile,
  title: 'XREAL Eye',
  subtitle: 'homenew_eye_tip2',
  desc: 'homenew_eye_tip1',
  buttons: [{ text: 'learn_more', link: '/eye' }]
} as const;

const beamproBannerDataCN = {
  backgroundSrc: home_herosection_BP_Desktop,
  backgroundMobileSrc: home_herosection_BP_Mobile,
  title: 'XREAL Beam Pro',
  subtitle: 'homenew_beam_pro_slogan',
  desc: 'homenew_beam_pro_desc',
  buttons: [{ text: 'learn_more', link: '/beampro' }]
} as const;

const cnBannerData = [oneProBannerDataCN, eyeBannerDataCN, beamproBannerDataCN] as const;

// ---------- 中国站专属 END ----------

// ---------- 日本站专属 START ----------
const oneProBannerDataJP = {
  backgroundSrc: home_OnePro_Desktop,
  backgroundMobileSrc: home_OnePro_Mobile,
  title: 'XREAL One Pro',
  subtitle: 'homenew_one_pro_tip2',
  desc: 'homenew_one_pro_tip1_20250825',
  buttons: [
    { text: 'learn_more', link: '/one-pro' },
    { text: 'buy_now', link: 'onepro', goShop: true, type: 'outline' }
  ]
} as const;

const jpBanner1s = {
  backgroundSrc: home_1S_Desktop,
  backgroundMobileSrc: home_1S_Mobile,
  title: 'XREAL 1S',
  subtitle: 'homenew_1s_subtitle',
  buttons: [
    { text: 'learn_more', link: '/1s/' },
    { text: 'book_now', link: 'https://jp.shop.xreal.com/products/xreal-1s', type: 'outline' }
  ]
} as const;

const jpBannerNeo = {
  backgroundSrc: home_Neo_Desktop,
  backgroundMobileSrc: home_Neo_Mobile,
  title: 'XREAL Neo',
  subtitle: 'homenew_neo_subtitle',
  buttons: [
    { text: 'learn_more', link: '/neo' },
    { text: 'book_now', link: 'https://jp.shop.xreal.com/products/xreal-neo', type: 'outline' }
  ]
} as const;

const jpBannerBundle = {
  backgroundSrc: home_Bundle_Desktop,
  backgroundMobileSrc: home_Bundle_Mobile,
  title: 'いつでも、どこでも',
  subtitle: 'homenew_bundle_subtitle',
  buttons: [{ text: 'book_now', link: 'https://jp.shop.xreal.com/products/xreal-1s-xreal-neo-bundle', type: 'outline' }]
} as const;

const jpBannerData = [jpBannerBundle, jpBanner1s, jpBannerNeo, oneProBannerDataJP, auraBannerData] as const;

const jpPromo0908 = {
  backgroundSrc: jp_0908_Desktop,
  backgroundMobileSrc: jp_0908_Mobile,
  link: 'https://yozora39.com/events/xreal'
} as const;

// ---------- 日本站专属 END ----------

export {
  oneSData,
  beamproData,
  air2ultraData,
  air2proData,
  hubData,
  eyeData,
  oneProData,
  neoData,
  oneSVideoData,
  auraVideoData,
  oneProVideoData,
  oneProBannerData,
  auraBannerData,
  eyeBannerData,
  beamproBannerData,
  neoBannerData,
  commonBannerData,
  cnBannerData,
  jpBannerData,
  oneSDataCN,
  beamproDataCN,
  air2ultraDataCN,
  air2proDataCN,
  hubDataCN,
  eyeDataCN,
  oneProDataCN,
  jpPromo0908
};
