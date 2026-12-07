const validator = require('validator') // For additional validations, including email
const { FIELD_ERROR_CODES } = require('../constants/api-error-codes')
const { sendValidationError } = require('./api-errors')
const LOG = new Logger('INPUT')

const { REQUIRED, INVALID_TYPE, TOO_LONG, TOO_SHORT, OUT_OF_RANGE, INVALID_OPTION } = FIELD_ERROR_CODES

const MAX_DEPTH = 10
const MAX_ARRAY_SIZE = 100
// Only alphanumeric characters, spaces and safe special characters
const CLEANSTRING_REGEX = /^[a-zA-Z0-9.,-_äöüßÄÖÜ\s]*$/
// ISO 8601 Format: YYYY-MM-DDTHH:mm:ss.sssZ or YYYY-MM-DD
const ISO_TIMESTAMP_REGEX = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d{3})?Z?)?$/
const FLAT_PARAM_TYPES = ['NUMBER', 'BOOLEAN', 'STRING', 'CLEANSTRING', 'EMAIL', 'TIMESTAMP']
const BOOLEAN_STRINGS = { true: true, false: false }

const checkLength = (value, { length, minLength, maxLength }) => {
  if (length && value.length !== length) return value.length > length ? TOO_LONG : TOO_SHORT
  if (minLength && value.length < minLength) return TOO_SHORT
  if (maxLength && value.length > maxLength) return TOO_LONG
  return null
}

const checkOption = (value, { values }) => values && !values.includes(value) ? INVALID_OPTION : null

const checkRange = (value, { min, max }) => {
  if (min !== undefined && value < min) return OUT_OF_RANGE
  if (max !== undefined && value > max) return OUT_OF_RANGE
  return null
}

// Compare year, month, day to ensure validity (catches "2024-13-45")
const matchesCalendarDate = (value, date) => {
  const [year, month, day] = value.split('T')[0].split('-').map(Number)
  return year === date.getUTCFullYear() && month === date.getUTCMonth() + 1 && day === date.getUTCDate()
}

const isValidTimestamp = (value) => {
  if (!ISO_TIMESTAMP_REGEX.test(value)) return false
  const date = new Date(value)
  if (isNaN(date.getTime())) return false
  const year = date.getUTCFullYear()
  if (year < 1000 || year > 9999) return false
  return matchesCalendarDate(value, date)
}

// Type validators return null for valid values, otherwise a field error code
const typeValidators = {
  STRING: (value, constraints) => typeof value === 'string' ? checkOption(value, constraints) || checkLength(value, constraints) : INVALID_TYPE,
  CLEANSTRING: (value, constraints) => typeof value === 'string' && CLEANSTRING_REGEX.test(value) ? checkLength(value, constraints) : INVALID_TYPE,
  EMAIL: (value, constraints) => typeof value === 'string' && validator.isEmail(value) ? checkLength(value, constraints) : INVALID_TYPE,
  UUID: value => typeof value === 'string' && validator.isUUID(value, 4) ? null : INVALID_TYPE,
  BOOLEAN: value => typeof value === 'boolean' ? null : INVALID_TYPE,
  NUMBER: (value, constraints) => typeof value === 'number' && Number.isFinite(value) ? checkRange(value, constraints) : INVALID_TYPE,
  DATE: value => value instanceof Date && !isNaN(value) ? null : INVALID_TYPE,
  TIMESTAMP: value => typeof value === 'string' && isValidTimestamp(value) ? null : INVALID_TYPE,
  OBJECT: value => typeof value === 'object' && !Array.isArray(value) ? null : INVALID_TYPE,
  ARRAY: value => Array.isArray(value) ? null : INVALID_TYPE
}

// null is accepted for every type, required fields are checked before
const checkValue = (type, value, constraints) => {
  return value === null ? null : typeValidators[type](value, constraints)
}

const addFieldError = (fieldErrors, fieldPath, code) => {
  if (code) fieldErrors[fieldPath] = code
}

// Extracts constraints and required status from type definition
const extractConstraints = typeDef => {
  if (typeof typeDef === 'string') {
    return { type: typeDef, constraints: {}, required: false }
  }
  if (Array.isArray(typeDef)) {
    return {
      type: 'ARRAY',
      elementType: extractConstraints(typeDef[0]),
      constraints: {},
      required: typeDef.required || false,
      notNull: typeDef.notNull || false
    }
  }
  if (typeof typeDef === 'object') {
    // Check if it is a nested schema
    const keys = Object.keys(typeDef)
    const isNestedSchema = keys.some(key => {
      const value = typeDef[key]
      return (
        typeof value === 'object' ||
        typeof value === 'string' ||
        Array.isArray(value) ||
        key === 'required'
      )
    })

    if (isNestedSchema && !typeDef.type) {
      return {
        type: 'OBJECT',
        schema: typeDef,
        constraints: {},
        required: typeDef.required || false
      }
    }

    // Otherwise it is a simple type with constraints
    return {
      type: typeDef.type || 'STRING',
      constraints: {
        length: typeDef.length,
        minLength: typeDef.minLength,
        maxLength: typeDef.maxLength,
        min: typeDef.min,
        max: typeDef.max,
        values: typeDef.values
      },
      required: typeDef.required || false,
      notNull: typeDef.notNull || false
    }
  }
  return { type: typeDef, constraints: {}, required: false }
}

const filterAllowedFields = (data, schema, path) => {
  const filtered = {}
  for (const key in data) {
    if (!Object.hasOwn(schema, key)) {
      LOG.warn(`Property ${path}${key} is not allowed and got filtered`)
      continue
    }
    filtered[key] = data[key]
  }
  return filtered
}

const validateNestedObject = (value, schema, fieldPath, depth, fieldErrors) => {
  if (typeof value !== 'object' || Array.isArray(value)) {
    fieldErrors[fieldPath] = INVALID_TYPE
    return value
  }
  return validatePayload(value, schema, `${fieldPath}.`, depth + 1, fieldErrors)
}

const validateArrayItem = (item, elementType, itemPath, depth, fieldErrors) => {
  if (elementType.schema) {
    return validatePayload(item, elementType.schema, `${itemPath}.`, depth + 1, fieldErrors)
  }
  addFieldError(fieldErrors, itemPath, checkValue(elementType.type, item, elementType.constraints))
  return item
}

const validateArray = (value, elementType, fieldPath, depth, fieldErrors) => {
  if (!Array.isArray(value)) {
    fieldErrors[fieldPath] = INVALID_TYPE
    return value
  }
  if (value.length > MAX_ARRAY_SIZE) {
    fieldErrors[fieldPath] = TOO_LONG
    return value
  }
  return value.map((item, index) => validateArrayItem(item, elementType, `${fieldPath}[${index}]`, depth, fieldErrors))
}

// Optional fields accept null unless they are marked notNull
const missingValueCode = (value, required, notNull) => {
  if (required) return REQUIRED
  return value === null && notNull ? INVALID_TYPE : null
}

const validatePayloadField = (filtered, key, typeDef, fieldPath, depth, fieldErrors) => {
  const value = filtered[key]
  const { type, constraints, schema, elementType, required, notNull } = extractConstraints(typeDef)

  if (value === undefined || value === null) {
    addFieldError(fieldErrors, fieldPath, missingValueCode(value, required, notNull))
    return
  }
  if (type === 'OBJECT' && schema) {
    filtered[key] = validateNestedObject(value, schema, fieldPath, depth, fieldErrors)
    return
  }
  if (type === 'ARRAY' && elementType) {
    filtered[key] = validateArray(value, elementType, fieldPath, depth, fieldErrors)
    return
  }
  addFieldError(fieldErrors, fieldPath, checkValue(type, value, constraints))
}

// Validates nested structures, collects field errors and returns the filtered data
const validatePayload = (data, schema, path, depth, fieldErrors) => {
  if (depth > MAX_DEPTH) {
    fieldErrors[path.slice(0, -1)] = INVALID_TYPE
    return {}
  }
  const filtered = filterAllowedFields(data, schema, path)
  for (const key in schema) {
    validatePayloadField(filtered, key, schema[key], `${path}${key}`, depth, fieldErrors)
  }
  return filtered
}

// Query/params are always strings initially, so type coercion is needed for NUMBER and BOOLEAN
const coerceFlatParam = (rawValue, type) => {
  if (type === 'NUMBER') return Number(rawValue)
  if (type === 'BOOLEAN') return BOOLEAN_STRINGS[rawValue] ?? rawValue
  return rawValue
}

const validateFlatParam = (rawValue, key, typeDef, validated, fieldErrors) => {
  const { type, constraints, required } = extractConstraints(typeDef)

  if (required && (rawValue === undefined || rawValue === '')) {
    fieldErrors[key] = REQUIRED
    return
  }
  if (rawValue === undefined) return

  // Unsupported types in flat params are treated as string
  const flatType = FLAT_PARAM_TYPES.includes(type) ? type : 'STRING'
  const value = coerceFlatParam(rawValue, flatType)
  const code = typeValidators[flatType](value, constraints)
  if (code) {
    fieldErrors[key] = code
    return
  }
  validated[key] = value
}

// Validates flat key-value structures (query strings or URL params), unknown keys are rejected
const validateFlatParams = (data, schema, fieldErrors) => {
  const validated = {}
  for (const key in schema) {
    validateFlatParam(data[key], key, schema[key], validated, fieldErrors)
  }
  for (const key in data) {
    if (!Object.hasOwn(schema, key)) fieldErrors[key] = INVALID_OPTION
  }
  return validated
}

const rejectRequest = (res, source, fieldErrors) => {
  LOG.error(`Validation of ${source} failed: ${JSON.stringify(fieldErrors)}`)
  return sendValidationError(res, fieldErrors)
}

// Express Middleware for request body
const validate = schema => {
  return (req, res, next) => {
    const fieldErrors = {}
    const filtered = validatePayload(req.body, schema, '', 0, fieldErrors)
    if (Object.keys(fieldErrors).length > 0) return rejectRequest(res, 'body', fieldErrors)
    req.body = filtered
    next()
  }
}

// Express Middleware factory for query and URL parameters
const createFlatValidator = (source) => schema => {
  return (req, res, next) => {
    // Null prototype so that dangerous keys like __proto__ are recorded as own properties
    const fieldErrors = Object.create(null)
    const validated = validateFlatParams(req[source], schema, fieldErrors)
    if (Object.keys(fieldErrors).length > 0) return rejectRequest(res, source, fieldErrors)
    req[source] = validated
    next()
  }
}

const validateQuery = createFlatValidator('query')
const validateParams = createFlatValidator('params')

module.exports = { validate, validateQuery, validateParams }
