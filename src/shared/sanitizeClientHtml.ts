const ALLOWED_TAGS = new Set([
  'P', 'BR', 'STRONG', 'B', 'EM', 'I', 'U', 'S',
  'H2', 'H3', 'H4', 'UL', 'OL', 'LI', 'BLOCKQUOTE',
  'A', 'IMG', 'DIV', 'SPAN',
]);

const ALLOWED_ALIGN = new Set(['left', 'right', 'center', 'justify']);

function isSafeUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/src/assets/')) return true;
  try {
    const parsed = new URL(trimmed, window.location.origin);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function sanitizeClientHtml(input: string): string {
  if (!input) return '';
  if (!input.includes('<')) {
    return input
      .split('\n\n')
      .map((para) => {
        const escaped = para
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
        return `<p>${escaped}</p>`;
      })
      .join('');
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(input, 'text/html');

  const cleanNode = (node: Node): Node | null => {
    if (node.nodeType === Node.TEXT_NODE) {
      return document.createTextNode(node.textContent ?? '');
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return null;
    }
    const el = node as Element;
    if (!ALLOWED_TAGS.has(el.tagName)) {
      const frag = document.createDocumentFragment();
      el.childNodes.forEach((child) => {
        const cleaned = cleanNode(child);
        if (cleaned) frag.appendChild(cleaned);
      });
      return frag;
    }

    const cleanEl = document.createElement(el.tagName.toLowerCase());

    const rawStyle = el.getAttribute('style') ?? '';
    const alignMatch = rawStyle.match(/text-align\s*:\s*([a-z]+)/i);
    if (alignMatch && ALLOWED_ALIGN.has(alignMatch[1].toLowerCase())) {
      cleanEl.setAttribute('style', `text-align:${alignMatch[1].toLowerCase()}`);
    }

    if (el.tagName === 'A') {
      const href = el.getAttribute('href') ?? '';
      if (isSafeUrl(href)) {
        cleanEl.setAttribute('href', href);
        cleanEl.setAttribute('target', '_blank');
        cleanEl.setAttribute('rel', 'noopener noreferrer nofollow');
      }
    }

    if (el.tagName === 'IMG') {
      const src = el.getAttribute('src') ?? '';
      if (isSafeUrl(src)) {
        cleanEl.setAttribute('src', src);
        cleanEl.setAttribute('alt', el.getAttribute('alt') ?? '');
        cleanEl.setAttribute('class', 'rounded-lg max-w-full my-3');
      } else {
        return null;
      }
    }

    el.childNodes.forEach((child) => {
      const cleaned = cleanNode(child);
      if (cleaned) cleanEl.appendChild(cleaned);
    });

    return cleanEl;
  };

  const container = document.createElement('div');
  doc.body.childNodes.forEach((child) => {
    const cleaned = cleanNode(child);
    if (cleaned) container.appendChild(cleaned);
  });
  return container.innerHTML;
}
