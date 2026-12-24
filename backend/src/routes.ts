export const API_PREFIX = '/api/v1';

/** Domain-grouped REST API endpoint paths under `API_PREFIX`. */
export const API_ROUTES = {
  health: {
    check: '/health',
  },
  analysis: {
    analyze: '/analyze',
  },
  payments: {
    checkout: '/payments/checkout',
    webhook: '/payments/webhook',
  },
  reports: {
    unlock: '/reports/unlock',
    exportPdf: '/reports/export-pdf',
    sendEmail: '/reports/send-email',
  },
} as const;
