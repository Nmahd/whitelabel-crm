export interface CrmModuleOption {
  href: string;
  label: string;
  group: 'Sales' | 'Support & Ops' | 'Marketing & Content' | 'System';
}

export const CRM_MODULE_OPTIONS: CrmModuleOption[] = [
  // Sales
  { href: '/leads', label: 'Leads', group: 'Sales' },
  { href: '/accounts', label: 'Accounts / Companies', group: 'Sales' },
  { href: '/contacts', label: 'Contacts', group: 'Sales' },
  { href: '/opportunities', label: 'Opportunities', group: 'Sales' },
  { href: '/quotes', label: 'Quotes', group: 'Sales' },
  { href: '/invoices', label: 'Invoices', group: 'Sales' },
  { href: '/products', label: 'Products Catalog', group: 'Sales' },
  { href: '/reports', label: 'Reports & Analytics', group: 'Sales' },

  // Support & Ops
  { href: '/cases', label: 'Cases', group: 'Support & Ops' },
  { href: '/calendar', label: 'Calendar', group: 'Support & Ops' },
  { href: '/tasks', label: 'Tasks', group: 'Support & Ops' },
  { href: '/calls', label: 'Calls', group: 'Support & Ops' },
  { href: '/meetings', label: 'Meetings', group: 'Support & Ops' },
  { href: '/emails', label: 'Emails', group: 'Support & Ops' },

  // Marketing & Content
  { href: '/documents', label: 'Documents', group: 'Marketing & Content' },
  { href: '/campaigns', label: 'Campaigns', group: 'Marketing & Content' },
  { href: '/target-lists', label: 'Target Lists', group: 'Marketing & Content' },
  { href: '/email-templates', label: 'Email Templates', group: 'Marketing & Content' },
  { href: '/knowledge-base', label: 'Knowledge Base', group: 'Marketing & Content' },

  // System
  { href: '/workflows', label: 'Workflows', group: 'System' },
  { href: '/teams', label: 'Teams', group: 'System' },
  { href: '/entity-manager', label: 'Entity Manager', group: 'System' },
  { href: '/portal', label: 'Customer Portal', group: 'System' },
  { href: '/settings', label: 'Administration', group: 'System' },
];

export const TEAM_ACCESS_PRESETS: Record<'sales' | 'support', string[]> = {
  sales: [
    '/leads',
    '/accounts',
    '/contacts',
    '/opportunities',
    '/quotes',
    '/invoices',
    '/products',
    '/reports',
    '/target-lists',
    '/calendar',
    '/tasks',
    '/calls',
    '/meetings',
    '/emails',
    '/documents',
  ],
  support: [
    '/cases',
    '/accounts',
    '/contacts',
    '/tasks',
    '/calendar',
    '/calls',
    '/meetings',
    '/emails',
    '/documents',
    '/knowledge-base',
    '/portal',
  ],
};

/**
 * Checks if a CRM route is permitted for the current user.
 * `allowedModules === null` indicates unrestricted Super Admin access.
 */
export function isPathAllowed(pathname: string, allowedModules: string[] | null): boolean {
  if (allowedModules === null) return true;

  const cleanPath = pathname.split('?')[0] || '/';
  if (cleanPath === '/' || cleanPath === '/profile' || cleanPath.startsWith('/profile/')) {
    return true;
  }

  if (cleanPath.startsWith('/custom/')) {
    return allowedModules.includes('/entity-manager');
  }

  return allowedModules.some(
    (mod) => cleanPath === mod || cleanPath.startsWith(`${mod}/`)
  );
}
