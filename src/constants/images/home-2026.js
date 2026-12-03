// 《home-2026》新首页媒体资源
// CDN 目录：www-xreal-com/images/home-2026/（dev MinIO 与 prod COS 同名上传；上传包与清单见 ~/code/homepage-cdn-upload）
// 文件名与上游 wireframe public/assets/home/ 逐字一致（「区块-描述-端型|变体」），随各段移植在此追加常量。
// hero slide 与 lineup 面板自己的媒体走 CMS 媒体库，不进这里。
const home2026Asset = fileName => `${process.env.NEXT_PUBLIC_RESOURCE_URL}images/home-2026/${fileName}`;

const home2026_HeroAssemblyPc = home2026Asset('hero-assembly-pc.mp4');
const home2026_Hero1sPoster = home2026Asset('hero-1s-poster.webp');

// OpticsStory：卡内媒体（aura 发布片）、对面的全景底片（滚动擦洗）、
// 以及仅在（当前关闭的）Industry 交接分支里才会加载的 x1 芯片片。
const home2026_OpticsAuraLaunchPoster = home2026Asset('optics-aura-launch-poster.jpg');
const home2026_OpticsAuraLaunch = home2026Asset('optics-aura-launch.mp4?v=2');
const home2026_OpticsPanoramaBg = home2026Asset('optics-panorama-bg.mp4?v=2');
const home2026_OpticsX1Silicon = home2026Asset('optics-x1-silicon.mp4');

// IndustryFirst：3ms 静帧（由 scss 的自定义属性消费）、X1 芯片面部蚀刻图、
// Native 3DoF 的两支片（桌面擦洗片 / 手机往返片）、曲面屏片源、REAL 3D
// （HEVC 主源 + H.264 兜底 + 静帧）。上游 6c2a0cc 把手机的往返片换成新编码的
// industry-native-3dof-desktop-pingpong.mp4，并让曲面屏改用专用的
// industry-3dof-screen.mp4 —— 它此前复用 hero-1s-pc.mp4，那份随之不再引用。
const home2026_Industry3msLatency = home2026Asset('industry-3ms-latency.webp');
const home2026_IndustryX1ChipFace = home2026Asset('industry-x1-chip-face.png');
const home2026_IndustryNative3dofDesktopPingpong = home2026Asset('industry-native-3dof-desktop-pingpong.mp4');
const home2026_IndustryNative3dof = home2026Asset('industry-native-3dof.mp4');
const home2026_Industry3dofScreen = home2026Asset('industry-3dof-screen.mp4');
const home2026_IndustryReal3dBg = home2026Asset('industry-real-3d-bg.webp');
const home2026_IndustryReal3d = home2026Asset('industry-real-3d.mp4');
const home2026_IndustryReal3dH264 = home2026Asset('industry-real-3d-h264.mp4');

// Scenes：四张卡展开后真正显示的底图（竖屏另有 portrait 裁切），以及开场
// 景深场的 14 张装饰图（由 scenesController 摆位、按纵深淡入；上游 3b412f4
// 用这组图替掉了原来的 4 张拼贴缩略图与四张卡各自的背景底片）。
const home2026_ScenesThumbDesk = home2026Asset('scenes-thumb-desk.webp');
const home2026_ScenesThumbRacing = home2026Asset('scenes-thumb-racing.webp');
const home2026_ScenesThumbSofa = home2026Asset('scenes-thumb-sofa.webp');
const home2026_ScenesThumbSpatial = home2026Asset('scenes-thumb-spatial.webp');
const home2026_ScenesTileHome = home2026Asset('scenes-tile-home.webp');
const home2026_ScenesTileRacing2 = home2026Asset('scenes-tile-racing-2.webp');
const home2026_ScenesTileSofaGesture = home2026Asset('scenes-tile-sofa-gesture.webp');
const home2026_ScenesTileStreet = home2026Asset('scenes-tile-street.webp');
const home2026_ScenesTileTopGames = home2026Asset('scenes-tile-top-games.webp');
const home2026_ScenesTileYoga = home2026Asset('scenes-tile-yoga.webp');
const home2026_ScenesEntertainmentSofa = home2026Asset('scenes-entertainment-sofa.webp');
const home2026_ScenesEntertainmentSofaMobile = home2026Asset('scenes-entertainment-sofa-mobile.webp');
const home2026_ScenesWorkDesk = home2026Asset('scenes-work-desk.webp');
const home2026_ScenesWorkDeskMobile = home2026Asset('scenes-work-desk-mobile.webp');
const home2026_ScenesPlayRacing = home2026Asset('scenes-play-racing.webp');
const home2026_ScenesPlayRacingMobile = home2026Asset('scenes-play-racing-mobile.webp');
const home2026_ScenesSpatial = home2026Asset('scenes-spatial.webp');
const home2026_ScenesSpatialMobile = home2026Asset('scenes-spatial-mobile.webp');
const home2026_ScenesExtraGame = home2026Asset('scenes-extra-game.webp');
const home2026_ScenesExtraGallery = home2026Asset('scenes-extra-gallery.webp');
const home2026_ScenesExtraMatch = home2026Asset('scenes-extra-match.webp');
const home2026_ScenesExtraR1 = home2026Asset('scenes-extra-r1.webp');

// XbxInterlude：轻量片（整段背景，进视口循环）、产品卡的产品图与白色字标
// （字标靠 scss 的 brightness(0) 转墨色；产品图上游即复用头部菜单的那张）。
const home2026_XbxUltralight = home2026Asset('xbx-ultralight.mp4?v=2');
const home2026_XbxA01PlusProduct = home2026Asset('header-menu-xbx-a01-plus.png');
const home2026_XbxA01PlusLogo = home2026Asset('lineup-logo-xbx-a01-plus.svg');

// AuraIntro：门户画布上层的产品图与 AURA 字标（这里不转色，白色版直接用），
// 以及画布下方那支被 canvas 遮住、仅作逐帧取源的发布片与它的静帧兜底
// （与 OpticsStory 卡内媒体是同一份资源）。
const home2026_AuraIntroProduct = home2026Asset('aura-intro-product.webp');
const home2026_AuraLogo = home2026Asset('lineup-logo-xreal-aura.svg');

// AuraPlatform：手势演示片与它的静帧兜底（上游这个 poster 同时兼任
// fallbackPoster 与 poster），以及三张叠加卡各自的 base / 正常 / 屏幕三层；
// 上游正常层与屏幕层是同一份文件。
const home2026_AuraPlatformGesturePoster = home2026Asset('aura-platform-gesture-poster.webp');
const home2026_AuraPlatformGesture = home2026Asset('aura-platform-gesture.mp4');
const home2026_AuraPlatformGooglePlayBase = home2026Asset('aura-platform-googleplay-base.webp');
const home2026_AuraPlatformGooglePlay = home2026Asset('aura-platform-googleplay.webp');
const home2026_AuraPlatformGeminiBase = home2026Asset('aura-platform-gemini-base.webp');
const home2026_AuraPlatformGemini = home2026Asset('aura-platform-gemini.webp');
const home2026_AuraPlatformAndroidXrBase = home2026Asset('aura-platform-androidxr-base.webp');
const home2026_AuraPlatformAndroidXr = home2026Asset('aura-platform-androidxr.png');

// Press：8 家媒体的字标（键与上游 review.id 逐字一致，scss 的
// .press-logo-<id> 按同名类微调尺寸）与 5 个奖项字标。
const home2026_PressMediaLogos = {
  'toms-guide': home2026Asset('press-media-toms-guide.svg'),
  techradar: home2026Asset('press-media-techradar.svg'),
  engadget: home2026Asset('press-media-engadget.svg'),
  'digital-trends': home2026Asset('press-media-digital-trends.svg'),
  forbes: home2026Asset('press-media-forbes.svg'),
  wired: home2026Asset('press-media-wired.svg'),
  'android-central': home2026Asset('press-media-android-central.svg'),
  'laptop-mag': home2026Asset('press-media-laptop-mag.svg')
};
const home2026_PressAwardLogos = {
  ces: home2026Asset('press-award-ces.svg'),
  awe: home2026Asset('press-award-awe.svg'),
  'fast-company': home2026Asset('press-award-fast-company.svg'),
  time: home2026Asset('press-award-time.svg'),
  'red-dot': home2026Asset('press-award-red-dot.svg')
};

// Knowledge：三张问答卡的静态图，以及 AR/VR 卡的桌面片、手机白底片与手机静帧兜底。
const home2026_KnowledgePrescriptionLens = home2026Asset('knowledge-prescription-lens.png');
const home2026_KnowledgeArVr = home2026Asset('knowledge-ar-vr.png');
const home2026_KnowledgeEyeComfort = home2026Asset('knowledge-eye-comfort.png');
const home2026_KnowledgeArVrMask = home2026Asset('knowledge-ar-vr-mask.mp4?v=2');
const home2026_KnowledgeArVrMobile = home2026Asset('knowledge-ar-vr-mobile.mp4');
const home2026_KnowledgeArVrMobilePoster = home2026Asset('knowledge-ar-vr-mobile-poster.webp');

export {
  home2026_HeroAssemblyPc,
  home2026_Hero1sPoster,
  home2026_Industry3msLatency,
  home2026_IndustryX1ChipFace,
  home2026_IndustryNative3dofDesktopPingpong,
  home2026_IndustryNative3dof,
  home2026_Industry3dofScreen,
  home2026_IndustryReal3dBg,
  home2026_IndustryReal3d,
  home2026_IndustryReal3dH264,
  home2026_OpticsAuraLaunchPoster,
  home2026_OpticsAuraLaunch,
  home2026_OpticsPanoramaBg,
  home2026_OpticsX1Silicon,
  home2026_ScenesEntertainmentSofa,
  home2026_ScenesEntertainmentSofaMobile,
  home2026_ScenesWorkDesk,
  home2026_ScenesWorkDeskMobile,
  home2026_ScenesPlayRacing,
  home2026_ScenesPlayRacingMobile,
  home2026_ScenesSpatial,
  home2026_ScenesSpatialMobile,
  home2026_ScenesExtraGame,
  home2026_ScenesExtraGallery,
  home2026_ScenesExtraMatch,
  home2026_ScenesExtraR1,
  home2026_ScenesThumbDesk,
  home2026_ScenesThumbRacing,
  home2026_ScenesThumbSofa,
  home2026_ScenesThumbSpatial,
  home2026_ScenesTileHome,
  home2026_ScenesTileRacing2,
  home2026_ScenesTileSofaGesture,
  home2026_ScenesTileStreet,
  home2026_ScenesTileTopGames,
  home2026_ScenesTileYoga,
  home2026_XbxUltralight,
  home2026_XbxA01PlusProduct,
  home2026_XbxA01PlusLogo,
  home2026_AuraIntroProduct,
  home2026_AuraLogo,
  home2026_AuraPlatformGesturePoster,
  home2026_AuraPlatformGesture,
  home2026_AuraPlatformGooglePlayBase,
  home2026_AuraPlatformGooglePlay,
  home2026_AuraPlatformGeminiBase,
  home2026_AuraPlatformGemini,
  home2026_AuraPlatformAndroidXrBase,
  home2026_AuraPlatformAndroidXr,
  home2026_PressMediaLogos,
  home2026_PressAwardLogos,
  home2026_KnowledgePrescriptionLens,
  home2026_KnowledgeArVr,
  home2026_KnowledgeEyeComfort,
  home2026_KnowledgeArVrMask,
  home2026_KnowledgeArVrMobile,
  home2026_KnowledgeArVrMobilePoster
};
