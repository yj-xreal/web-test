'use client';

import { useRegion } from '@/hooks/useRegion';
import { footer_list_message, footer_list_message_jp, footer_list_message_cn } from '@/constants/footerData';

type FooterItemBase = {
  key: string;
  name: string;
  translate: boolean;
  link: string | ((region: string) => string);
  outlink: boolean;
  sensorID?: string;
  gaID?: string;
  popup?: boolean;
};

type FooterGroupBase = {
  title: string;
  list: FooterItemBase[];
};

export type FooterItemResolved = Omit<FooterItemBase, 'link'> & { link: string };
export type FooterGroupResolved = {
  title: string;
  list: FooterItemResolved[];
};

const REGION_TO_FOOTER_MAP: Record<string, FooterGroupBase[]> = {
  jp: footer_list_message_jp,
  cn: footer_list_message_cn,
  default: footer_list_message
};

export function useFooterConfig() {
  const region = useRegion();

  const baseConfig = REGION_TO_FOOTER_MAP[region] || REGION_TO_FOOTER_MAP.default;

  // 处理 link 如果是函数，就执行
  return baseConfig.map<FooterGroupResolved>(group => ({
    ...group,
    list: group.list.map<FooterItemResolved>(item => ({
      ...item,
      link: typeof item.link === 'function' ? item.link(region) : item.link
    }))
  }));
}
