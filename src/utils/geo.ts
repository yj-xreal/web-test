// 坐标转换工具：存储统一 WGS-84，高德（GCJ-02）渲染前转换。
// 算法为公开的「火星坐标」偏移公式，无需 key；境外坐标经 outOfChina 守卫原样返回。
// 反向转换 gcj02ToWgs84 为备用（§4 D1：GCJ-02 → WGS-84 反算有误差，优先正算）。

const PI = Math.PI;
const A = 6378245; // 长半轴
// Krasovsky 1940 椭球偏心率平方 e² = 2f − f²（扁率 f = 1/298.3）。
// 用公式而非 20 位小数字面量：double 仅 ~16 位有效数字，超长字面量末尾会被截断（typescript:S6534）；
// 公式计算结果与旧字面量 0.00669342162296594323 在 double 下逐位一致，坐标结果不变。
const EE = 2 * (1 / 298.3) - (1 / 298.3) * (1 / 298.3);

function outOfChina(lng: number, lat: number): boolean {
  return !(lng > 73.66 && lng < 135.05 && lat > 3.86 && lat < 53.55);
}

function transformLat(lng: number, lat: number): number {
  let ret = -100 + 2 * lng + 3 * lat + 0.2 * lat * lat + 0.1 * lng * lat + 0.2 * Math.sqrt(Math.abs(lng));
  ret += ((20 * Math.sin(6 * lng * PI) + 20 * Math.sin(2 * lng * PI)) * 2) / 3;
  ret += ((20 * Math.sin(lat * PI) + 40 * Math.sin((lat / 3) * PI)) * 2) / 3;
  ret += ((160 * Math.sin((lat / 12) * PI) + 320 * Math.sin((lat * PI) / 30)) * 2) / 3;
  return ret;
}

function transformLng(lng: number, lat: number): number {
  let ret = 300 + lng + 2 * lat + 0.1 * lng * lng + 0.1 * lng * lat + 0.1 * Math.sqrt(Math.abs(lng));
  ret += ((20 * Math.sin(6 * lng * PI) + 20 * Math.sin(2 * lng * PI)) * 2) / 3;
  ret += ((20 * Math.sin(lng * PI) + 40 * Math.sin((lng / 3) * PI)) * 2) / 3;
  ret += ((150 * Math.sin((lng / 12) * PI) + 300 * Math.sin((lng / 30) * PI)) * 2) / 3;
  return ret;
}

/** WGS-84 → GCJ-02（返回 [lng, lat]；境外坐标原样返回） */
export function wgs84ToGcj02(lng: number, lat: number): [number, number] {
  if (outOfChina(lng, lat)) return [lng, lat];
  let dLat = transformLat(lng - 105, lat - 35);
  let dLng = transformLng(lng - 105, lat - 35);
  const radLat = (lat / 180) * PI;
  let magic = Math.sin(radLat);
  magic = 1 - EE * magic * magic;
  const sqrtMagic = Math.sqrt(magic);
  dLat = (dLat * 180) / (((A * (1 - EE)) / (magic * sqrtMagic)) * PI);
  dLng = (dLng * 180) / ((A / sqrtMagic) * Math.cos(radLat) * PI);
  return [lng + dLng, lat + dLat];
}

/** GCJ-02 → WGS-84（反向备用；返回 [lng, lat]；境外坐标原样返回） */
export function gcj02ToWgs84(lng: number, lat: number): [number, number] {
  if (outOfChina(lng, lat)) return [lng, lat];
  const [wgsLng, wgsLat] = wgs84ToGcj02(lng, lat);
  return [lng * 2 - wgsLng, lat * 2 - wgsLat];
}
