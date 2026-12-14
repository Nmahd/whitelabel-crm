export function isSuperAdminRole(role?: string | null): boolean {
  return (role || '').trim().toLowerCase() === 'super_admin';
}

export function isSuperAdminEmail(email?: string | null): boolean {
  const configured = (process.env.SUPER_ADMIN_EMAIL || '').trim().toLowerCase();
  if (!configured) return false;
  return (email || '').trim().toLowerCase() === configured;
}

export function isSuperAdminUser(params: {
  role?: string | null;
  email?: string | null;
}): boolean {
  return isSuperAdminRole(params.role) || isSuperAdminEmail(params.email);
}
