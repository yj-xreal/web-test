// IPD 测量纯逻辑：从 www-ipd Gatsby 站（src/components/IpdCamera/Camera/index.js）迁移，
// 严格遵循原实现语义，仅做 TypeScript 化。

// ---------- 类型 ----------

export interface Point3D {
  x: number;
  y: number;
  z: number;
}

export type IpdSizeLabel = 'abnormal' | 'mSize' | 'lSize';

export interface IpdSizeRange {
  min: number;
  max: number;
  label: IpdSizeLabel;
  value: number;
}

export type IpdFrameStatus = 'collected' | 'removed_low' | 'kept' | 'removed_high';

export interface IpdFrameAnalysis {
  index: number;
  value: string;
  status: IpdFrameStatus;
}

export interface IpdCollectionAnalysis {
  totalFrames: number;
  allValues: IpdFrameAnalysis[];
  allValuesToFixed: string[];
  removedLowValues: IpdFrameAnalysis[];
  keptValues: IpdFrameAnalysis[];
  removedHighValues: IpdFrameAnalysis[];
  finalAverage: string;
  removePercentage: string;
}

export type IpdResultLabel = 'M' | 'L' | 'NO_RECOMMEND';

// ---------- 常量 ----------

export const IPD_POLICY_SESSION_KEY = 'xreal_user_agreed_policy';
export const IPD_COLLECTION_DURATION_SECONDS = 3;
export const IPD_DEFAULT_IRIS_WIDTH = 12.8;
export const IPD_IRIS_WIDTH_REF = 13;
export const IPD_DEFAULT_MASK_SCALE = 1.1;

export const IPD_EVENT_IP_SEARCH = 'IpSearch';
export const IPD_EVENT_PAGE_CLICK = 'PageClick';
export const IPD_EVENT_MEASURE_START = 'IpdMeasureStart';
export const IPD_EVENT_MEASURE_END = 'IpdMeasureEnd';
export const IPD_EVENT_RETRY_START = 'IpdretryStart';
export const IPD_EVENT_RETRY_END = 'IpdretryEnd';

// ---------- 工具函数 ----------

// 3D 欧氏距离
export const getDistance = (p1: Point3D, p2: Point3D): number => Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2) + Math.pow(p1.z - p2.z, 2));

// PD 有效性区间（原语义：pd > 30 && pd < 90 && !isNaN(pd)）
export const isValidPd = (pd: number): boolean => pd > 30 && pd < 90 && !Number.isNaN(pd);

// 尺寸区间映射表（原文）
export const IPD_SIZE_RANGES: IpdSizeRange[] = [
  { min: 0, max: 50, label: 'abnormal', value: 2 },
  { min: 50, max: 66, label: 'mSize', value: 0 },
  { min: 66, max: 80, label: 'lSize', value: 1 },
  { min: 80, max: 200, label: 'abnormal', value: 2 }
];

export const getIpdMeta = (value: number): IpdSizeRange | undefined => IPD_SIZE_RANGES.find(r => value >= r.min && value < r.max);

// 推荐阈值（与落地页手输推荐口径一致：50 <= num <= 66 → M；66 < num <= 80 → L；否则 NO_RECOMMEND）
export const getIpdResultLabel = (value: number): IpdResultLabel => {
  if (value >= 50 && value <= 66) return 'M';
  if (value > 66 && value <= 80) return 'L';
  return 'NO_RECOMMEND';
};

// 采集统计（对齐原 analysis 对象字段结构，index 从 1 开始）
export const processCollectedFrames = (frames: number[], trimStartPercentage: number, trimEndPercentage: number): IpdCollectionAnalysis => {
  let frameList = frames;
  if (frameList.length === 0) frameList = [0];

  // 升序排序
  const framesWithIndex = frameList.map((value, index) => ({ value, originalIndex: index }));
  const sortedFrames = [...framesWithIndex].sort((a, b) => a.value - b.value);

  const startRemoveCount = Math.floor(sortedFrames.length * (trimStartPercentage / 100));
  const endRemoveCount = Math.floor(sortedFrames.length * (trimEndPercentage / 100));
  const removedLow = sortedFrames.slice(0, startRemoveCount);
  const kept = sortedFrames.slice(startRemoveCount, sortedFrames.length - endRemoveCount);
  const removedHigh = sortedFrames.slice(sortedFrames.length - endRemoveCount);

  const average = kept.reduce((a, b) => a + b.value, 0) / kept.length;

  return {
    totalFrames: frameList.length,
    allValues: frameList.map((value, index) => ({
      index: index + 1,
      value: value.toFixed(2),
      status: 'collected'
    })),
    allValuesToFixed: frameList.map(value => value.toFixed(1)),
    removedLowValues: removedLow.map(item => ({
      index: item.originalIndex + 1,
      value: item.value.toFixed(2),
      status: 'removed_low'
    })),
    keptValues: kept.map(item => ({
      index: item.originalIndex + 1,
      value: item.value.toFixed(2),
      status: 'kept'
    })),
    removedHighValues: removedHigh.map(item => ({
      index: item.originalIndex + 1,
      value: item.value.toFixed(2),
      status: 'removed_high'
    })),
    finalAverage: average.toFixed(1),
    removePercentage: (((startRemoveCount + endRemoveCount) / frameList.length) * 100).toFixed(1)
  };
};
