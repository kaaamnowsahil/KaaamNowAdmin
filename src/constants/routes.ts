export type AdminSection =
  | 'overview'
  | 'workers'
  | 'businesses'
  | 'shifts'
  | 'payments'
  | 'payouts'
  | 'route-payouts'
  | 'approvals'
  | 'support'
  | 'work-categories'
  | 'business-types'
  | 'shift-filters'
  | 'promo'
  | 'terms'
  | 'faqs'
  | 'messages'
  | 'marketplace'
  | 'account-deletion'
  | 'activity-log'
  | 'settings'
  | 'help';

/** Route paths — use these instead of string literals. */
export const ROUTES = {
  login: '/login',
  dashboard: '/',
  liveMonitor: '/live',
  workers: '/workers',
  workerDetail: '/workers/:workerId',
  businesses: '/businesses',
  businessDetail: '/businesses/:businessId',
  verifications: '/verifications',
  shifts: '/shifts',
  shiftDetail: '/shifts/:shiftId',
  support: '/support',
  payments: '/payments',
  payouts: '/payouts',
  routePayouts: '/razorpay',
  notifications: '/notifications',
  settings: '/settings',
  approvals: '/approvals',
  accountDeletion: '/account-deletion',
  workCategories: '/work-categories',
  businessTypes: '/business-types',
  shiftFilters: '/shift-filters',
  promo: '/promo-banners',
  terms: '/terms',
  faqs: '/faqs',
  messages: '/messages',
  marketplace: '/marketplace',
  activityLog: '/activity-log',
  help: '/help',
} as const;

export const SECTION_ROUTES: Record<AdminSection, string> = {
  overview: ROUTES.dashboard,
  workers: ROUTES.workers,
  businesses: ROUTES.businesses,
  shifts: ROUTES.shifts,
  payments: ROUTES.payments,
  payouts: ROUTES.payouts,
  'route-payouts': ROUTES.routePayouts,
  approvals: ROUTES.approvals,
  support: ROUTES.support,
  'work-categories': ROUTES.workCategories,
  'business-types': ROUTES.businessTypes,
  'shift-filters': ROUTES.shiftFilters,
  promo: ROUTES.promo,
  terms: ROUTES.terms,
  faqs: ROUTES.faqs,
  messages: ROUTES.messages,
  marketplace: ROUTES.marketplace,
  'account-deletion': ROUTES.accountDeletion,
  'activity-log': ROUTES.activityLog,
  settings: ROUTES.settings,
  help: ROUTES.help,
};

export const ROUTE_SECTIONS: Record<string, AdminSection> = {
  [ROUTES.dashboard]: 'overview',
  [ROUTES.workers]: 'workers',
  [ROUTES.businesses]: 'businesses',
  [ROUTES.shifts]: 'shifts',
  [ROUTES.payments]: 'payments',
  [ROUTES.payouts]: 'payouts',
  [ROUTES.routePayouts]: 'route-payouts',
  [ROUTES.approvals]: 'approvals',
  [ROUTES.support]: 'support',
  [ROUTES.workCategories]: 'work-categories',
  [ROUTES.businessTypes]: 'business-types',
  [ROUTES.shiftFilters]: 'shift-filters',
  [ROUTES.promo]: 'promo',
  [ROUTES.terms]: 'terms',
  [ROUTES.faqs]: 'faqs',
  [ROUTES.messages]: 'messages',
  '/terms-faq': 'terms',
  [ROUTES.marketplace]: 'marketplace',
  [ROUTES.accountDeletion]: 'account-deletion',
  [ROUTES.activityLog]: 'activity-log',
  [ROUTES.settings]: 'settings',
  [ROUTES.help]: 'help',
};
