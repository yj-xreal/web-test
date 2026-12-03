import { isoToCountryKey, globalRegionCode, countryLocales, REGION_KEY } from '@/constants/regions';
import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { getIp } from '@/services';

export function useIpRedirect() {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // 非根路径：保存当前 URL 的国家
    if (pathname !== '/') {
      saveRegionFromPath(pathname);
      return;
    }

    // 根路径：优先使用 localStorage
    const stored = localStorage.getItem(REGION_KEY);
    if (stored === globalRegionCode) return; // SSG 模式下，"en"的时候保持"/"
    if (stored) {
      router.replace(`/${stored}`);
      return;
    }

    // 根路径且未存储 → 调用 IP 接口
    redirectByIp(router);
  }, [pathname, router]);
}

// -------- helpers --------
function saveRegionFromPath(pathname: string) {
  const firstSegment = pathname.split('/')[1];
  if (firstSegment && firstSegment in countryLocales) {
    // 是已知国家码
    localStorage.setItem(REGION_KEY, firstSegment);
  } else {
    // 不是国家码 → 存 globalRegionCode
    localStorage.setItem(REGION_KEY, globalRegionCode);
  }
}

async function redirectByIp(router: ReturnType<typeof useRouter>) {
  try {
    const data = (await getIp()) as { code: number; data?: { country?: string } };
    if (data?.code !== 2000) return;

    const iso = data.data?.country?.toUpperCase();
    const key = iso && isoToCountryKey[iso];

    localStorage.setItem(REGION_KEY, key || globalRegionCode);
    if (key) router.replace(`/${key}`);
  } catch (err) {
    console.error('IP redirect failed:', err);
  }
}
