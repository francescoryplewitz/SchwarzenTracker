// Pure geometry helpers for the tracker rings and charts

const NICE_FACTORS = [1, 2, 2.5, 5, 10]

// Strips float noise such as 0.30000000000000004
const clean = value => Number.parseFloat(value.toPrecision(12))

const niceStep = (span, count) => {
  const raw = span / count
  const magnitude = 10 ** Math.floor(Math.log10(raw))
  return NICE_FACTORS.find(factor => factor * magnitude >= raw) * magnitude
}

// Round axis ticks that enclose min..max, always at least two
export function niceTicks (min, max, count = 4) {
  const step = niceStep(max - min || Math.abs(max) || 1, count)
  const start = Math.floor(min / step) * step
  const end = Math.max(Math.ceil(max / step) * step, start + step)
  const ticks = []
  for (let index = 0; start + index * step <= end + step / 2; index++) {
    ticks.push(clean(start + index * step))
  }
  return ticks
}

export const scaleLinear = (value, [domainStart, domainEnd], [rangeStart, rangeEnd]) =>
  rangeStart + (value - domainStart) / (domainEnd - domainStart) * (rangeEnd - rangeStart)

export const linePath = points => points
  .map((point, index) => `${index === 0 ? 'M' : 'L'}${clean(point.x)},${clean(point.y)}`)
  .join(' ')

// Show at most maxLabels x labels, always including the first one
export const labelStep = (count, maxLabels = 6) => Math.ceil(count / maxLabels)

// Dash offset of a progress ring: full ring at remaining >= total, empty at 0
export const ringDashOffset = (remaining, total, radius) => {
  const circumference = 2 * Math.PI * radius
  return clean(circumference * (1 - Math.min(1, Math.max(0, remaining / total))))
}

export const ringCircumference = radius => clean(2 * Math.PI * radius)

// Pads the minutes so the timer always reads mm:ss (formatDuration yields m:ss)
export const padDuration = text => text.padStart(5, '0')

// Keeps a tooltip inside the chart: anchor left near the start, right near the end
export const tooltipAnchor = (ratio) => {
  if (ratio < 0.25) {
    return 'start'
  }
  return ratio > 0.75 ? 'end' : 'center'
}
