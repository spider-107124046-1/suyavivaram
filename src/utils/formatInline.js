/**
 * formatInline — converts a subset of inline HTML tags within a raw string
 * into actual HTML markup, suitable for use with dangerouslySetInnerHTML.
 *
 * Supported tags:
 *   <b>…</b>   → <strong>…</strong>
 *   <i>…</i>   → <em>…</em>
 *   <u>…</u>   → <u>…</u>
 *   <s>…</s>   → <s>…</s>
 *   <a href="…">…</a> → <a href="…" target="_blank" rel="noopener noreferrer">…</a>
 *   \n          → <br />
 *
 * HTML entities (e.g. &lt; &gt; &amp; &nbsp; &quot; &#39;) are passed through
 * verbatim — the browser's HTML parser decodes them automatically when the
 * result is used with dangerouslySetInnerHTML.
 *
 * @param {string} text - Raw text possibly containing inline tags
 * @returns {string} HTML string safe for dangerouslySetInnerHTML
 */
export function formatInline(text) {
  if (!text) return '';
  return text
    .replace(/<b>/gi, '<strong>')
    .replace(/<\/b>/gi, '</strong>')
    .replace(/<i>/gi, '<em>')
    .replace(/<\/i>/gi, '</em>')
    .replace(/<u>/gi, '<u>')
    .replace(/<\/u>/gi, '</u>')
    .replace(/<s>/gi, '<s>')
    .replace(/<\/s>/gi, '</s>')
    // Hyperlinks — open in new tab, safe rel, supporting single/double quotes and extra attributes
    .replace(
      /<a\b([^>]*)>([\s\S]*?)<\/a>/gi,
      (match, attrs, content) => {
        const hrefMatch = attrs.match(/href=(["'])(.*?)\1/i) || attrs.match(/href=([^\s>]+)/i);
        const href = hrefMatch ? (hrefMatch[2] || hrefMatch[1]) : '#';
        return `<a href="${href}" target="_blank" rel="noopener noreferrer" style="color:inherit;text-decoration:underline;">${content}</a>`;
      }
    )
    .replace(/\n/g, '<br />');
}
