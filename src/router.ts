import { createRouter, createWebHistory } from 'vue-router'
import { auth } from './auth'
import { isAdmin, isDispatcher, isSuperAdmin, loadSession } from './session'
import HomeView from './views/HomeView.vue'
import LoginView from './views/LoginView.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/login', name: 'login', component: LoginView },
    { path: '/register', name: 'register', component: () => import('./views/RegisterView.vue') },
    { path: '/register-tenant', name: 'register-tenant', component: () => import('./views/RegisterTenantView.vue') },
    { path: '/register-tenant/verify', name: 'verify-tenant', component: () => import('./views/VerifyTenantView.vue') },
    { path: '/', name: 'home', component: HomeView, meta: { requiresAuth: true } },
    {
      path: '/scheduler',
      name: 'scheduler',
      component: () => import('./views/ResourceScheduler.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/properties',
      name: 'properties',
      component: () => import('./views/PropertiesView.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/jobs',
      name: 'jobs',
      component: () => import('./views/JobsView.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/recurring',
      name: 'recurring',
      component: () => import('./views/RecurringView.vue'),
      meta: { requiresAuth: true, requiresDispatcher: true },
    },
    {
      path: '/reports',
      name: 'reports',
      component: () => import('./views/ReportsView.vue'),
      meta: { requiresAuth: true },
    },
    // old links (bookmarks, `?order=` links) keep working
    { path: '/work-orders', redirect: (to) => ({ name: 'jobs', query: to.query }) },
    {
      path: '/users',
      name: 'users',
      component: () => import('./views/UsersView.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/users/:id',
      name: 'user-detail',
      component: () => import('./views/UserDetailView.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/help',
      name: 'help',
      // Open to everyone, so field staff can read it on their phones and people can get help signing in.
      component: () => import('./views/HelpView.vue'),
    },
    {
      path: '/settings',
      name: 'settings',
      component: () => import('./views/SettingsView.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/settings/user-types',
      name: 'user-types',
      component: () => import('./views/UserTypesView.vue'),
      meta: { requiresAuth: true, requiresAdmin: true },
    },
    {
      path: '/settings/item-names',
      name: 'item-names',
      component: () => import('./views/ItemNamesView.vue'),
      meta: { requiresAuth: true, requiresDispatcher: true },
    },
    {
      path: '/settings/quickbooks',
      name: 'quickbooks',
      component: () => import('./views/QuickBooksView.vue'),
      meta: { requiresAuth: true, requiresAdmin: true },
    },
    {
      path: '/tenants',
      name: 'tenants',
      component: () => import('./views/TenantsView.vue'),
      meta: { requiresAuth: true, requiresSuperAdmin: true },
    },
    {
      path: '/tenants/:id',
      name: 'tenant-detail',
      component: () => import('./views/TenantDetailView.vue'),
      meta: { requiresAuth: true, requiresSuperAdmin: true },
    },
  ],
})

function loginTenantId(query: Record<string, unknown>): string | undefined {
  return (typeof query.tenantId === 'string' && query.tenantId) || auth.lastTenantId() || undefined
}

router.beforeEach(async (to) => {
  await auth.initialize()
  if (to.meta.requiresAuth && !auth.isAuthenticated.value) {
    return { name: 'login', query: { redirect: to.fullPath, tenantId: loginTenantId(to.query) } }
  }
  if (to.name === 'login' && auth.isAuthenticated.value) return { name: 'home' }
  // The tenant's time zone comes with the session; load it first so no page ever renders times in another zone.
  if (to.meta.requiresAuth) await loadSession().catch(() => undefined)
  // The API enforces this too; the check just keeps everyone else off pages that would only show errors.
  if (to.meta.requiresAdmin && !(await isAdmin())) return { name: 'home' }
  if (to.meta.requiresDispatcher && !(await isDispatcher())) return { name: 'home' }
  if (to.meta.requiresSuperAdmin && !(await isSuperAdmin())) return { name: 'home' }
})

// A protected request that still gets 401 after a refresh attempt lands here, from any view.
auth.setSessionExpiredHandler(() => {
  const current = router.currentRoute.value
  if (current.name === 'login') return
  void router.replace({
    name: 'login',
    query: { redirect: current.fullPath, tenantId: loginTenantId(current.query) },
  })
})

export default router
