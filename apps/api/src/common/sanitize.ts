import sanitizeHtml from 'sanitize-html';

/**
 * 回答与知识文章允许的 Markdown 渲染结果白名单（规划 §8.4 / §10.5）。
 * 禁止图片、内嵌 HTML、脚本、iframe、表格；h2 供知识文章小节使用，前端为其加锚点。
 */
const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: ['p', 'br', 'strong', 'em', 'ul', 'ol', 'li', 'blockquote', 'code', 'pre', 'h2', 'h3', 'h4', 'a'],
  allowedAttributes: { a: ['href', 'rel', 'target'] },
  allowedSchemes: ['http', 'https', 'mailto'],
  transformTags: {
    a: (tagName, attribs) => ({
      tagName,
      attribs: {
        ...attribs,
        rel: 'nofollow noopener noreferrer',
        target: '_blank',
      },
    }),
  },
};

export function sanitizeMarkdownHtml(html: string): string {
  return sanitizeHtml(html, OPTIONS);
}
