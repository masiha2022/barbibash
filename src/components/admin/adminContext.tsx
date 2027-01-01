/**
 * Admin panel shared context (پله ۳-الف)
 * State owner: AdminPanel shell. Domain sections consume via useAdminPanel().
 */
import { createContext, useContext, type ReactNode } from 'react';

export type AdminPanelContextValue = Record<string, any>;

const AdminPanelContext = createContext<AdminPanelContextValue | null>(null);

export function AdminPanelProvider({
  value,
  children,
}: {
  value: AdminPanelContextValue;
  children: ReactNode;
}) {
  return <AdminPanelContext.Provider value={value}>{children}</AdminPanelContext.Provider>;
}

export function useAdminPanel(): AdminPanelContextValue {
  const ctx = useContext(AdminPanelContext);
  if (!ctx) throw new Error('useAdminPanel must be used within AdminPanelProvider');
  return ctx;
}
