import { mount } from '@vue/test-utils'
import { Dark, Quasar } from 'quasar'
import iconSet from 'quasar/icon-set/mdi-v7'
import { createUiKit } from '@schwarzentracker/ui-kit'
import { i18n, kitLocale } from '../../src/i18n/index.js'

const mountedWrappers = new Set()

const trackWrapper = (wrapper) => {
  const unmount = wrapper.unmount.bind(wrapper)
  wrapper.unmount = () => {
    mountedWrappers.delete(wrapper)
    return unmount()
  }
  mountedWrappers.add(wrapper)
  return wrapper
}

export function cleanupMountedWrappers () {
  for (const wrapper of Array.from(mountedWrappers)) {
    wrapper.unmount()
  }
}

// Mounts like the app boot: Quasar (dark, mdi-v7), kit locale, i18n and optionally a router
export function mountWithQuasar (component, options = {}) {
  const { global = {}, router, dark = true, ...rest } = options

  const wrapper = trackWrapper(mount(component, {
    ...rest,
    global: {
      ...global,
      plugins: [
        [Quasar, { plugins: { Dark }, iconSet, config: { dark } }],
        createUiKit({ locale: kitLocale }),
        i18n,
        ...(router ? [router] : []),
        ...(global.plugins ?? [])
      ],
      stubs: {
        transition: false,
        'transition-group': false,
        ...(global.stubs ?? {})
      }
    }
  }))

  return { wrapper, locale: kitLocale }
}
