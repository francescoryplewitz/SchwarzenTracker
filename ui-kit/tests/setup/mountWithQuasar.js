import { ref } from 'vue'
import { mount } from '@vue/test-utils'
import { Dark, Quasar } from 'quasar'
import iconSet from 'quasar/icon-set/mdi-v7'
import { createUiKit } from '../../src/plugin.js'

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

export function mountWithQuasar (component, options = {}) {
  const { global = {}, locale = ref('de-DE'), dark = true, ...rest } = options

  const wrapper = trackWrapper(mount(component, {
    ...rest,
    global: {
      ...global,
      plugins: [
        [Quasar, { plugins: { Dark }, iconSet, config: { dark } }],
        createUiKit({ locale }),
        ...(global.plugins ?? [])
      ],
      stubs: {
        transition: false,
        'transition-group': false,
        ...(global.stubs ?? {})
      }
    }
  }))

  return { wrapper, locale }
}
