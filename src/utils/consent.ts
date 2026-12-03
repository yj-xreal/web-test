import { getRegion } from '@/utils/region';

// --- 类型定义 ---

type AnalyticsConsent = 'granted' | 'rejected' | 'undecided';
type ConsentListener = () => void;

// --- 模块级状态 ---

// consent 变更订阅者（CMP 写入 sp_consent 时触发）
const consentListeners = new Set<ConsentListener>();
// 地区变更订阅者（SPA 路由切换导致地区变化时触发）
const regionListeners = new Set<ConsentListener>();
// 标记监听是否已初始化（localStorage 劫持 + history 劫持只做一次）
let listenersInited = false;
// 上次地区缓存，用于去重（地区不变时不再通知）
let lastRegion: 'eu' | 'other' | undefined;

// --- 工具函数 ---

// 解析 sp_consent，返回 Analytics 的 consent 决策
export function getAnalyticsConsent(): AnalyticsConsent {
  try {
    const spConsent = JSON.parse(localStorage.getItem('sp_consent') || '[]');
    const analytics = spConsent.find((c: { ComplianceType?: string; ConsentGiven?: boolean }) => c.ComplianceType === 'Analytics');
    if (analytics?.ConsentGiven) return 'granted';
    if (analytics) return 'rejected';
    return 'undecided';
  } catch (err) {
    console.error('[Consent] Failed to parse sp_consent:', err);
    return 'undecided';
  }
}

// 决策函数：是否上报。granted→是；rejected→否；undecided→按地区（EU/UK 默认否，其他默认是）
export function shouldReport(): boolean {
  const consent = getAnalyticsConsent();
  if (consent === 'granted') return true;
  if (consent === 'rejected') return false;
  return getRegion() === 'other';
}

// --- 订阅 API ---

// 订阅 consent 变更（CMP 写入 sp_consent）
export function onConsentChange(cb: ConsentListener): () => void {
  consentListeners.add(cb);
  ensureListeners();
  return () => consentListeners.delete(cb);
}

// 订阅地区变更（SPA 路由切换）
export function onRegionChange(cb: ConsentListener): () => void {
  regionListeners.add(cb);
  ensureListeners();
  return () => regionListeners.delete(cb);
}

// --- 监听初始化（幂等，首次订阅时执行） ---

function ensureListeners(): void {
  if (listenersInited) return;
  listenersInited = true;
  // 以当前地区作为基线，避免首次路由切换时误触发地区变更通知
  lastRegion = getRegion();

  // 1. 劫持 localStorage.setItem，捕获 CMP 写入 sp_consent 的变更
  const origSetItem = localStorage.setItem.bind(localStorage);
  localStorage.setItem = (key: string, value: string) => {
    origSetItem(key, value);
    if (key === 'sp_consent') {
      consentListeners.forEach(cb => cb());
    }
  };

  // 2. 劫持 history API，捕获 SPA 路由切换导致的地区变化（地区不变则不去重通知）
  const notifyRegionIfChanged = () => {
    const region = getRegion();
    if (region === lastRegion) return;
    lastRegion = region;
    regionListeners.forEach(cb => cb());
  };
  const wrapHistory = (orig: (...args: any[]) => any) =>
    function (this: any, ...args: any[]) {
      const result = orig.apply(this, args);
      notifyRegionIfChanged();
      return result;
    };
  history.pushState = wrapHistory(history.pushState.bind(history));
  history.replaceState = wrapHistory(history.replaceState.bind(history));
  addEventListener('popstate', notifyRegionIfChanged);
}
