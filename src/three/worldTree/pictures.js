import * as THREE from 'three'
import { canvasSize, drawPlanet } from '../../components/home/planetArt'

/* The world tree's small painted pictures: its stars, planets and goals. */

/** @param {HTMLCanvasElement} canvas */
function toTexture(canvas) {
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

/** A four-pointed star with a soft centre. */
export function starTexture(size = 128) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  const m = size / 2
  const glow = ctx.createRadialGradient(m, m, 0, m, m, m * 0.5)
  glow.addColorStop(0, 'rgba(255,255,255,1)')
  glow.addColorStop(0.25, 'rgba(255,255,255,0.55)')
  glow.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, size, size)
  ctx.fillStyle = '#fff'
  for (const [length, waist, turn] of [
    [m, 5, 0],
    [m * 0.4, 4, Math.PI / 4],
  ]) {
    ctx.beginPath()
    for (let k = 0; k < 8; k++) {
      const a = turn + (k * Math.PI) / 4
      const d = k % 2 ? waist : length
      ctx.lineTo(m + Math.sin(a) * d, m - Math.cos(a) * d)
    }
    ctx.fill()
  }
  return toTexture(canvas)
}

/**
 * One of the realistic planets, with its picture's size in planet widths (there's
 * room round it for the glow, and Saturn's rings).
 * @param {import('../../components/home/planetArt').PlanetKind} kind
 * @param {number} pixels  Its width.
 */
export function planetTexture(kind, pixels) {
  const canvas = document.createElement('canvas')
  drawPlanet(canvas, kind, pixels)
  const box = canvasSize(kind, pixels)
  return { texture: toTexture(canvas), width: box.width / pixels, height: box.height / pixels }
}

/** A goal not reached yet: a dotted outline with the night inside. */
export function goalTexture() {
  const canvas = document.createElement('canvas')
  const size = 180
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  ctx.translate(size / 2, size / 2)
  ctx.beginPath()
  ctx.arc(0, 0, size / 2.8, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(8,11,21,0.82)'
  ctx.fill()
  ctx.setLineDash([11, 11.44])
  ctx.lineWidth = 5
  ctx.strokeStyle = '#f2bd5c'
  ctx.stroke()
  return { texture: toTexture(canvas), width: 1.4, height: 1.4 }
}
