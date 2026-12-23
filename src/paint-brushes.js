const TAU = Math.PI * 2

function dot(context, x, y, radius) {
  context.beginPath()
  context.arc(x, y, Math.max(0.2, radius), 0, TAU)
  context.fill()
}

export function brushOpacity({ tool, variant, opacity }) {
  if (opacity != null) return opacity
  if (tool === 'marker') return 0.45
  if (variant === 'watercolor' || variant === 'watercolour') return 0.53
  return 1
}

export function brushSpacing({ tool, variant, size }) {
  if (tool === 'mixer') return Math.max(3, size * 0.25)
  if (tool === 'spray') return Math.max(2, size * 0.31)
  return Math.max(0.5, size * 0.12)
}

function grain(context, point, size, random, chalk) {
  const dots = Math.max(4, Math.min(90, Math.ceil(size * (chalk ? 2 : 1.4))))
  const grainSize = chalk ? 0.85 : 1.25
  for (let i = 0; i < dots; i++) {
    const angle = random() * TAU
    const distance = Math.sqrt(random()) * size / 2
    context.globalAlpha = chalk ? 0.1 + 0.45 * random() : 0.35 + 0.65 * random()
    dot(
      context,
      point.x + distance * Math.cos(angle),
      point.y + distance * Math.sin(angle),
      grainSize * (random() + 0.28),
    )
  }
}

function softDot(context, point, size, color, strength) {
  const radius = size / 2
  const gradient = context.createRadialGradient(point.x, point.y, 0, point.x, point.y, radius)
  gradient.addColorStop(0, color)
  gradient.addColorStop(1, 'transparent')
  context.fillStyle = gradient
  context.globalAlpha = strength
  dot(context, point.x, point.y, radius)
}

function drawSpray(context, point, { size, color, variant }, image, random) {
  const angle = random() * TAU
  const distance = Math.sqrt(random()) * size / 2
  const x = point.x + Math.cos(angle) * distance
  const y = point.y + Math.sin(angle) * distance
  if (image) {
    const width = image.naturalWidth || image.width
    const height = image.naturalHeight || image.height
    const scale = (0.7 + random() * 0.35) * Math.max(0.6, Math.sqrt(size / 8))
    context.translate(x, y)
    context.rotate((random() - 0.5) * 0.9)
    context.drawImage(image, -width * scale / 2, -height * scale / 2, width * scale, height * scale)
    return
  }
  if (variant === 'bubble' || variant === 'bubbles') {
    const radius = size * (0.1 + 0.24 * random())
    const gradient = context.createRadialGradient(x - radius / 3, y - radius / 3, 0, x, y, radius)
    gradient.addColorStop(0, '#ffffff')
    gradient.addColorStop(0.55, color)
    gradient.addColorStop(1, 'transparent')
    context.fillStyle = gradient
    dot(context, x, y, radius)
    return
  }
  grain(context, point, size, random, true)
}

const realisticEffects = ['wet', 'dry', 'tube', 'watercolor', 'airbrush', 'flat', 'roller', 'oil']

export function drawBrushDab(context, point, options, image, random, step) {
  const { tool, color, size, variant, mode } = options
  context.save()
  context.fillStyle = color
  if (tool === 'eraser') {
    if (variant === 'square') context.fillRect(point.x - size / 2, point.y - size / 2, size, size)
    else dot(context, point.x, point.y, size / 2)
  } else if (tool === 'chalk' || tool === 'crayon') {
    grain(context, point, size, random, tool === 'chalk')
  } else if (tool === 'spray') {
    drawSpray(context, point, options, image, random)
  } else if (tool === 'brush' || tool === 'paint') {
    const effect = variant === 'freehand' || variant === 'realistic'
      ? realisticEffects[(options.effectIndex || 0) % realisticEffects.length]
      : variant
    if (effect === 'airbrush' || effect === 'watercolor' || effect === 'watercolour') {
      softDot(context, point, size, color, effect === 'airbrush' ? 0.2 : 0.38)
    } else if (effect === 'dry') {
      grain(context, point, size, random, false)
    } else if (effect === 'tube' || effect === 'oil') {
      const radius = size / 2
      context.translate(point.x, point.y)
      const gradient = context.createLinearGradient(0, -radius, 0, radius)
      gradient.addColorStop(0, color)
      gradient.addColorStop(0.48, '#ffffff66')
      gradient.addColorStop(0.8, color)
      gradient.addColorStop(1, '#00000055')
      dot(context, 0, 0, radius)
      context.fillStyle = gradient
      dot(context, 0, 0, radius)
    } else if (effect === 'flat' || effect === 'roller') {
      context.translate(point.x, point.y)
      context.rotate(effect === 'flat' ? -0.45 : 0)
      context.fillRect(-size * 0.5, -size * 0.24, size, size * 0.48)
    } else {
      dot(context, point.x, point.y, size / 2)
    }
  } else {
    dot(context, point.x, point.y, size / 2)
  }
  context.restore()
}
