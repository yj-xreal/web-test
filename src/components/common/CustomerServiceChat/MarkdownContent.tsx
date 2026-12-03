// CustomerServiceChat 专用：AI 回复 markdown 渲染组件
// 用 react-markdown（React 元素渲染，天然免疫 XSS，无需手动转义）+ remark-gfm（表格/删除线/任务列表）。

'use client';

import { type Components } from 'react-markdown';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

// 归一化非标准 md：后端列表符后常缺空格（-握稳 / 1.拆卸）。
// CommonMark 规定 - 和 1. 后必须跟空格才是列表项，否则按普通文本渲染、- 不变圆点。
// 只动行首，且排除易误伤形态：--- 分隔线、-5 负数、1.5 小数、2024. 年份。
// 后端回复常带 <br> 换行标签：react-markdown 不解析原始 HTML，会按字面显示，统一转为 \n。
function normalizeMarkdown(text: string): string {
  return text
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/(^|\n)-(?=[^\s\d-])/g, '$1- ')
    .replace(/(^|\n)(\d{1,3})\.(?=[^\s\d])/g, '$1$2. ');
}

// 链接统一新窗口打开
const components: Components = {
  a: props => <a {...props} target="_blank" rel="noopener noreferrer" />
};

// ===== 修复中文标点与 * 定界符相邻导致的加粗失效 =====
// CommonMark 侧翼（flanking）规则把全角标点（）、：等算作 Unicode 标点：闭 ** 前是标点、后是文字
// （如 （SN）**以及 / **建议：**您）时右侧翼判定失败，** 按字面渲染到页面。
// 修复：在破坏侧翼的标点旁插入零宽空格（ZWSP，不可见），恢复侧翼判定。仅渲染时处理，原始消息文本不变。
const ZWSP = '\u200B';
// 保护区：代码片段（`...`/围栏）与链接地址 (...)
const PROTECTED_SPAN = /(`+)[\s\S]*?\1|\]\([^)\s]*\)/g;
const STAR_RUN = /\*+/g;
// CommonMark 的 Unicode 标点 = P（标点）+ S（符号）两类
const PUNCT = /[\p{P}\p{S}]/u;
const isWs = (ch: string | undefined) => !ch || /\s/.test(ch);
const isPunct = (ch: string | undefined) => !!ch && PUNCT.test(ch);

// 逐段处理：保护区（代码/链接）原样保留，普通文本段修复 * 定界符侧翼
function fixEmphasisFlanking(text: string): string {
  let result = '';
  let last = 0;
  for (const guard of text.matchAll(PROTECTED_SPAN)) {
    const guardStart = guard.index ?? 0;
    result += fixStarRuns(text.slice(last, guardStart)) + guard[0];
    last = guardStart + guard[0].length;
  }
  return result + fixStarRuns(text.slice(last));
}

// 单段修复：只处理「闭侧翼失败」——run 前是标点、后是文字时 run 前插 ZWSP（报告样例：…（SN）**以及 / **建议：**您）。
// 不处理开侧翼失败（run 后是标点）：中文里 **…**： 收尾后接标点是常态（如 **客服邮箱**：），插 ZWSP 无必要。
// 对字面 *（非配对定界符，如 2*3）同样只插入不可见 ZWSP，解析行为与原生一致；\* 转义跳过。
function fixStarRuns(segment: string): string {
  let result = '';
  let last = 0;
  for (const m of segment.matchAll(STAR_RUN)) {
    const idx = m.index ?? 0;
    const run = m[0];
    const prev = idx > 0 ? segment[idx - 1] : undefined;
    const next = segment[idx + run.length];
    result += segment.slice(last, idx);
    if (prev !== '\\' && isPunct(prev) && !isWs(next) && !isPunct(next)) {
      result += ZWSP + run;
    } else {
      result += run;
    }
    last = idx + run.length;
  }
  return result + segment.slice(last);
}

export default function MarkdownContent({ text }: { text: string }) {
  return (
    <Markdown remarkPlugins={[remarkGfm]} components={components}>
      {fixEmphasisFlanking(normalizeMarkdown(text))}
    </Markdown>
  );
}
