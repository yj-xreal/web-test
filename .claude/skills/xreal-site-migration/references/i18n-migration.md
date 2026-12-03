# i18n Migration

## 逐字一致

迁移后的每个语言文案必须与源项目逐字一致，包括标点、空格、大小写、换行、HTML 标签和空字符串。禁止自行翻译、意译、润色、简化或修改大小写。

源项目语言到目标文件的映射（按 xreal-site 实际存在的语言文件为准）：

| 源项目语言 | 目标文件 |
| --- | --- |
| English | `messages/en.json` |
| 简体中文 | `messages/zh.json` |
| 日本語 | `messages/ja.json` |
| 한국어 | `messages/ko.json` |
| ภาษาไทย | `messages/th.json` |
| Deutsch | `messages/de.json` |
| Français | `messages/fr.json` |
| Italiano | `messages/it.json` |

源项目语言不在上表时，先确认 xreal-site 对应的语言文件再写入；源项目没有的语言不在本次迁移范围内新增内容，但已存在的语言文件 key 集合必须保持同步。

## Key 与标签

为源项目每条文案建立旧 key → 新 key 映射，不得遗漏。按 xreal-site namespace 和 snake_case 命名，但保留原文内容。`<br/>`、`<br></br>`、`<span>`、`<a>` 等标签结构必须保留在翻译值中，并在组件中使用 `dangerouslySetInnerHTML={{ __html: t('key') }}` 渲染。

每个目标语言文件都要同步写入已有语言；源项目为空的内容仍写成 `""`。`meta_title` 和 `meta_description` 也必须迁移并校对。

## 校验

对每个语言执行 key 数量、key 集合和文案内容 diff。重点检查标签、换行、空格、标点和空值；不能用英文 fallback 掩盖源项目已有的其他语言文案。
