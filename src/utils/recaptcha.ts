// reCAPTCHA v3（无感、基于得分）前端执行封装：为智能客服工单提交获取一次性 token。
// 脚本统一走官方备用域名 www.recaptcha.net（与后端 SiteVerify 域名口径一致），不依赖 www.google.com。

/** 工单提交固定 action，必须与后端 recaptcha.action 一致，否则后端 403 */
export const RECAPTCHA_ACTION = 'ticket_create';

// 等待脚本就绪的最长时间（ms）：超时即判定不可用，由调用方降级提示，不做无限重试
const SCRIPT_READY_TIMEOUT = 5000;
const SCRIPT_POLL_INTERVAL = 100;
// execute 自身的最长等待（ms）：脚本异常/key 未注册时 execute 可能长期不返回，超时按失败降级，避免按钮无限 loading
const EXECUTE_TIMEOUT = 10000;

// grecaptcha v3 仅声明用到的两个方法（脚本由 next/script 注入，运行时才挂载到 window）
interface Grecaptcha {
  ready(callback: () => void): void;
  execute(siteKey: string, options: { action: string }): Promise<string>;
}

declare global {
  interface Window {
    grecaptcha?: Grecaptcha;
  }
}

/** reCAPTCHA 脚本地址（render 参数携带 site key，通过环境变量注入，不硬编码）；未配置 SITE_KEY 时返回 null */
export function getRecaptchaScriptSrc(): string | null {
  const siteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY;
  if (!siteKey) return null;
  return `https://www.recaptcha.net/recaptcha/api.js?render=${siteKey}`;
}

/** 轮询等待 window.grecaptcha 挂载；脚本加载失败或超时返回 null */
function waitForGrecaptcha(): Promise<Grecaptcha | null> {
  if (window.grecaptcha) return Promise.resolve(window.grecaptcha);
  return new Promise(resolve => {
    const startedAt = Date.now();
    const timer = setInterval(() => {
      if (window.grecaptcha) {
        clearInterval(timer);
        resolve(window.grecaptcha);
        return;
      }
      if (Date.now() - startedAt >= SCRIPT_READY_TIMEOUT) {
        clearInterval(timer);
        resolve(null);
      }
    }, SCRIPT_POLL_INTERVAL);
  });
}

/**
 * 执行 grecaptcha.execute 获取 token（action 固定 ticket_create）。
 * 每次提交（含失败重试）都必须重新调用本函数，不能复用上一次的 token。
 * 脚本未就绪 / execute 抛错 / 超时时 reject，由调用方统一降级为友好提示。
 */
export async function executeRecaptcha(): Promise<string> {
  const siteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY;
  if (!siteKey) throw new Error('reCAPTCHA site key is not configured');
  const grecaptcha = await waitForGrecaptcha();
  if (!grecaptcha) throw new Error('reCAPTCHA script is not available');
  return new Promise<string>((resolve, reject) => {
    // 超时兜底：ready 不回调或 execute 挂起时也能走失败分支，不透出原始异常
    const timer = setTimeout(() => reject(new Error('reCAPTCHA execute timeout')), EXECUTE_TIMEOUT);
    grecaptcha.ready(() => {
      grecaptcha.execute(siteKey, { action: RECAPTCHA_ACTION }).then(
        token => {
          clearTimeout(timer);
          resolve(token);
        },
        error => {
          clearTimeout(timer);
          reject(error);
        }
      );
    });
  });
}
