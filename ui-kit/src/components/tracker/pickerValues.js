// Picker values are multiples of `step` within min..max.
// step >= 1: one wheel with every multiple of step.
// step < 1: integer wheel plus decimal wheel with the multiples of step below 1
// (0.25 → 00/25/50/75, 0.5 → 0/5); step must divide 1 so every combination stays on the grid.

export const isValidStep = step => step >= 1 || Math.abs(1 / step - Math.round(1 / step)) < 1e-9

export const stepDigits = step => (String(step).split('.')[1] ?? '').length

const roundTo = (value, digits) => Number(value.toFixed(digits))

export function snapValue (value, { min, max, step }) {
  const lowest = Math.ceil(min / step - 1e-9)
  const highest = Math.floor(max / step + 1e-9)
  const steps = Math.min(highest, Math.max(lowest, Math.round(value / step)))
  return roundTo(steps * step, stepDigits(step))
}

export function stepValues ({ min, max, step }) {
  const values = []
  for (let value = snapValue(min, { min, max, step }); value <= max; value = roundTo(value + step, stepDigits(step))) {
    values.push(value)
  }
  return values
}

export function integerValues ({ min, max }) {
  const values = []
  for (let value = Math.floor(min); value <= Math.floor(max); value++) {
    values.push(value)
  }
  return values
}

export const fractionValues = step => stepValues({ min: 0, max: 1 - step, step })

export const splitValue = (value, step) => {
  const integer = Math.floor(value)
  return { integer, fraction: roundTo(value - integer, stepDigits(step)) }
}

// 0.25 with step 0.25 → "25", 0.5 with step 0.5 → "5"
export const formatFraction = (fraction, step) => {
  const digits = stepDigits(step)
  return String(Math.round(fraction * 10 ** digits)).padStart(digits, '0')
}

// "1:30" → 90 seconds; anything that is no number gives NaN
export const parseDuration = (text) => {
  const [minutes, seconds] = text.split(':').map(part => Number(part.trim()))
  return minutes * 60 + seconds
}
