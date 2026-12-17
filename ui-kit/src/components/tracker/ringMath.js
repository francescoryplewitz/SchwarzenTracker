// Pure geometry helpers for the rest timer rings

// Strips float noise such as 0.30000000000000004
const clean = value => Number.parseFloat(value.toPrecision(12))

// Dash offset of a progress ring: full ring at remaining >= total, empty at 0
export const ringDashOffset = (remaining, total, radius) => {
  const circumference = 2 * Math.PI * radius
  return clean(circumference * (1 - Math.min(1, Math.max(0, remaining / total))))
}

export const ringCircumference = radius => clean(2 * Math.PI * radius)

// Pads the minutes so the timer always reads mm:ss (formatDuration yields m:ss)
export const padDuration = text => text.padStart(5, '0')
