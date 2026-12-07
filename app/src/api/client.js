import axios from 'axios'

// Must match srv/constants/app-contract.js; the server answers 426 when it no longer supports this version
const appContractVersion = '1'

export const api = axios.create({
  baseURL: `${__APP_API_URL__}/api`,
  withCredentials: true,
  // A hanging request would block the sync; a timeout fails like a missing connection
  timeout: 15000,
  headers: { 'X-App-Contract': appContractVersion }
})
