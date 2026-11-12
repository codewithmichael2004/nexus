/** Composites a subtle NEXUS watermark onto a canvas capture and downloads it. */
export async function saveScreenshot(dataUrl: string, location: string) {
  const img = await loadImage(dataUrl)
  const canvas = document.createElement('canvas')
  canvas.width = img.width
  canvas.height = img.height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D canvas unavailable')
  ctx.drawImage(img, 0, 0)

  const scale = Math.max(1, canvas.width / 1600)
  const pad = 28 * scale
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.5)'
  ctx.shadowBlur = 12 * scale
  ctx.fillStyle = 'rgba(255,255,255,0.92)'
  ctx.font = `600 ${22 * scale}px "Space Grotesk", system-ui, sans-serif`
  ctx.textBaseline = 'bottom'
  ctx.fillText('N E X U S', pad, canvas.height - pad - 20 * scale)
  ctx.fillStyle = 'rgba(190,205,255,0.8)'
  ctx.font = `400 ${13 * scale}px "Inter", system-ui, sans-serif`
  ctx.fillText(`${location}  ·  ${new Date().toLocaleString()}`, pad, canvas.height - pad)
  ctx.restore()

  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob returned null'))), 'image/png'),
  )
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
  a.href = url
  a.download = `nexus-${location.toLowerCase().replace(/\s+/g, '-')}-${stamp}.png`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Could not decode capture'))
    img.src = src
  })
}
