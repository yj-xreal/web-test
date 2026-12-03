// 报名表单提交：固定字段独立存储、其余透传到 extraFields、文件只传 objectKey。
import { FORM_SUBMISSION_URL, UPLOAD_FIELD_KEY } from '@/lib/upload/constants';

export const APPLICATION_FORM_KEY = 'jp-aurathon';
export const APPLICATION_FORM_NAME = 'XREAL AURATHON 応募フォーム';

/** 与 `HackathonApplication` 的 `FormValues` 结构兼容（字面量联合可宽化为 string）。 */
export type ApplicationFormValues = {
  representativeName: string;
  email: string;
  emailConfirm: string;
  prefecture: string;
  addressLine: string;
  building: string;
  activityTypes: readonly string[];
  applicationMode: string;
  teamName: string;
  teamSize: string;
  teamMembers: string;
  showcaseAttendance: string;
  usedXreal: string;
  productNames: string;
  developmentAreas: readonly string[];
  experienceLevels: readonly string[];
  projectName: string;
  projectOverview: string;
  projectChallenge: string;
  projectStage: string;
  videoUrl?: string;
  githubUrl?: string;
};

export type UploadedAttachment = {
  objectKey: string;
  name: string;
  size: number;
  contentType: string;
  fieldKey?: string;
};

export type FileUrlEntry = {
  fieldKey: string;
  url: string;
  fileName: string;
  size: number;
  contentType: string;
};

export type SubmissionPayload = {
  formKey: string;
  formName: string;
  /** 固定列：姓名、邮箱（电话表单未采集，暂不提交）。 */
  name: string;
  email: string;
  fileUrls: FileUrlEntry[];
  extraFields: Record<string, unknown>;
  /** extraFields 的展示名，供后端报表/后台列头使用。 */
  fieldLabels: Record<string, string>;
  dedupeKeys: string[];
  lang: string;
  sourceUrl: string;
};

/** extraFields key → 后台展示名（日文，与表单/报表标签一致）。 */
export const EXTRA_FIELD_LABELS: Record<string, string> = {
  country: '国',
  region: '都道府県',
  city: '市区町村',
  address: '住所（市区町村・町名・番地／建物名）',
  activityTypes: '現在のご自身について',
  applicationMode: '応募形態',
  teamName: 'チーム名',
  teamSize: 'チーム人数（代表者を含む）',
  teamMembers: 'チームメンバー情報',
  showcaseAttendance: '東京都内で開催予定のFINAL SHOWCASE（成果発表会）に、現地参加できますか？',
  usedXreal: 'XREAL製品を使用したことがありますか？',
  productNames: '使用したことのあるXREAL製品名',
  developmentAreas: 'これまでに経験のある開発分野',
  experienceLevels: 'これまでの開発経験に最も近いもの',
  projectName: 'プロジェクト名（仮称可）',
  projectOverview: 'プロジェクトの概要',
  projectChallenge: 'このプロジェクトで取り組みたいこと',
  projectStage: 'プロジェクトの現在の状況',
  videoUrl: '動画URL',
  githubUrl: 'GitHub URL'
};

export type SubmitError = 'rate_limited' | 'invalid' | 'too_large' | 'network' | 'server';

/** 后端约定：响应内层 data.statusCode 200=CREATED（新建，可触发 Klaviyo），201=UPDATED（更新，不触发）。 */
export type SubmitOutcome = { ok: true; isNew: boolean; duplicated: boolean } | { ok: false; error: SubmitError };

export function buildSubmissionPayload(form: ApplicationFormValues, attachments: UploadedAttachment[], sourceUrl: string): SubmissionPayload {
  // 团队信息仅在团队应募时提交；切回个人后不应带上残留的团队字段。
  const isTeam = form.applicationMode === 'team';
  return {
    formKey: APPLICATION_FORM_KEY,
    formName: APPLICATION_FORM_NAME,
    name: form.representativeName.trim(),
    email: form.email.trim(),
    fileUrls: attachments.map(attachment => ({
      fieldKey: attachment.fieldKey ?? UPLOAD_FIELD_KEY,
      url: attachment.objectKey,
      fileName: attachment.name,
      size: attachment.size,
      contentType: attachment.contentType
    })),
    extraFields: {
      country: 'JP',
      region: form.prefecture,
      city: '',
      address: [form.addressLine.trim(), form.building.trim()].filter(Boolean).join(' '),
      activityTypes: form.activityTypes,
      applicationMode: form.applicationMode,
      teamName: isTeam ? form.teamName : '',
      teamSize: isTeam ? form.teamSize : '',
      teamMembers: isTeam ? form.teamMembers : '',
      showcaseAttendance: form.showcaseAttendance,
      usedXreal: form.usedXreal,
      productNames: form.productNames,
      developmentAreas: form.developmentAreas,
      experienceLevels: form.experienceLevels,
      projectName: form.projectName,
      projectOverview: form.projectOverview,
      projectChallenge: form.projectChallenge,
      projectStage: form.projectStage,
      videoUrl: form.videoUrl ?? '',
      githubUrl: form.githubUrl ?? ''
    },
    fieldLabels: EXTRA_FIELD_LABELS,
    dedupeKeys: ['email'],
    lang: 'ja',
    sourceUrl
  };
}

export async function submitApplication(payload: SubmissionPayload): Promise<SubmitOutcome> {
  let response: Response;
  try {
    response = await fetch(FORM_SUBMISSION_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  } catch {
    return { ok: false, error: 'network' };
  }

  if (response.status === 429) return { ok: false, error: 'rate_limited' };
  if (response.status === 413) return { ok: false, error: 'too_large' };
  if (response.status >= 500) return { ok: false, error: 'server' };
  if (!response.ok) return { ok: false, error: 'invalid' };

  try {
    const json = (await response.json()) as {
      code?: number;
      success?: boolean;
      data?: { id?: number; status?: string; statusCode?: number; duplicated?: boolean };
    };
    if (json.code === 429) return { ok: false, error: 'rate_limited' };
    if ((json.code === 200 || json.code === 201) && json.success !== false) {
      const statusCode = json.data?.statusCode;
      const isNew =
        typeof statusCode === 'number' ? statusCode === 200 : json.data?.status === 'CREATED' || (json.code === 200 && json.data?.duplicated !== true);
      return { ok: true, isNew, duplicated: !isNew };
    }
    return { ok: false, error: 'invalid' };
  } catch {
    return { ok: false, error: 'network' };
  }
}
