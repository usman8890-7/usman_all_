export const EMAIL_IDENTITIES = {
  security: 'security@solid-strategy.com',
  billing: 'billing@solid-strategy.com',
  support: 'support@solid-strategy.com',
  contact: 'contact@solid-strategy.com',
  admin: 'admin@solid-strategy.com',
  info: 'info@solid-strategy.com',
  noreply: 'noreply@solid-strategy.com',
  privacy: 'privacy@solid-strategy.com',
  partnerships: 'partnerships@solid-strategy.com',
  help: 'help@solid-strategy.com',
} as const;

export type EmailIdentityKey = keyof typeof EMAIL_IDENTITIES;
