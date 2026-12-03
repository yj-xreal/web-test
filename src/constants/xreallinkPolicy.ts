/**
 * XREAL Link 协议页（/xreal-link/*）包名与后端 package code 映射。
 *
 * 应用端按构建变体传入完整包名；国内 / 海外两个包最终都映射到同一个
 * PackageEnum code `23`。地区判断仍以包名为准：
 *   com.xreal.Link.mainland  -> 国内接口域名
 *   com.xreal.Link.universal -> 海外接口域名
 */
export const XREALLINK_PACKAGE_CODE = '23';

export const XREALLINK_MAINLAND_PACKAGE_NAME = 'com.xreal.Link.mainland';
export const XREALLINK_UNIVERSAL_PACKAGE_NAME = 'com.xreal.Link.universal';
