'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import chatIcon from '@/assets/images/zhichi/zcsdk_chat_logo.png';

function replaceIcon() {
  const btn = document.getElementById('zc__sdk__sys__btn');
  if (!btn) return false;
  if (document.getElementById('chatsvg')) return true;
  const initDiv = btn.getElementsByTagName('div')[0];
  initDiv?.remove();
  btn.innerHTML += `<div id="chatsvg" style="width:60px;height:60px"><img src="${chatIcon.src}" width="100%" alt="在线客服"/></div>`;
  return true;
}

function pollIcon() {
  const timer = setInterval(() => {
    if (replaceIcon()) clearInterval(timer);
  }, 2000);
  setTimeout(() => clearInterval(timer), 20000);
  return timer;
}

export default function ZhiChiChat() {
  const pathname = usePathname();
  const isCN = pathname.startsWith('/cn');

  useEffect(() => {
    if (!isCN) {
      // 离开 CN：隐藏按钮
      const btn = document.getElementById('zc__sdk__sys__btn');
      if (btn) btn.style.display = 'none';
      return;
    }

    // 进入 CN
    // 首次注入 SDK（通过 DOM 检测，StrictMode 双重挂载不会重复注入）
    if (!document.getElementById('zhichiChatWrapper')) {
      const s = document.createElement('script');
      s.id = 'zhichiChatWrapper';
      s.innerHTML = `(function(w,d,e,x){w[e]=function(){w.cbk=w.cbk||[];w.cbk.push(arguments)};x=d.createElement('script');x.async=true;x.id='zhichiScript';x.src='https://nreal.soboten.com/chat/frame/v2/entrance.js?sysnum=ceaf69ce7ae7429593ec25ebf33babf4';d.body.appendChild(x)})(window,document,'zc');`;
      document.body.appendChild(s);
    }

    // 显示按钮（如果已存在）
    const btn = document.getElementById('zc__sdk__sys__btn');
    if (btn) btn.style.display = '';

    // 只在图标还没替换时才启动轮询
    if (!document.getElementById('chatsvg')) {
      const timer = pollIcon();
      return () => clearInterval(timer);
    }
  }, [isCN]);

  return null;
}
