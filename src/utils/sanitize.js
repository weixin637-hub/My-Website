// @ts-check
// Small allow-list HTML sanitizer for the "rich-ish" text fields
// (paragraphs, bold, italics, lists, links). Everything else is unwrapped.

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
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html')
  const container = document.createElement('div')
  container.appendChild(clean(doc.body, document))
  // Drop empty paragraphs left behind by the editor.
  container.querySelectorAll('p').forEach((p) => {
    if (!p.textContent.trim() && !p.querySelector('br')) p.remove()
  })
  return container.innerHTML.trim()
}
