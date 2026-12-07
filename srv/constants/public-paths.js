const OIDC_PATHS = ['/login', '/callback', '/logout']

const PUBLIC_API_PATHS = ['/api/health', '/api/version', '/api/device', '/api/csrf-token']

const PUBLIC_PATHS = [...OIDC_PATHS, ...PUBLIC_API_PATHS]

// Dev routes are registered only in development and test
const APP_CONTRACT_EXEMPT_PATHS = [...PUBLIC_API_PATHS, '/api/dev/']

module.exports = {
  PUBLIC_PATHS,
  APP_CONTRACT_EXEMPT_PATHS
}
