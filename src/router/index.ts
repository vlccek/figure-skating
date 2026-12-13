import { defineComponent, h } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'

/**
 * T01 placeholder route: a minimal standalone component so that `main.ts`,
 * `App.vue` and the typecheck pass before `src/views/**` (T09) exist.
 * Replaced by the real route table in T09.
 */
const PlaceholderHome = defineComponent({
  name: 'PlaceholderHome',
  setup() {
    return () =>
      h('section', { class: 'rounded-xl border border-slate-200 bg-white p-6' }, [
        h('h2', { class: 'text-xl font-semibold' }, 'Aplikace se připravuje'),
        h(
          'p',
          { class: 'mt-2 text-sm text-slate-600' },
          'Kurikulum, 3D modely a video kapitoly budou doplněny v následujících úkolech.',
        ),
      ])
  },
})

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: PlaceholderHome,
    },
  ],
})

export default router
