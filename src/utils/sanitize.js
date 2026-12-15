// @ts-check
// Small allow-list HTML sanitizer for the "rich-ish" text fields
// (paragraphs, bold, italics, lists, links). Everything else is unwrapped.

/**
 * The site's only Trusted Types policy. The Content-Security-Policy
 * (vercel.json) makes the browser refuse plain strings wherever HTML is turned
 * into page elements, so a forgotten `innerHTML = …` elsewhere fails instead
 * of becoming a way to inject scripts. Keep it private to this file: HTML may
 * only reach the page through sanitizedMarkup().
 */
const policy = /** @type {any} */ (globalThis).trustedTypes?.createPolicy('site-sanitizer', {
  createHTML: (/** @type {string} */ html) => html,
})
const trusted = (/** @type {string} */ html) => (policy ? policy.createHTML(html) : html)

/**
 * Parse HTML into a separate, inactive document: nothing in it runs or loads.
 * @param {string} html
 */
export function parseInert(html) {
  return new DOMParser().parseFromString(trusted(`<body>${html}</body>`), 'text/html')
}

const ALLOWED = new Set(['P', 'BR', 'STRONG', 'B', 'EM', 'I', 'UL', 'OL', 'LI', 'A', 'DIV'])

function safeHref(href) {
  if (!href) return null
  const trimmed = href.trim()
  if (/^(https?:|mailto:)/i.test(trimmed)) return trimmed
  return null
}

function clean(node, doc) {
  const out = doc.createDocumentFragment()
  node.childNodes.forEach((child) => {
    if (child.nodeType === Node.TEXT_NODE) {
      out.appendChild(doc.createTextNode(child.textContent))
      return
    }
    if (child.nodeType !== Node.ELEMENT_NODE) return
    const tag = child.tagName
    const inner = clean(child, doc)
    if (!ALLOWED.has(tag)) {
      out.appendChild(inner)
      return
    }
    // Normalise <div> (what contentEditable produces) into <p>.
    const el = doc.createElement(tag === 'DIV' ? 'P' : tag)
    if (tag === 'A') {
      const href = safeHref(child.getAttribute('href'))
      if (!href) {
        out.appendChild(inner)
        return
      }
      el.setAttribute('href', href)
      el.setAttribute('target', '_blank')
      el.setAttribute('rel', 'noopener noreferrer')
    }
    el.appendChild(inner)
    out.appendChild(el)
  })
  return out
}

export function sanitizeHtml(html) {
  if (!html) return ''
  const doc = parseInert(html)
  const container = document.createElement('div')
  container.appendChild(clean(doc.body, document))
  // Drop empty paragraphs left behind by the editor.
  container.querySelectorAll('p').forEach((p) => {
    if (!p.textContent.trim() && !p.querySelector('br')) p.remove()
  })
  return container.innerHTML.trim()
}

/**
 * Sanitised HTML, ready for `innerHTML` / `dangerouslySetInnerHTML`.
 * (sanitizeHtml() returns the same thing as plain text, for saving.)
 * @param {string} html
 */
export function sanitizedMarkup(html) {
  return trusted(sanitizeHtml(html))
}
