import { setupServer } from 'msw/node'

// Every file in tests/setup/handlers exports a default array of MSW handlers
const handlerModules = import.meta.glob('./handlers/*.js', { eager: true, import: 'default' })

export const server = setupServer(...Object.values(handlerModules).flat())
