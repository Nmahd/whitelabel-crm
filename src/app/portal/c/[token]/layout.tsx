import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Client Portal',
  description: 'Private client portal for invoices, proposals, and support.',
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function PublicClientPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
