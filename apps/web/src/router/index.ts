import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';
import type { LocationQuery } from 'vue-router';
import { detectLocale } from '@/locales';
import { setUnauthorizedHandler } from '@/api/http';
import { useAdminStore } from '@/stores/admin';
import { useAuthStore } from '@/stores/auth';
import { useLocaleStore } from '@/stores/locale';

const localeRedirect =
  (path: string) =>
  (to: { query: LocationQuery; hash: string }): { path: string; query: LocationQuery; hash: string } => ({
    path: `/${detectLocale()}${path}`,
    query: to.query,
    hash: to.hash,
  });

const publicRoutes: RouteRecordRaw[] = [
  { path: '', name: 'home', component: () => import('@/views/HomeView.vue') },
  { path: 'qa', name: 'qa', component: () => import('@/views/QaListView.vue') },
  { path: 'qa/:id', name: 'question', component: () => import('@/views/QuestionDetailView.vue') },
  { path: 'ask', name: 'ask', component: () => import('@/views/AskView.vue') },
  { path: 'login', name: 'login', component: () => import('@/views/LoginView.vue') },
  { path: 'register', name: 'register', component: () => import('@/views/RegisterView.vue') },
  { path: 'forgot-password', name: 'forgot', component: () => import('@/views/ForgotPasswordView.vue') },
  { path: 'reset-password', name: 'reset', component: () => import('@/views/ResetPasswordView.vue') },
  { path: 'verify-email', name: 'verifyEmail', component: () => import('@/views/VerifyEmailView.vue') },
  {
    path: 'account',
    name: 'account',
    component: () => import('@/views/AccountView.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: 'my-questions',
    name: 'myQuestions',
    component: () => import('@/views/MyQuestionsView.vue'),
    meta: { requiresAuth: true },
  },
  { path: 'map', name: 'map', component: () => import('@/views/MapView.vue') },
  { path: 'knowledge', name: 'knowledge', component: () => import('@/views/KnowledgeHubView.vue') },
  {
    path: 'knowledge/aircraft',
    name: 'knowledgeAircraft',
    component: () => import('@/views/LegacyView.vue'),
    meta: { legacy: 'structure' },
  },
  {
    path: 'knowledge/principles',
    name: 'knowledgePrinciples',
    component: () => import('@/views/LegacyView.vue'),
    meta: { legacy: 'forces' },
  },
  {
    path: 'knowledge/cockpit',
    name: 'knowledgeCockpit',
    component: () => import('@/views/LegacyView.vue'),
    meta: { legacy: 'cockpit' },
  },
  { path: 'knowledge/:slug', name: 'knowledgeArticle', component: () => import('@/views/KnowledgeArticleView.vue') },
  { path: 'about', name: 'about', component: () => import('@/views/AboutView.vue') },
  { path: 'privacy', name: 'privacy', component: () => import('@/views/PrivacyView.vue') },
  { path: 'terms', name: 'terms', component: () => import('@/views/TermsView.vue') },
  { path: ':pathMatch(.*)*', name: 'notFound', component: () => import('@/views/NotFoundView.vue') },
];

const routes: RouteRecordRaw[] = [
  { path: '/', redirect: () => `/${detectLocale()}` },
  { path: '/login', redirect: localeRedirect('/login') },
  { path: '/register', redirect: localeRedirect('/register') },
  { path: '/forgot-password', redirect: localeRedirect('/forgot-password') },
  { path: '/reset-password', redirect: localeRedirect('/reset-password') },
  { path: '/verify-email', redirect: localeRedirect('/verify-email') },
  { path: '/account', redirect: localeRedirect('/account') },
  { path: '/my-questions', redirect: localeRedirect('/my-questions') },
  { path: '/ask', redirect: localeRedirect('/ask') },
  { path: '/qa', redirect: localeRedirect('/qa') },
  { path: '/map', redirect: localeRedirect('/map') },
  { path: '/knowledge', redirect: localeRedirect('/knowledge') },
  { path: '/knowledge/aircraft', redirect: localeRedirect('/knowledge/aircraft') },
  { path: '/knowledge/principles', redirect: localeRedirect('/knowledge/principles') },
  { path: '/knowledge/cockpit', redirect: localeRedirect('/knowledge/cockpit') },
  {
    path: '/knowledge/:slug',
    redirect: (to) => ({ path: `/${detectLocale()}/knowledge/${String(to.params.slug)}`, query: to.query }),
  },
  { path: '/about', redirect: localeRedirect('/about') },
  { path: '/privacy', redirect: localeRedirect('/privacy') },
  { path: '/terms', redirect: localeRedirect('/terms') },
  {
    path: '/:locale(zh-CN|zh-TW)',
    children: publicRoutes,
  },
  {
    path: '/admin/login',
    name: 'adminLogin',
    component: () => import('@/admin/AdminLoginView.vue'),
  },
  {
    path: '/admin',
    component: () => import('@/admin/AdminLayout.vue'),
    meta: { requiresAdmin: true },
    children: [
      { path: '', name: 'adminDashboard', component: () => import('@/admin/AdminDashboardView.vue') },
      { path: 'questions', name: 'adminQuestions', component: () => import('@/admin/AdminQuestionsView.vue') },
      {
        path: 'questions/:id',
        name: 'adminQuestion',
        component: () => import('@/admin/AdminQuestionDetailView.vue'),
      },
      { path: 'knowledge', name: 'adminKnowledge', component: () => import('@/admin/AdminKnowledgeView.vue') },
      {
        path: 'announcements',
        name: 'adminAnnouncements',
        component: () => import('@/admin/AdminAnnouncementsView.vue'),
      },
      {
        path: 'invite-codes',
        name: 'adminInviteCodes',
        component: () => import('@/admin/AdminInviteCodesView.vue'),
      },
      { path: 'users', name: 'adminUsers', component: () => import('@/admin/AdminUsersView.vue') },
      { path: 'settings', name: 'adminSettings', component: () => import('@/admin/AdminSettingsView.vue') },
      { path: 'audit', name: 'adminAudit', component: () => import('@/admin/AdminAuditView.vue') },
    ],
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'rootNotFound',
    component: () => import('@/views/NotFoundView.vue'),
  },
];

export const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, _from, savedPosition) {
    if (savedPosition) return savedPosition;
    if (to.hash) return { el: to.hash, behavior: 'smooth' };
    return { top: 0 };
  },
});

router.beforeEach(async (to) => {
  const localeStore = useLocaleStore();

  if (to.meta.requiresAdmin || to.path.startsWith('/admin')) {
    const admin = useAdminStore();
    if (!admin.initialized) await admin.fetchProfile();
    if (!admin.isLoggedIn && to.path !== '/admin/login') {
      return { path: '/admin/login', query: { redirect: to.fullPath } };
    }
    if (admin.isLoggedIn && to.path === '/admin/login') {
      return { path: '/admin' };
    }
    return true;
  }

  const localeParam = to.params.locale;
  if (localeParam === 'zh-CN' || localeParam === 'zh-TW') {
    localeStore.apply(localeParam, true);
  }

  if (to.meta.requiresAuth) {
    const auth = useAuthStore();
    if (!auth.initialized) await auth.fetchProfile();
    if (!auth.isLoggedIn) {
      return { path: `/${localeStore.locale}/login`, query: { redirect: to.fullPath } };
    }
  }
  return true;
});

setUnauthorizedHandler((scope) => {
  if (scope === 'admin') {
    const admin = useAdminStore();
    admin.clear();
    const cur = router.currentRoute.value;
    // 首次进入 /admin* 时当前路由尚未解析（matched 为空）或本来就在登录页，交给路由守卫处理，不在这里改地址。
    if (cur.matched.length > 0 && cur.path !== '/admin/login') {
      void router.push({ path: '/admin/login', query: { redirect: cur.fullPath } });
    }
    return;
  }
  const auth = useAuthStore();
  auth.clear();
  const route = router.currentRoute.value;
  if (route.meta.requiresAuth) {
    const localeStore = useLocaleStore();
    void router.push({ path: `/${localeStore.locale}/login`, query: { redirect: route.fullPath } });
  }
});
