'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { regionsData, countryLocales, CountryCode, REGION_KEY, globalRegionCode } from '@/constants/regions';
import { useRegion } from '@/hooks/useRegion';
import CloseIcon from '@/assets/svg/close.svg';
import GlobeIcon from '@/assets/svg/globe.svg';
export default function RegionLangSwitcher() {
  const router = useRouter();
  const pathname = usePathname() ?? '';
  const [isOpen, setIsOpen] = useState(false);
  const currentRegion = useRegion();

  // 根据当前 region 找按钮文案
  const getButtonLabel = () => {
    for (const [, items] of Object.entries(regionsData)) {
      const item = items.find(i => i.region === currentRegion);
      if (item) {
        return `${item.regionText} / ${item.langText}`;
      }
    }
    return 'Global / English';
  };

  const buildRegionPath = (region: CountryCode) => {
    const segments = pathname.split('/').filter(Boolean);
    const hasRegionPrefix = segments.length > 0 && segments[0] in countryLocales;

    if (hasRegionPrefix) {
      if (region === globalRegionCode) {
        segments.shift();
      } else {
        segments[0] = region;
      }
    } else if (region !== globalRegionCode) {
      segments.unshift(region);
    }

    return segments.length > 0 ? `/${segments.join('/')}` : '/';
  };

  const handleSelect = (region: CountryCode) => {
    setIsOpen(false);
    localStorage.setItem(REGION_KEY, region);
    router.push(buildRegionPath(region));
  };

  return (
    <div className="relative inline-block">
      {/* 按钮 */}
      <button onClick={() => setIsOpen(true)} className="flex items-center gap-1 py-2 cursor-pointer text-white">
        <GlobeIcon className="fill-current w-[14px] h-[14px]" />
        <span className="text-xs font-medium">{getButtonLabel()}</span>
      </button>

      {/* 遮罩 */}
      {isOpen && <div className="fixed inset-0 bg-black/40 z-40 backdrop-blur-[60px]" />}

      {/* 弹窗 */}
      {isOpen && (
        <div className="fixed top-1/2 left-1/2 z-50 w-[708px] xl:w-[1200px] max-w-[90vw] -translate-x-1/2 -translate-y-1/2 bg-[#f2f2f2] rounded-lg shadow-lg overflow-hidden">
          <div className="h-[88px] flex justify-between items-center border-b border-gray-200">
            <h2 className="pl-[30px] text-xl font-semibold">Select Your Country/Region</h2>
            <button onClick={() => setIsOpen(false)} className="flex justify-center items-center bg-black/5 w-[88px] h-[88px] cursor-pointer">
              <CloseIcon />
            </button>
          </div>

          <div className="space-y-[30px] lg:space-y-[60px] px-[30px] pt-[40px] pb-[120px] max-h-[70vh] overflow-y-auto">
            {Object.entries(regionsData).map(([continent, items]) => (
              <div key={continent}>
                <h3 className="font-medium text-xl mb-2.5 text-[#333333]">{continent}</h3>
                <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-4 gap-3">
                  {items.map(item => (
                    <button
                      key={item.region}
                      onClick={() => handleSelect(item.region as CountryCode)}
                      className={`flex justify-between items-center border border-white bg-white rounded-lg px-8 py-5 hover:border-[#ff3300] transition-all cursor-pointer`}
                    >
                      <span className="font-medium text-sm text-[#333333]">{item.regionText}</span>
                      <span className="font-medium text-sm text-[#999999]">{item.langText}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
