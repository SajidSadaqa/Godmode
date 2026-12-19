// Orthographic front surface of a softly lobed, inflated volume. Shade once
// per material, then share the pixels between all the desks. The letters are
// real selectable HTML over the glass, including on displays without WebGL.
const plates = new Map()
const gauss = (t) => Math.exp(-t * t)
const pow = (t) => t * t
function geometry(c, kind) {
  const w = (c.width = 576),
    h = (c.height = 196),
    ctx = c.getContext('2d')
  const image = ctx.createImageData(w, h),
    pixels = image.data
  const tint = kind === 'claude' ? [255, 165, 80] : kind === 'danger' ? [255, 97, 78] : [90, 212, 255]
  const one = Array.from({ length: w }, (_, i) => {
    const x = (2 * (i + 0.5)) / w - 1
    const lobes = 0.823 + 0.118 * gauss((x + 0.28) * 3.66) + 0.105 * gauss((x - 0.42) * 5.7)
    const top = -Math.sqrt(Math.max(0, 1 - x ** 6)) * lobes
    const bottom = Math.sqrt(Math.max(0, 1 - x ** 6)) * (0.885 + 0.074 * gauss((x - 0.07) * 3.7))
    return [top, bottom]
  })
  for (let i = 1; i < w - 1; i++) {
    const [up, dn] = one[i],
      x = (2 * i) / w - 1
    const rise = one[i + 1][0] - one[i - 1][0],
      fall = one[i + 1][1] - one[i - 1][1]
    for (let j = 0; j < h; j++) {
      const y = (2 * (j + 0.5)) / h - 1,
        u = (y - up) / (dn - up)
      if (u <= 0 || u >= 1) continue
      const v = u * 2 - 1,
        f = Math.max(0, (1 - x ** 6) * (1 - v * v)),
        z = Math.sqrt(f)
      const sx =
        (3 * x ** 5 * h) / w - (v * (1 - x ** 6) * h * 0.5 * ((1 - u) * rise + u * fall)) / (dn - up)
      const sy = (2 * v * (1 - x ** 6)) / (dn - up)
      const scale = 1 / Math.hypot(sx, sy, z),
        nx = sx * scale,
        ny = sy * scale,
        nz = z * scale
      const rim = (1 - nz) ** 1.5,
        edge = (1 - z) ** 3.1
      const topLight =
        gauss((ny + 0.865) * 13) * gauss((nx + 0.155) * 3.3) * (0.46 + 0.54 * gauss((x + 0.39) * 3))
      const sweep = gauss((ny + 0.677) * 21) * gauss((nx + 0.36) * 5.7)
      const white = 185 * topLight + 142 * sweep + 41 * gauss((nx - 0.9) * 17) * gauss((ny + 0.08) * 3.7)
      const gleam = gauss((ny - 0.82) * 19) * gauss((nx - 0.06) * 2.54) * 0.69
      const scattered =
        0.065 + 0.138 * pow(1 - nz) + 0.11 * gauss((v + 0.67) * 3.8) + 0.052 * gauss((x + 0.55) * 2)
      const hot = 0.42 * rim + 0.34 * edge + gleam + scattered
      const index = (j * w + i) * 4
      pixels[index] = 4 + hot * tint[0] + white + rim * 28
      pixels[index + 1] = 11 + hot * tint[1] + white
      pixels[index + 2] = 23 + hot * tint[2] + white
      pixels[index + 3] = Math.min(1, f * 59) * (238 + 17 * (1 - z))
    }
  }
  ctx.putImageData(image, 0, 0)
}
export function glass(canvas, kind) {
  if (!canvas) return
  if (!plates.has(kind)) {
    const tile = document.createElement('canvas')
    geometry(tile, kind)
    plates.set(kind, tile)
  }
  const source = plates.get(kind)
  const size = canvas.parentElement?.classList.contains('miniCloud') ? 0.5 : 1
  canvas.width = source.width * size
  canvas.height = source.height * size
  canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height)
}
