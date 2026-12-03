/**
 * Klaviyo 上报（design.md D5 的 sink 实现之一）：
 * 1. upsert Profile（城市前缀字段保存完整表单）
 * 2. 加入对应城市的 List（relationship 接口，不改变 marketing consent）
 * 3. 发送 AURA Tour Application 事件（触发后续 Flow）
 *
 * 同邮箱 + 同城市：Profile 已有 `${city}_applied_at_jst` 时返回 already_applied，不再写入。
 * 同邮箱 + 不同城市：合并新的城市前缀字段，保留旧城市数据。
 * 只上报用户在弹窗里填写/选择的内容；服务端不记录明文 PII。
 */
import { createHash } from 'node:crypto';
import type { ApplicationPayload } from './application';

const KLAVIYO_API_BASE = 'https://a.klaviyo.com/api';
const KLAVIYO_REVISION = '2026-10-15';
const KLAVIYO_METRIC_NAME = 'AURA Tour Application';
const KLAVIYO_TIMEOUT_MS = 10_000;

export interface KlaviyoConfig {
  privateKey: string;
  listId: string;
  appliedAtJst: string;
}

type ProfileProperties = Record<string, unknown>;

interface KlaviyoEventPayload {
  data: {
    type: 'event';
    attributes: {
      metric: { data: { type: 'metric'; attributes: { name: string } } };
      profile: { data: { type: 'profile'; attributes: { email: string } } };
      properties: Record<string, string | boolean>;
      unique_id: string;
    };
  };
}

interface KlaviyoProfileResponse {
  data?: { id?: string };
  errors?: Array<{ meta?: { duplicate_profile_id?: string } }>;
}

export type KlaviyoProgressStage = 'profile' | 'list' | 'event' | 'completed';

type KlaviyoResult = { ok: true } | { ok: false; reason: string };
type ProfileUpsertResult = { ok: true; profileId: string; existed: boolean } | { ok: false; reason: string };
type ProfileReadResult = { ok: true; properties: ProfileProperties } | { ok: false; reason: string };

function headers(config: KlaviyoConfig, contentType: string): Record<string, string> {
  return {
    Authorization: `Klaviyo-API-Key ${config.privateKey}`,
    Accept: contentType,
    'Content-Type': contentType,
    revision: KLAVIYO_REVISION
  };
}

function signal(): AbortSignal {
  return AbortSignal.timeout(KLAVIYO_TIMEOUT_MS);
}

function cityProperties(payload: ApplicationPayload): ProfileProperties {
  const prefix = `${payload.city}_`;
  const properties: ProfileProperties = {
    [`${prefix}city`]: payload.city,
    [`${prefix}applicant_name`]: payload.name.trim(),
    [`${prefix}kana`]: payload.kana.trim(),
    [`${prefix}email_confirm`]: payload.emailConfirm.trim(),
    [`${prefix}phone`]: payload.phone.trim(),
    [`${prefix}prefecture`]: payload.prefecture,
    [`${prefix}guests`]: payload.guests,
    [`${prefix}other_dates`]: payload.otherDates,
    [`${prefix}confirm_no_edit`]: payload.confirmNoEdit,
    [`${prefix}agree_terms`]: payload.agreeTerms
  };

  payload.preferences.forEach((row, index) => {
    properties[`${prefix}preference_${index + 1}_date`] = row.date;
    properties[`${prefix}preference_${index + 1}_time`] = row.time;
  });

  return properties;
}

/**
 * 幂等键：同一 email + city 只记录一次事件，用户网络重试不会重复发确认邮件。
 */
function applicationUniqueId(email: string, city: string): string {
  return createHash('sha256').update(`${email.trim().toLowerCase()}:${city}`).digest('hex');
}

function buildKlaviyoEvent(payload: ApplicationPayload): KlaviyoEventPayload {
  const properties: Record<string, string | boolean> = {
    city: payload.city,
    other_dates: payload.otherDates,
    applicant_name: payload.name.trim(),
    kana: payload.kana.trim(),
    phone: payload.phone.trim(),
    prefecture: payload.prefecture,
    guests: payload.guests
  };

  payload.preferences.forEach((row, index) => {
    properties[`preference_${index + 1}_date`] = row.date;
    properties[`preference_${index + 1}_time`] = row.time;
  });

  return {
    data: {
      type: 'event',
      attributes: {
        metric: { data: { type: 'metric', attributes: { name: KLAVIYO_METRIC_NAME } } },
        profile: { data: { type: 'profile', attributes: { email: payload.email.trim() } } },
        properties,
        unique_id: applicationUniqueId(payload.email, payload.city)
      }
    }
  };
}

/** 创建 Profile；已存在时从 409 的 duplicate_profile_id 取回 ID。 */
async function upsertProfile(email: string, properties: ProfileProperties, config: KlaviyoConfig, fetchImpl: typeof fetch): Promise<ProfileUpsertResult> {
  try {
    const response = await fetchImpl(`${KLAVIYO_API_BASE}/profiles`, {
      method: 'POST',
      headers: headers(config, 'application/json'),
      body: JSON.stringify({ data: { type: 'profile', attributes: { email: email.trim(), properties } } }),
      signal: signal()
    });

    const body = (await response.json().catch(() => null)) as KlaviyoProfileResponse | null;
    if (response.ok && body?.data?.id) return { ok: true, profileId: body.data.id, existed: false };

    if (response.status === 409) {
      const profileId = body?.errors?.[0]?.meta?.duplicate_profile_id;
      if (profileId) return { ok: true, profileId, existed: true };
    }

    return { ok: false, reason: `status ${response.status}` };
  } catch (error) {
    return { ok: false, reason: (error as Error).message };
  }
}

async function getProfileProperties(profileId: string, config: KlaviyoConfig, fetchImpl: typeof fetch): Promise<ProfileReadResult> {
  try {
    const response = await fetchImpl(`${KLAVIYO_API_BASE}/profiles/${profileId}`, {
      headers: headers(config, 'application/json'),
      signal: signal()
    });
    const body = (await response.json().catch(() => null)) as { data?: { attributes?: { properties?: ProfileProperties } } } | null;
    if (!response.ok) return { ok: false, reason: `status ${response.status}` };
    return { ok: true, properties: body?.data?.attributes?.properties ?? {} };
  } catch (error) {
    return { ok: false, reason: (error as Error).message };
  }
}

async function updateProfile(profileId: string, properties: ProfileProperties, config: KlaviyoConfig, fetchImpl: typeof fetch): Promise<KlaviyoResult> {
  try {
    const response = await fetchImpl(`${KLAVIYO_API_BASE}/profiles/${profileId}`, {
      method: 'PATCH',
      headers: headers(config, 'application/json'),
      body: JSON.stringify({ data: { type: 'profile', id: profileId, attributes: { properties } } }),
      signal: signal()
    });
    if (!response.ok) return { ok: false, reason: `status ${response.status}` };
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: (error as Error).message };
  }
}

/** 用 list relationship 接口加人，不改变 profile 的 marketing consent。 */
async function addProfileToList(profileId: string, listId: string, config: KlaviyoConfig, fetchImpl: typeof fetch): Promise<KlaviyoResult> {
  try {
    const response = await fetchImpl(`${KLAVIYO_API_BASE}/lists/${encodeURIComponent(listId)}/relationships/profiles`, {
      method: 'POST',
      headers: headers(config, 'application/vnd.api+json'),
      body: JSON.stringify({ data: [{ type: 'profile', id: profileId }] }),
      signal: signal()
    });
    if (!response.ok) return { ok: false, reason: `status ${response.status}` };
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: (error as Error).message };
  }
}

async function sendEvent(payload: ApplicationPayload, config: KlaviyoConfig, fetchImpl: typeof fetch): Promise<KlaviyoResult> {
  try {
    const response = await fetchImpl(`${KLAVIYO_API_BASE}/events`, {
      method: 'POST',
      headers: headers(config, 'application/json'),
      body: JSON.stringify(buildKlaviyoEvent(payload)),
      signal: signal()
    });
    if (!response.ok) return { ok: false, reason: `status ${response.status}` };
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: (error as Error).message };
  }
}

/**
 * Profile → 城市 List → Event；成功后再写 `${city}_applied_at_jst` 作为“已完成报名”标记。
 * 标记在最后写，避免出现 Profile/List 成功但 Event 失败时，用户重试被误判为重复报名。
 */
export async function registerKlaviyoApplication(
  payload: ApplicationPayload,
  config: KlaviyoConfig,
  fetchImpl: typeof fetch = fetch,
  onProgress?: (stage: KlaviyoProgressStage) => void
): Promise<KlaviyoResult> {
  const city = payload.city;
  const listId = config.listId.trim();
  if (!listId) return { ok: false, reason: 'list id not configured' };

  const properties = cityProperties(payload);
  const upsert = await upsertProfile(payload.email, properties, config, fetchImpl);
  if (!upsert.ok) return upsert;

  let mergedProperties = properties;
  if (upsert.existed) {
    const current = await getProfileProperties(upsert.profileId, config, fetchImpl);
    if (!current.ok) return current;
    if (current.properties[`${city}_applied_at_jst`]) {
      return { ok: false, reason: 'already_applied' };
    }
    mergedProperties = { ...current.properties, ...properties };
  }

  onProgress?.('profile');

  // List 加人与 Event 互不依赖，并行执行；完成后一次性写城市字段 + 完成标记。
  const [list, event] = await Promise.all([
    addProfileToList(upsert.profileId, listId, config, fetchImpl).then(result => {
      if (result.ok) onProgress?.('list');
      return result;
    }),
    sendEvent(payload, config, fetchImpl).then(result => {
      if (result.ok) onProgress?.('event');
      return result;
    })
  ]);

  if (!list.ok || !event.ok) {
    const reasons: string[] = [];
    if (!list.ok) reasons.push(`list ${list.reason}`);
    if (!event.ok) reasons.push(`event ${event.reason}`);
    return { ok: false, reason: reasons.join('; ') };
  }

  const completed = await updateProfile(upsert.profileId, { ...mergedProperties, [`${city}_applied_at_jst`]: config.appliedAtJst }, config, fetchImpl);
  if (!completed.ok) return completed;

  onProgress?.('completed');
  return { ok: true };
}
