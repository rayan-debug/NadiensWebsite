import 'server-only';
import sanitizeHtml from 'sanitize-html';

const VIDEO_HOSTS = ['www.youtube-nocookie.com', 'www.youtube.com', 'youtube.com', 'player.vimeo.com'];

/**
 * Everything the rich-text editor produces goes through this before it is stored.
 * Scripts, inline event handlers, styles and unknown iframes are removed.
 */
export function sanitizeRichText(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: [
      'h2', 'h3', 'h4', 'p', 'br', 'hr', 'strong', 'b', 'em', 'i', 'u', 's', 'sup', 'sub', 'mark', 'code',
      'blockquote', 'ul', 'ol', 'li', 'a', 'img', 'figure', 'figcaption',
      'table', 'thead', 'tbody', 'tr', 'th', 'td', 'colgroup', 'col', 'iframe', 'div',
    ],
    allowedAttributes: {
      a: ['href', 'title', 'target', 'rel'],
      img: ['src', 'alt', 'title', 'width', 'height', 'loading'],
      iframe: ['src', 'width', 'height', 'allowfullscreen', 'allow', 'title'],
      th: ['colspan', 'rowspan'],
      td: ['colspan', 'rowspan'],
      col: ['span'],
      div: ['data-youtube-video'],
      p: ['class'],
    },
    allowedClasses: { p: ['lead', 'callout'] },
    allowedSchemes: ['https', 'http', 'mailto', 'tel'],
    allowedSchemesByTag: { img: ['https', 'http'] },
    allowProtocolRelative: false,
    allowedIframeHostnames: VIDEO_HOSTS,
    transformTags: {
      a: (tagName, attribs) => {
        const external = /^https?:\/\//.test(attribs.href ?? '');
        return { tagName, attribs: external ? { ...attribs, target: '_blank', rel: 'noopener noreferrer' } : attribs };
      },
      img: (tagName, attribs) => ({ tagName, attribs: { ...attribs, loading: 'lazy' } }),
    },
    exclusiveFilter: (frame) => frame.tag === 'img' && !frame.attribs.src,
  }).replace(/src="\/media\//g, 'src="/media/');
}

/** Relative /media/ URLs are allowed in images; sanitize-html only checks absolute schemes. */
export function sanitizeWithLocalMedia(html: string): string {
  // sanitize-html keeps relative URLs by default, so local media survive.
  return sanitizeRichText(html);
}

export function plain(s: unknown, max = 500): string {
  return String(s ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
}
