import { ReactNode } from 'react';
import './globals.css';
import localFont from 'next/font/local';

// 只有首屏真正用到的正文字体（XREAL Diatype）保留 preload；
// 其余字体仅在被用到时才下载，避免冷启动时几十个字体 preload 抢占带宽、拖慢阻塞渲染的 CSS。
const geistSans = localFont({
  src: '../assets/fonts/Geist/Geist-VariableFont_wght.ttf',
  weight: '100 900',
  variable: '--font-geist-sans',
  preload: false,
  display: 'swap'
});

const geistMono = localFont({
  src: '../assets/fonts/Geist_Mono/GeistMono-VariableFont_wght.ttf',
  weight: '100 900',
  variable: '--font-geist-mono',
  preload: false,
  display: 'swap'
});

const geistXrealDiatype = localFont({
  src: '../assets/fonts/XREAL_Diatype/XREALDiatypeVariable.woff2',
  weight: '200 1000',
  variable: '--font-geist-xreal-diatype',
  display: 'swap'
});

const rogFonts = localFont({
  src: '../assets/fonts/ROGFonts/ROGFonts-Regular.woff2',
  weight: '400',
  variable: '--font-rog',
  preload: false,
  display: 'swap'
});

const robotoCondensed = localFont({
  src: [
    {
      path: '../assets/fonts/RobotoCondensed/RobotoCondensed-Light.woff2',
      weight: '300',
      style: 'normal'
    },
    {
      path: '../assets/fonts/RobotoCondensed/RobotoCondensed-Regular.woff2',
      weight: '400',
      style: 'normal'
    },
    {
      path: '../assets/fonts/RobotoCondensed/RobotoCondensed-Bold.woff2',
      weight: '700',
      style: 'normal'
    }
  ],
  variable: '--font-roboto-condensed',
  preload: false,
  display: 'swap'
});

// Google Fonts (Poppins / Barlow / Inter / Playfair Display) 已改为自托管：
// 构建环境无法稳定访问 fonts.googleapis.com（会拿到无扩展名的 `/l/font?kit=` URL 而让 next/font 崩溃），
// 这里改用本地 woff2，仅保留 latin 子集（已覆盖站点全部语言：en/de/fr/it）。
const poppins = localFont({
  src: [
    { path: '../assets/fonts/Poppins/Poppins-Regular.woff2', weight: '400', style: 'normal' },
    { path: '../assets/fonts/Poppins/Poppins-Medium.woff2', weight: '500', style: 'normal' },
    { path: '../assets/fonts/Poppins/Poppins-SemiBold.woff2', weight: '600', style: 'normal' },
    { path: '../assets/fonts/Poppins/Poppins-Bold.woff2', weight: '700', style: 'normal' }
  ],
  variable: '--font-poppins',
  preload: false,
  display: 'swap'
});

const barlow = localFont({
  src: [
    { path: '../assets/fonts/Barlow/Barlow-Regular.woff2', weight: '400', style: 'normal' },
    { path: '../assets/fonts/Barlow/Barlow-Medium.woff2', weight: '500', style: 'normal' },
    { path: '../assets/fonts/Barlow/Barlow-SemiBold.woff2', weight: '600', style: 'normal' },
    { path: '../assets/fonts/Barlow/Barlow-Bold.woff2', weight: '700', style: 'normal' }
  ],
  variable: '--font-barlow',
  preload: false,
  display: 'swap'
});

const notoSansJP = localFont({
  src: '../assets/fonts/NotoSansJP/NotoSansJP-Variable.woff2',
  weight: '100 900',
  variable: '--font-noto-sans-jp',
  preload: false,
  display: 'swap'
});

// Inter 在 Google Fonts 是可变字体，单个文件覆盖 100–900。
const inter = localFont({
  src: '../assets/fonts/Inter/Inter-Variable.woff2',
  weight: '100 900',
  variable: '--font-inter',
  preload: false,
  display: 'swap'
});

const playfairDisplay = localFont({
  src: '../assets/fonts/PlayfairDisplay/PlayfairDisplay-BoldItalic.woff2',
  weight: '700',
  style: 'italic',
  variable: '--font-playfair-display',
  preload: false,
  display: 'swap'
});

// Xbx fonts — migrated from xbx-site, used by /xbxa01 page
const spaceGrotesk = localFont({
  src: [
    { path: '../assets/fonts/xbx/SpaceGrotesk-Regular.ttf', weight: '400', style: 'normal' },
    { path: '../assets/fonts/xbx/SpaceGrotesk-Medium.ttf', weight: '500', style: 'normal' }
  ],
  variable: '--font-xbx-space-grotesk',
  preload: false,
  display: 'swap'
});

const barlowCondensed = localFont({
  src: [
    { path: '../assets/fonts/xbx/BarlowCondensed-Regular.ttf', weight: '400', style: 'normal' },
    { path: '../assets/fonts/xbx/BarlowCondensed-SemiBold.ttf', weight: '600', style: 'normal' }
  ],
  variable: '--font-xbx-barlow-condensed',
  preload: false,
  display: 'swap'
});

const dwightTrialCondensed = localFont({
  src: '../assets/fonts/xbx/Dwight_TRIAL-CondensedMedium.otf',
  variable: '--font-xbx-dwight-condensed',
  preload: false,
  display: 'swap'
});

const dwightTrialLight = localFont({
  src: '../assets/fonts/xbx/Dwight_TRIAL-Light.otf',
  variable: '--font-xbx-dwight-light',
  preload: false,
  display: 'swap'
});

type Props = {
  readonly children: ReactNode;
};

export default function RootLayout({ children }: Props) {
  return (
    <html lang="en">
      <head>
        {/* 关闭浏览器的计算压力API访问 */}
        <meta httpEquiv="Permissions-Policy" content="compute-pressure=()" />
      </head>
      <body
        className={`${geistXrealDiatype.variable} ${barlow.variable} ${poppins.variable} ${geistSans.variable} ${geistMono.variable} ${notoSansJP.variable} ${rogFonts.variable} ${robotoCondensed.variable} ${spaceGrotesk.variable} ${barlowCondensed.variable} ${dwightTrialCondensed.variable} ${dwightTrialLight.variable} ${inter.variable} ${playfairDisplay.variable}`}
      >
        {children}
      </body>
    </html>
  );
}
