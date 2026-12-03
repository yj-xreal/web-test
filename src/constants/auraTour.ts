/**
 * 「XREAL AURA 高级体验会」城市巡回落地页的集中配置层（design.md D2）。
 * 结构化数据与时间表放这里；用户可见文案全部走 `messages/ja.json` 的 `auraTour.*`。
 * TBD 项（会场、售卖链接、规約页、目标贴文）全部集中在本文件与 TOUR_LINKS，销项见 tasks 7.4。
 */

export const AURA_TOUR_PATH = 'aura-tour';

export type CityId = 'fukuoka' | 'tokyo' | 'osaka';
export type CityStatus = 'open' | 'soon' | 'closed';
type XPostPhase = 'pre' | 'live';

export interface TourCityConfig {
  id: CityId;
  /** 报名开始（JST 分钟级，含该时刻），格式 YYYY-MM-DDTHH:mm */
  applyStart: string;
  /** 报名截止（JST 分钟级，含该时刻），格式 YYYY-MM-DDTHH:mm */
  applyEnd: string;
  /** 志愿时间行数：福冈/大阪 3，东京 5（举办两天） */
  preferenceCount: 3 | 5;
  /**
   * 多日场次的可选日期（YYYY-MM-DD）。
   * 非空时每个希望行渲染「日期 + 时间段」双控件；空数组为单日城市，仅时间段。
   */
  eventDates: string[];
  /** 时间段范围 [开始, 结束)，每 30 分钟一档；格式 HH:mm */
  timeRange: readonly [string, string];
  /** 多日城市可按日期覆盖时间段范围（东京：12/1 10-18、12/2 10-17） */
  dateTimeRanges?: Readonly<Record<string, readonly [string, string]>>;
}

/** 从左到右的展示顺序：福冈 → 东京 → 大阪（需求文档第 3 屏） */
export const TOUR_CITIES: readonly TourCityConfig[] = [
  // 福冈：11/2 14:00 开放 → 11/10 23:59 截止（11/14 举办，时段 11:00-19:00）
  {
    id: 'fukuoka',
    applyStart: '2026-11-02T14:00',
    applyEnd: '2026-11-10T23:59',
    preferenceCount: 3,
    eventDates: [],
    timeRange: ['11:00', '19:00']
  },
  // 东京：11/2 14:00 开放 → 11/22 23:59 截止；时段按日期区分（12/1 10:00-18:00、12/2 10:00-17:00）
  {
    id: 'tokyo',
    applyStart: '2026-11-02T14:00',
    applyEnd: '2026-11-22T23:59',
    preferenceCount: 5,
    eventDates: ['2026-12-01', '2026-12-02'],
    timeRange: ['10:00', '18:00'],
    dateTimeRanges: {
      '2026-12-01': ['10:00', '18:00'],
      '2026-12-02': ['10:00', '17:00']
    }
  },
  // 大阪：11/22 00:00 开放 → 12/10 23:59 截止（12/19 举办，时段 11:00-19:00）
  {
    id: 'osaka',
    applyStart: '2026-11-22T00:00',
    applyEnd: '2026-12-10T23:59',
    preferenceCount: 3,
    eventDates: [],
    timeRange: ['11:00', '19:00']
  }
] as const;

export function getTourCity(id: string | null | undefined): TourCityConfig | undefined {
  return TOUR_CITIES.find(city => city.id === id);
}

/**
 * 三态状态机（纯函数，JST 分钟级、闭区间）：
 * - `soon`   JST 今 < applyStart →「即将开放报名」（无交互）
 * - `open`   applyStart <= JST 今 <= applyEnd →「立即报名」（可打开弹窗）
 * - `closed` JST 今 > applyEnd →「报名结束」（无交互）
 *
 * `jstDateTime` 为 `jstDateTimeKey()` 产出的 YYYY-MM-DDTHH:mm，字典序比较即时间比较。
 */
export function getCityStatus(city: TourCityConfig, jstDateTime: string): CityStatus {
  if (jstDateTime < city.applyStart) return 'soon';
  if (jstDateTime > city.applyEnd) return 'closed';
  return 'open';
}

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

const toHHmm = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** 生成 [start, end) 的半小时档位，如 10:00→18:00 ⇒ 10:00-10:30 … 17:30-18:00 */
function buildTimeSlots(start: string, end: string): string[] {
  const slots: string[] = [];
  for (let t = toMinutes(start); t + 30 <= toMinutes(end); t += 30) {
    slots.push(`${toHHmm(t)}-${toHHmm(t + 30)}`);
  }
  return slots;
}

/**
 * 某城市（东京还要按日期）可选的时间段；value 即显示文案，如 `10:00-10:30`。
 * 东京未选日期时返回所有日期区间的并集；客户端选项与服务端校验共用此函数。
 */
export function getTimeSlots(city: TourCityConfig, date = ''): readonly string[] {
  if (city.eventDates.length > 0) {
    const scoped = date ? city.dateTimeRanges?.[date] : undefined;
    if (scoped) return buildTimeSlots(scoped[0], scoped[1]);

    const ranges = city.eventDates.map(d => city.dateTimeRanges?.[d]).filter(Boolean) as ReadonlyArray<readonly [string, string]>;
    if (ranges.length > 0) {
      const starts = ranges.map(r => r[0]).sort((a, b) => a.localeCompare(b));
      const ends = ranges.map(r => r[1]).sort((a, b) => a.localeCompare(b));
      const start = starts[0];
      const end = ends.at(-1) ?? start;
      return buildTimeSlots(start, end);
    }
  }
  return buildTimeSlots(city.timeRange[0], city.timeRange[1]);
}

/** 参加人数选项 value；显示文案在 messages `auraTour.guest_*` */
export const TOUR_GUEST_COUNTS = ['1', '2'] as const;

/** 第 7 屏 X 贴文阶段开关：`live` 时按钮直接指向目标贴文（xPostUrl），`pre` 指向官方 X profile */
export const X_POST_PHASE: XPostPhase = 'live';

/** 外链配置（终值待运营确认，见 tasks 7.4） */
export const TOUR_LINKS = {
  /** 购买入口：AURA 商品页（日本官方 Shop 商品页） */
  shop: 'https://jp.shop.xreal.com/products/xreal-aura',
  /** 1 Pro+ 商品详情页（来场者限定 SNS 抽选按钮） */
  oneProPlus: 'https://www.xreal.com/jp/1-pro-plus',
  /** XREAL Japan 公式 X profile */
  xProfile: 'https://x.com/XREALJapan',
  /** `live` 阶段的目标贴文 URL（SNS 区域「查看目标 SNS 投稿」按钮） */
  xPostUrl: 'https://x.com/XREALJapan/status/2117164809682649575',
  /** 活动规约外部页（2026-10-27 新版活动规约，飞书 wiki） */
  termsUrl: 'https://xreal.feishu.cn/wiki/MXv0wMDpuitUwIkEVZ5c9tdtnDd',
  /** 全站隐私政策 */
  privacyPolicy: 'https://www.xreal.com/privacy-policy',
  /** 全站使用条款（同意文案链接用） */
  termsOfService: 'https://www.xreal.com/jp/terms-of-service'
} as const;
