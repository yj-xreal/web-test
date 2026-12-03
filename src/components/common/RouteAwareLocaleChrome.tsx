'use client';

import type { ReactNode } from 'react';
import { Header, HeaderProvider } from '@/components/index';
import NewFooter from '@/components/NewFooter';
import { UtmProvider } from '@/components/common';

type RouteAwareLocaleChromeProps = {
  children: ReactNode;
};

/**
 * 脚手架版本：去掉了 xreal-site 里 `['xbxa01', 'ipd']` 的独立路由分支——
 * 这两个页面的组件目录没有导出到脚手架，保留分支只会留下死代码。
 */
export default function RouteAwareLocaleChrome({ children }: RouteAwareLocaleChromeProps) {
  return (
    <UtmProvider>
      <HeaderProvider>
        <Header />
        <div className="app-container">{children}</div>
      </HeaderProvider>
      <NewFooter />
    </UtmProvider>
  );
}
