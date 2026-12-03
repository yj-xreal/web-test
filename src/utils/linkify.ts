export type LinkifySegment = { type: 'text'; value: string } | { type: 'link'; value: string; href: string };

// URL 前缀；命中的前缀后必须还有内容，例如单独的 "www." 不算链接
const URL_PREFIXES = ['https://', 'http://', 'www.', 'mailto:'] as const;

// RFC 3986 常见 URL 字符（遇到中文/空白即结束）
const URL_CHAR = /[A-Za-z0-9\-._~:/?#[\]@!$&'()*+,;=%]/;
const EMAIL_LOCAL_CHAR = /[A-Za-z0-9._%+-]/;
const EMAIL_DOMAIN_CHAR = /[A-Za-z0-9-]/;
const LETTER = /[A-Za-z]/;

// URL 末尾常见的句子标点，需留在链接外
const TRAILING_PUNCTUATION = new Set(['.', ',', ';', ':', '!', '?', '，', '。', '；', '：', '！', '？', '、']);

type Candidate = { raw: string; kind: 'url' | 'email' };

/** 去掉 URL 末尾不属于链接的标点，返回清理后的 URL 与被剥离的尾串 */
function trimUrl(raw: string): { url: string; trailing: string } {
  let url = raw;
  let trailing = '';

  // 括号包裹的 URL：剥掉不配对的右括号，例如 "(https://x.com/a)"
  while (url.endsWith(')') && (url.match(/\(/g)?.length ?? 0) < (url.match(/\)/g)?.length ?? 0)) {
    url = url.slice(0, -1);
    trailing = `)${trailing}`;
  }

  let end = url.length;
  while (end > 0 && TRAILING_PUNCTUATION.has(url[end - 1])) {
    end -= 1;
  }

  if (end < url.length) {
    trailing = url.slice(end) + trailing;
    url = url.slice(0, end);
  }

  return { url, trailing };
}

/** 从 start 开始尝试匹配 http(s)/www./mailto: URL */
function matchUrl(text: string, start: number): string | null {
  const prefix = URL_PREFIXES.find(item => text.startsWith(item, start));
  if (!prefix) return null;

  let end = start + prefix.length;
  while (end < text.length && URL_CHAR.test(text[end])) {
    end += 1;
  }

  return end > start + prefix.length ? text.slice(start, end) : null;
}

/** 从 start 开始尝试匹配裸邮箱 */
function matchEmail(text: string, start: number): string | null {
  // 避免从单词/邮箱中间开始重复扫描
  if (start > 0 && (EMAIL_LOCAL_CHAR.test(text[start - 1]) || text[start - 1] === '@')) {
    return null;
  }

  let index = start;
  while (index < text.length && EMAIL_LOCAL_CHAR.test(text[index])) {
    index += 1;
  }

  if (index === start || text[index] !== '@') return null;

  index += 1;
  const labels: string[] = [];

  while (index < text.length) {
    const labelStart = index;
    while (index < text.length && EMAIL_DOMAIN_CHAR.test(text[index])) {
      index += 1;
    }

    if (index === labelStart) break;
    labels.push(text.slice(labelStart, index));

    if (text[index] !== '.' || index + 1 >= text.length || !EMAIL_DOMAIN_CHAR.test(text[index + 1])) {
      break;
    }
    index += 1;
  }

  if (labels.length < 2) return null;

  const tld = labels.at(-1);
  if (!tld || tld.length < 2 || ![...tld].every(char => LETTER.test(char))) {
    return null;
  }

  return text.slice(start, index);
}

function matchCandidate(text: string, start: number): Candidate | null {
  const url = matchUrl(text, start);
  if (url) return { raw: url, kind: 'url' };

  const email = matchEmail(text, start);
  if (email) return { raw: email, kind: 'email' };

  return null;
}

/** 根据候选类型生成链接片段：mailto 只进 href，www 补协议，裸邮箱补 mailto */
function toLinkSegment(url: string, kind: Candidate['kind']): LinkifySegment {
  let value = url;
  let href = url.startsWith('www.') ? `https://${url}` : url;

  if (kind === 'email') {
    href = `mailto:${url}`;
  } else if (url.startsWith('mailto:')) {
    value = url.slice('mailto:'.length);
  }

  return { type: 'link', value, href };
}

/**
 * 把纯文本切成「文本 / 链接」片段。
 * 只识别裸 URL 和邮箱，不解析 HTML/Markdown，链接以外的内容原样保留。
 * 使用线性扫描而不是正则，避免回溯导致的 ReDoS 风险。
 */
export function splitLinks(text: string): LinkifySegment[] {
  if (!text) return [];

  const segments: LinkifySegment[] = [];
  let lastIndex = 0;
  let index = 0;

  while (index < text.length) {
    const candidate = matchCandidate(text, index);
    if (!candidate) {
      index += 1;
      continue;
    }

    const { url, trailing } = trimUrl(candidate.raw);

    if (index > lastIndex) {
      segments.push({ type: 'text', value: text.slice(lastIndex, index) });
    }

    segments.push(toLinkSegment(url, candidate.kind));

    if (trailing) {
      segments.push({ type: 'text', value: trailing });
    }

    index += candidate.raw.length;
    lastIndex = index;
  }

  if (lastIndex < text.length) {
    segments.push({ type: 'text', value: text.slice(lastIndex) });
  }

  return segments;
}
