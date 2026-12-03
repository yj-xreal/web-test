import { usePathname } from 'next/navigation';
import { countryLocales, CountryCode } from '@/constants/regions';

export function useRegion(): CountryCode {
  const pathname = usePathname();
  const parts = pathname.split('/').filter(Boolean);
  if (parts.length === 0) return 'en';
  const region = parts[0] as CountryCode;
  return countryLocales[region] ? region : 'en';
}
