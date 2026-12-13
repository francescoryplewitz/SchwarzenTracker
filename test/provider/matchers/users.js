// Matchers for user responses
// They back the fixtures of the mobile app

const isString = (v) => typeof v === 'string'
const isBoolean = (v) => typeof v === 'boolean'
const isNumber = (v) => typeof v === 'number'
const isStringArray = (v) => Array.isArray(v) && v.every(isString)
const isOptionalString = (v) => v === null || typeof v === 'string'
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

// Matcher for GET /api/user/current
const currentUserMatcher = {
  id: isNumber,
  firstName: isOptionalString,
  lastName: isOptionalString,
  email: isOptionalString,
  mobile: isOptionalString,
  roles: isStringArray,
  externalId: isOptionalString,
  createdAt: isString,
  modifiedAt: isString,
  isActive: isBoolean,
  filterSettings: isObject,
  locale: isString
}

module.exports = {
  currentUserMatcher
}
