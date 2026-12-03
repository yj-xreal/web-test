import { cmsClient } from './cmsClient';
import { draftMode } from 'next/headers';

export interface UserChannelsData {
  qrcodeUrl: string;
  wechatBrowserGuideText: string;
  externalBrowserGuideText: string;
  overseasRedirectUrl: string;
}

export async function getUserChannelsData(): Promise<UserChannelsData | null> {
  const { isEnabled: isDraftMode } = await draftMode();
  try {
    const single = cmsClient.single('/api/user-channels-page');
    const res = await single.find({
      status: isDraftMode ? 'draft' : 'published',
      populate: {
        wechat_QrCode: { populate: '*' }
      }
    });

    const data = res.data as Record<string, unknown> | null;
    if (!data) return null;

    return {
      qrcodeUrl: ((data.wechat_QrCode as Record<string, unknown> | null)?.url as string) ?? '',
      wechatBrowserGuideText: (data.wechatBrowser_wechat_Guide_Text as string) ?? '',
      externalBrowserGuideText: (data.externalBrowser_wechat_Guide_Text as string) ?? '',
      overseasRedirectUrl: (data.overseas_Redirect_Url as string) ?? ''
    };
  } catch (error: unknown) {
    const err = error as { response?: { status?: number } };
    if (err?.response?.status === 404) {
      console.warn('[CMS] user-channels-page not found (404).');
      return null;
    }
    console.error('[CMS ERROR] getUserChannelsData()', error);
    return null;
  }
}
