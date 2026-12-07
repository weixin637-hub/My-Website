// @ts-check
export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024

/** Returns an error message, or null when the file is acceptable. */
export function validateImageFile(file) {
  if (!file) return 'Please choose an image.'
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) return 'Only JPG, PNG or WebP images are allowed.'
  if (file.size > MAX_IMAGE_BYTES) return 'Images must be 5 MB or smaller.'
  return null
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('That image could not be read.'))
    }
    img.src = url
  })
}

/**
 * Resize (and optionally centre-crop to a square) an uploaded image,
 * returning a compressed WebP data URL.
 */
export async function processImage(file, { maxSize = 2000, square = false, quality = 0.85 } = {}) {
  const img = await loadImage(file)
  let sx = 0
  let sy = 0
  let sw = img.naturalWidth
  let sh = img.naturalHeight

  if (square) {
    const side = Math.min(sw, sh)
    sx = (sw - side) / 2
    sy = (sh - side) / 2
    sw = side
    sh = side
  }

  const scale = Math.min(1, maxSize / Math.max(sw, sh))
  const w = Math.round(sw * scale)
  const h = Math.round(sh * scale)

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error("This browser can't process images. Please try a different browser.")
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h)

  let dataUrl = canvas.toDataURL('image/webp', quality)
  // Safari < 14 can't encode WebP and silently returns PNG; fall back to JPEG.
  if (!dataUrl.startsWith('data:image/webp')) dataUrl = canvas.toDataURL('image/jpeg', quality)
  return dataUrl
}
