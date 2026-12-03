'use client';

import useBigScreen from '@/hooks/bigScreen';
import { ShadowTextProps } from '@/types/ui';

export default function ShadowText({
  h1List = [],
  h2List = [],
  h1FontSize = '24px',
  h1MdFontSize = '56px',
  h2FontSize = '18px',
  h2MdFontSize = '24px'
}: Readonly<ShadowTextProps>) {
  const ifPC = useBigScreen(768);

  return (
    <div className="relative flex">
      <div
        style={{
          fontSize: ifPC ? h1MdFontSize : h1FontSize
        }}
        className="md:px-0 px-[30px] w-full text-center"
      >
        {h1List.map(item => (
          <h1
            key={item}
            style={{
              textShadow: '0px 0px 20px rgba(36, 48, 154, 1), 0px 0px 10px rgba(56, 66, 255, 1)'
            }}
          >
            <span
              className={`font-medium tracking-[-0.04em] bg-[linear-gradient(180deg,#819DF6_0%,#FFFFFF_85.47%)] bg-clip-text text-transparent`}
              dangerouslySetInnerHTML={{
                __html: item
              }}
            ></span>
          </h1>
        ))}
        {h2List.map((item, index) => (
          <h2
            key={item}
            style={{
              fontSize: ifPC ? h2MdFontSize : h2FontSize
            }}
            className={`${index === 0 ? 'md:mt-[20px] mt-[12px] px-[34px]' : ''} text-[#d0dbff]/60 font-medium tracking-[-0.03em]`}
            dangerouslySetInnerHTML={{
              __html: item
            }}
          ></h2>
        ))}
      </div>

      {/* 叠加一层 */}
      <div
        style={{
          fontSize: ifPC ? h1MdFontSize : h1FontSize
        }}
        className="md:px-0 px-[30px] w-full absolute top-0 z-10 left-1/2 transform -translate-x-1/2 text-center"
      >
        {h1List.map(item => (
          <h1 key={item} className="font-medium tracking-[-0.04em]">
            <span
              className="bg-[linear-gradient(180deg,#819DF6_0%,#FFFFFF_85.47%)] bg-clip-text text-transparent"
              dangerouslySetInnerHTML={{
                __html: item
              }}
            ></span>
          </h1>
        ))}
      </div>
    </div>
  );
}
