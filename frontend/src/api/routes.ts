/** Domain-grouped REST API endpoint paths mounted under `App.API_URL` (`/api`). */
export const API_ROUTES = {
  health: {
    check: '/health',
  },
  analysis: {
    analyze: '/analyze',
  },
  payments: {
    checkout: '/payments/checkout',
  },
  reports: {
    unlock: '/reports/unlock',
    exportPdf: '/reports/export-pdf',
    sendEmail: '/reports/send-email',
  },
} as const;
