// Every rule returns true or its message. Rules except `required` accept blank values.
const isBlank = value => value == null || String(value).trim() === ''

const optional = check => value => isBlank(value) || check(value)

export const rules = {
  required: message => value => !isBlank(value) || message,
  minLength: (length, message) => optional(value => String(value).length >= length || message),
  maxLength: (length, message) => optional(value => String(value).length <= length || message),
  number: message => optional(value => Number.isFinite(Number(value)) || message),
  min: (limit, message) => optional(value => Number(value) >= limit || message),
  max: (limit, message) => optional(value => Number(value) <= limit || message),
  url: message => optional(value => /^https?:\/\/\S+$/i.test(value) || message)
}

// Returns true or the message of the first failing rule
export function validate (value, fieldRules) {
  for (const rule of fieldRules) {
    const result = rule(value)
    if (result !== true) {
      return result
    }
  }
  return true
}
