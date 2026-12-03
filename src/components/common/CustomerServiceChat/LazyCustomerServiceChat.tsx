'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { CHAT_ENTRY_VISIBLE_CLASS } from '@/constants/customerServiceChatData';

// 智能客服整体懒加载（LCP 补强）：
// - ssr:false：HTML 不输出隐藏 DOM，客服代码（含 react-markdown 依赖链）不进首屏下载与 hydration
// - 空闲后再挂载：相关 chunk 不与首屏关键资源（LCP 路径）竞争带宽；超时兜底保证入口及时出现
// 入口为 fixed 定位且无 SSR 占位，晚出现不引起 CLS
const CustomerServiceChat = dynamic(() => import('./index'), {
  ssr: false,
  loading: () => null
});

// 空闲调度：优先 requestIdleCallback（2s 超时兜底）；老版本 Safari 无此 API 时退化为 300ms 定时器
const scheduleIdle = (cb: () => void) => {
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(cb, { timeout: 2000 });
    return;
  }
  window.setTimeout(cb, 300);
};

export default function LazyCustomerServiceChat() {
  const [ready, setReady] = useState(false);
  const pathname = usePathname() ?? '';
  // 中国区（/cn）不显示智能客服：与内部组件同一判定，此 wrapper 始终挂载（立即生效），
  // body 的 support-chat-visible 标记在这里维护，Footer 预留空间的时机不受懒加载影响
  const isSupport = !pathname.startsWith('/cn');

  // body 标记提前到 wrapper 挂载（hydration 后）即生效，不再等客服组件空闲加载完成
  useEffect(() => {
    if (!isSupport) return;
    document.body.classList.add(CHAT_ENTRY_VISIBLE_CLASS);
    return () => document.body.classList.remove(CHAT_ENTRY_VISIBLE_CLASS);
  }, [isSupport]);

  useEffect(() => {
    if (!isSupport) return;
    scheduleIdle(() => setReady(true));
  }, [isSupport]);

  if (!ready) return null;
  return <CustomerServiceChat />;
}
