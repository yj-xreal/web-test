/**
 * ROG XREAL R1 Page Media Assets
 * Centralized management for all images and videos
 */

const BASE_URL = `${process.env.NEXT_PUBLIC_RESOURCE_URL}images/rog-xreal-r1`;

// ============================================================================
// IMAGES
// ============================================================================

// Hero Section
export const HERO = {
  kv: `${BASE_URL}/img/kv.jpg`
};

// KSP Section
export const KSP = {
  bg1: `${BASE_URL}/img/ksp/bg-1.jpg`,
  bg2: `${BASE_URL}/img/ksp/bg-2.jpg`,
  main: `${BASE_URL}/img/ksp/main.jpg`,
  mainMobile: `${BASE_URL}/img/ksp/main-m.jpg`,
  typeC: `${BASE_URL}/img/ksp/type-c.svg`,
  rogAlly: `${BASE_URL}/img/ksp/rog-ally.png`,
  hdr: `${BASE_URL}/img/ksp/hdr.svg`,
  bose: `${BASE_URL}/img/ksp/bose.svg`
};

// Ecosystem Section
export const ECOSYSTEM = {
  image1: `${BASE_URL}/img/ecosystem/1.jpg`,
  image2: `${BASE_URL}/img/ecosystem/2.jpg`
};

// Ally Section
export const ALLY = {
  bgDefault: `${BASE_URL}/img/ally/bg-default.jpg`,
  screenDefault: `${BASE_URL}/img/ally/screen-default.jpg`,
  rogAlly: `${BASE_URL}/img/ally/rog-ally.png`,
  decoBottom: `${BASE_URL}/img/ally/deco-bottom.svg`
};

// Console Section
export const CONSOLE = {
  gameplus: `${BASE_URL}/img/gameplus/gameplus.jpg`,
  gameplusIcons: {
    stopwatch: `${BASE_URL}/img/gameplus/stopwatch.png`,
    crosshair: `${BASE_URL}/img/gameplus/crosshair.png`,
    timer: `${BASE_URL}/img/gameplus/timer.png`,
    fps: `${BASE_URL}/img/gameplus/fps.png`
  },
  gamevisual: {
    racingOn: `${BASE_URL}/img/gamevisual/racing-on.jpg`,
    racingOff: `${BASE_URL}/img/gamevisual/racing-off.jpg`,
    mobaOn: `${BASE_URL}/img/gamevisual/moba-on.jpg`,
    mobaOff: `${BASE_URL}/img/gamevisual/moba-off.jpg`,
    cinemaOn: `${BASE_URL}/img/gamevisual/cinema-on.jpg`,
    cinemaOff: `${BASE_URL}/img/gamevisual/cinema-off.jpg`,
    rpgOn: `${BASE_URL}/img/gamevisual/rpg-on.jpg`,
    rpgOff: `${BASE_URL}/img/gamevisual/rpg-off.jpg`,
    fpsOn: `${BASE_URL}/img/gamevisual/fps-on.jpg`,
    fpsOff: `${BASE_URL}/img/gamevisual/fps-off.jpg`,
    srgbOn: `${BASE_URL}/img/gamevisual/srgb-on.jpg`,
    srgbOff: `${BASE_URL}/img/gamevisual/srgb-off.jpg`,
    sceneryOn: `${BASE_URL}/img/gamevisual/scenery-on.jpg`,
    sceneryOff: `${BASE_URL}/img/gamevisual/scenery-off.jpg`,
    nightVisionOn: `${BASE_URL}/img/gamevisual/night-vision-on.png`,
    nightVisionOff: `${BASE_URL}/img/gamevisual/night-vision-off.png`
  },
  displaywidgetCenter: `${BASE_URL}/img/displaywidget-center.jpg`,
  displaywidget: `${BASE_URL}/img/displaywidget.jpg`
};

// Comfort & Customization Section
export const COMFORT = {
  nosePads: `${BASE_URL}/img/comfort/nose-pads.png`,
  angle1: `${BASE_URL}/img/comfort/angle-1.png`,
  angle2: `${BASE_URL}/img/comfort/angle-2.png`,
  ipd: `${BASE_URL}/img/comfort/ipd.png`,
  prescriptionReady: `${BASE_URL}/img/comfort/prescription-ready.png`,
  bgGradient: `${BASE_URL}/img/comfort/bg-gradient.jpg`
};

// Static Sections (UltraSmooth, Visuals, Vivid, Accessories)
export const STATIC = {
  ultrasmooth: `${BASE_URL}/img/ultrasmooth.jpg`,
  visual: `${BASE_URL}/img/immersive/visual.jpg`,
  soundByBose: `${BASE_URL}/img/immersive/sound-by-bose.jpg`,
  family: `${BASE_URL}/img/family.jpg`
};

// Video Control Icons
export const ICONS = {
  play: `${BASE_URL}/img/play.svg`,
  pause: `${BASE_URL}/img/pause.svg`,
  playBlack: `${BASE_URL}/img/play-black.svg`,
  pauseBlack: `${BASE_URL}/img/pause-black.svg`
};

// ============================================================================
// VIDEOS
// ============================================================================

// Main Product Video
export const PRODUCT_VIDEO = {
  src: `${BASE_URL}/video/product.mp4`,
  poster: `${BASE_URL}/video/product.jpg`
};

// Console Section Videos
export const CONSOLE_VIDEO = {
  banner: {
    src: `${BASE_URL}/video/console.mp4`,
    poster: `${BASE_URL}/video/console.jpg`
  },
  signal: {
    src: `${BASE_URL}/video/signal.mp4`,
    poster: `${BASE_URL}/video/signal.jpg`
  },
  hdr: {
    src: `${BASE_URL}/video/hdr.mp4`,
    poster: `${BASE_URL}/video/hdr.jpg`
  }
};

// Ally Section Videos
export const ALLY_VIDEO = {
  bg: {
    park: {
      src: `${BASE_URL}/video/ally/park.mp4`,
      poster: `${BASE_URL}/video/ally/park.jpg`
    },
    resort: {
      src: `${BASE_URL}/video/ally/resort.mp4`,
      poster: `${BASE_URL}/video/ally/resort.jpg`
    },
    seat: {
      src: `${BASE_URL}/video/ally/seat.mp4`,
      poster: `${BASE_URL}/video/ally/seat.jpg`
    }
  },
  screen: {
    flight: {
      src: `${BASE_URL}/video/ally/flight.mp4`,
      poster: `${BASE_URL}/video/ally/flight.jpg`
    },
    game: {
      src: `${BASE_URL}/video/ally/game.mp4`,
      poster: `${BASE_URL}/video/ally/game.jpg`
    },
    race: {
      src: `${BASE_URL}/video/ally/race.mp4`,
      poster: `${BASE_URL}/video/ally/race.jpg`
    }
  },
  expansion: {
    src: `${BASE_URL}/video/expansion.mp4`,
    poster: `${BASE_URL}/video/expansion.jpg`
  },
  brightness: {
    src: `${BASE_URL}/video/brightness.mp4`,
    poster: `${BASE_URL}/video/brightness.jpg`
  }
};

// Video Sections (Control, Tech, 3D)
export const FEATURE_VIDEO = {
  control: {
    src: `${BASE_URL}/video/control.mp4`,
    srcJP: `${BASE_URL}/video/control-jp.mp4`,
    poster: `${BASE_URL}/video/control.jpg`
  },
  tech: {
    src: `${BASE_URL}/video/tech.mp4`,
    srcJP: `${BASE_URL}/video/tech-jp.mp4`,
    poster: `${BASE_URL}/video/tech.jpg`
  },
  threeD: {
    src: `${BASE_URL}/video/3d.mp4`,
    poster: `${BASE_URL}/video/3d.jpg`
  }
};

// ============================================================================
// YOUTUBE EMBEDS
// ============================================================================

export const YOUTUBE = {
  productVideo: 'https://www.youtube.com/embed/9K2thxP_XEI'
};

// ============================================================================
// ALL ASSETS OBJECT (for convenience)
// ============================================================================

export const ASSETS = {
  HERO,
  KSP,
  ECOSYSTEM,
  ALLY,
  CONSOLE,
  COMFORT,
  STATIC,
  ICONS,
  PRODUCT_VIDEO,
  CONSOLE_VIDEO,
  ALLY_VIDEO,
  FEATURE_VIDEO,
  YOUTUBE
};
