// 仅服务端：报名成功后上报 Klaviyo（upsert Profile → 加入 List → 发事件触发 Flow 邮件），仅新建（code=200）触发。
import { createHash } from 'node:crypto';

const KLAVIYO_API_BASE = 'https://a.klaviyo.com/api';
const KLAVIYO_REVISION = '2026-10-15';
const KLAVIYO_TIMEOUT_MS = 10_000;

/** AURATHON 专用目标（按需求写死，不改动原有 List 参数）。 */
const AURATHON_KLAVIYO_LIST_ID = 'S6CiEn';
const AURATHON_KLAVIYO_METRIC_NAME = 'JP Aurathon Registration';

export type AurathonKlaviyoSyncInput = {
  name: string;
  email: string;
};

export type AurathonKlaviyoSyncResult = { ok: true } | { ok: false; reason: string };

type KlaviyoConfig = {
  privateKey: string;
  listId: string;
  metricName: string;
};

type KlaviyoIdResult = { ok: true; profileId: string } | { ok: false; reason: string };

function getConfig(): KlaviyoConfig | null {
  // 同账号：复用现有 AURA Tour 的 private key，不新增 env。
  const privateKey = process.env.AURA_TOUR_KLAVIYO_PRIVATE_KEY;
  if (!privateKey) return null;
  return {
    privateKey,
    listId: AURATHON_KLAVIYO_LIST_ID,
    metricName: AURATHON_KLAVIYO_METRIC_NAME
  };
}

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

function splitName(name: string): { firstName: string; lastName: string } {
  const parts = name.trim().split(/\s+/);
  const [firstName = '', ...rest] = parts;
  return { firstName, lastName: rest.join(' ') };
}

/** 同一邮箱只发一次事件，避免网络重试触发重复邮件。 */
function uniqueId(email: string): string {
  return createHash('sha256').update(email.trim().toLowerCase()).digest('hex');
}

async function upsertProfile(config: KlaviyoConfig, email: string, name: string, fetchImpl: typeof fetch): Promise<KlaviyoIdResult> {
  const { firstName, lastName } = splitName(name);
  try {
    const response = await fetchImpl(`${KLAVIYO_API_BASE}/profiles`, {
      method: 'POST',
      headers: headers(config, 'application/json'),
      body: JSON.stringify({
        data: {
          type: 'profile',
          attributes: {
            email,
            first_name: firstName,
            last_name: lastName,
            properties: { name: name.trim() }
          }
        }
      }),
      signal: signal()
    });

    const body = (await response.json().catch(() => null)) as { data?: { id?: string }; errors?: Array<{ meta?: { duplicate_profile_id?: string } }> } | null;

    if (response.ok && body?.data?.id) return { ok: true, profileId: body.data.id };
    if (response.status === 409) {
      const profileId = body?.errors?.[0]?.meta?.duplicate_profile_id;
      if (profileId) return { ok: true, profileId };
    }
    return { ok: false, reason: `profile status ${response.status}` };
  } catch (error) {
    return { ok: false, reason: (error as Error).message };
  }
}

async function addProfileToList(config: KlaviyoConfig, profileId: string, fetchImpl: typeof fetch): Promise<AurathonKlaviyoSyncResult> {
  try {
    const response = await fetchImpl(`${KLAVIYO_API_BASE}/lists/${encodeURIComponent(config.listId)}/relationships/profiles`, {
      method: 'POST',
      headers: headers(config, 'application/vnd.api+json'),
      body: JSON.stringify({ data: [{ type: 'profile', id: profileId }] }),
      signal: signal()
    });
    if (!response.ok) return { ok: false, reason: `list status ${response.status}` };
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: (error as Error).message };
  }
}

async function sendRegistrationEvent(config: KlaviyoConfig, email: string, name: string, fetchImpl: typeof fetch): Promise<AurathonKlaviyoSyncResult> {
  try {
    const response = await fetchImpl(`${KLAVIYO_API_BASE}/events`, {
      method: 'POST',
      headers: headers(config, 'application/json'),
      body: JSON.stringify({
        data: {
          type: 'event',
          attributes: {
            metric: { data: { type: 'metric', attributes: { name: config.metricName } } },
            profile: { data: { type: 'profile', attributes: { email } } },
            properties: { name: name.trim() },
            unique_id: uniqueId(email)
          }
        }
      }),
      signal: signal()
    });
    if (!response.ok) return { ok: false, reason: `event status ${response.status}` };
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: (error as Error).message };
  }
}

export async function syncAurathonApplicant(input: AurathonKlaviyoSyncInput, fetchImpl: typeof fetch = fetch): Promise<AurathonKlaviyoSyncResult> {
  const config = getConfig();
  if (!config) return { ok: false, reason: 'klaviyo config missing' };

  const email = input.email.trim();
  const name = input.name.trim();
  if (!email || !name) return { ok: false, reason: 'name/email required' };

  const profile = await upsertProfile(config, email, name, fetchImpl);
  if (!profile.ok) return profile;

  const listed = await addProfileToList(config, profile.profileId, fetchImpl);
  if (!listed.ok) return listed;

  return sendRegistrationEvent(config, email, name, fetchImpl);
}
