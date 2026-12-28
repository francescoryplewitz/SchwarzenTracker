// Pure geometry helpers for the charts

// Drawing area of every chart in the viewBox 0 0 width height
export const CHART = { width: 326, height: 200, top: 10, bottom: 172 }

const NICE_FACTORS = [1, 2, 2.5, 5, 10]
const TICK_COUNT = 4
// Smallest distance between two x labels
const LABEL_DISTANCE = 66
// Width of a digit in the axis font and the gap between labels and plot
const DIGIT_WIDTH = 8
const AXIS_GAP = 10

// Strips float noise such as 0.30000000000000004
const clean = value => Number.parseFloat(value.toPrecision(12))

const niceStep = (span, integer) => {
  const raw = integer ? Math.max(span / TICK_COUNT, 1) : span / TICK_COUNT
  const magnitude = 10 ** Math.floor(Math.log10(raw))
  return NICE_FACTORS.map(factor => factor * magnitude).find(step => step >= raw && (!integer || Number.isInteger(step)))
}

// Round axis ticks that enclose min..max, always at least two; integer for counts
export function niceTicks (min, max, { integer = false } = {}) {
  const step = niceStep(max - min || Math.abs(max) || 1, integer)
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

// y of a value between the lowest and the highest tick
export const yOf = (value, ticks) => scaleLinear(value, [ticks[0], ticks.at(-1)], [CHART.bottom, CHART.top])

// Left edge of the plot, right of the longest tick text
export const plotLeft = tickTexts => Math.max(...tickTexts.map(text => text.length)) * DIGIT_WIDTH + AXIS_GAP

export const linePath = points => points
  .map((point, index) => `${index === 0 ? 'M' : 'L'}${clean(point.x)},${clean(point.y)}`)
  .join(' ')

// The selected point always has its label; the others are thinned from the last one and keep their distance to it
export function labelIndexes (xs, selectedIndex) {
  const step = Math.ceil(LABEL_DISTANCE * (xs.length - 1) / (xs.at(-1) - xs[0]))
  return [...xs.keys()].filter(index => index === selectedIndex ||
    ((xs.length - 1 - index) % step === 0 && Math.abs(index - selectedIndex) >= step))
}

export const nearestIndex = (xs, x) => xs.reduce((best, item, index) => (Math.abs(item - x) < Math.abs(xs[best] - x) ? index : best), 0)
