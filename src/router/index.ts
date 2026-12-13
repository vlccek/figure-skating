import { createRouter, createWebHistory } from 'vue-router'

/**
 * Application route table. Views are lazy-loaded so the initial bundle stays
 * small (important for offline use on the ice rink).
 */
const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: () => import('@/views/HomeView.vue'),
    },
    {
      path: '/trick/:id',
      name: 'trick-detail',
      component: () => import('@/views/TrickDetailView.vue'),
    },
    {
      path: '/progress',
      name: 'progress',
      component: () => import('@/views/ProgressView.vue'),
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: { name: 'home' },
    },
  ],
  scrollBehavior() {
    return { top: 0 }
  },
})

export default router
