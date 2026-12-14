import { redirect } from 'next/navigation';
import { getServerSessionProfile } from '@/lib/supabase/auth-cache';
import CrmShell from '@/components/crm/CrmShell';

export default async function CrmLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, profile, allowedModules } = await getServerSessionProfile();

  if (!user || !profile) {
    redirect('/login');
  }

  return (
    <CrmShell profile={profile} allowedModules={allowedModules}>
      {children}
    </CrmShell>
  );
}
