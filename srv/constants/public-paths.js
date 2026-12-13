const PUBLIC_API_PATHS = ['/api/health', '/api/version', '/api/device']

// Dev routes are registered only in development and test
const APP_CONTRACT_EXEMPT_PATHS = [...PUBLIC_API_PATHS, '/api/dev/']

module.exports = {
  APP_CONTRACT_EXEMPT_PATHS
}
