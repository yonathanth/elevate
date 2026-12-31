'use client';

import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { ROLE_LABELS, Role } from '@/lib/roles';
import type { Permission } from '@/lib/permissions';
import AppSidebar, { SidebarItem, SidebarSection, UserAvatar } from '@/components/layout/AppSidebar';

interface NavItem extends SidebarItem {
  /** Who sees the link; defaults to admins and supervisors. The API enforces the same. */
  roles?: Role[];
  /** Also needs one of these permissions. The API enforces the same. */
  permission?: Permission | Permission[];
}

const navSections: { label: string; items: NavItem[] }[] = [
  {
    label: 'Overview',
    items: [
      { name: 'Dashboard', href: '/dashboard', icon: 'dashboard', permission: ['dashboard.operational', 'dashboard.business'] },
      { name: 'Analytics', href: '/analytics', icon: 'analytics', permission: 'dashboard.business' },
      { name: 'Notifications', href: '/notifications', icon: 'notifications' },
    ],
  },
  {
    label: 'People',
    items: [
      { name: 'Members', href: '/members', icon: 'group', permission: 'members.view' },
      { name: 'Attendance', href: '/attendance', icon: 'fact_check', permission: 'attendance.view' },
      { name: 'Staff', href: '/staff', icon: 'badge', permission: 'staff.view' },
      { name: 'Potential Customers', href: '/potential-customers', icon: 'person_add', permission: 'prospects.view' },
    ],
  },
  {
    label: 'Business',
    items: [
      { name: 'Transactions', href: '/transactions', icon: 'payments', permission: 'finance.view' },
      { name: 'Payroll', href: '/payroll', icon: 'account_balance_wallet', permission: 'payroll.manage' },
      { name: 'Services', href: '/services', icon: 'category', permission: 'services.view' },
      { name: 'Catalog', href: '/catalog', icon: 'inventory_2', permission: 'services.view' },
      { name: 'Inventory', href: '/inventory', icon: 'warehouse', exact: true, permission: 'inventory.view' },
      { name: 'Inventory Sales', href: '/inventory/sales', icon: 'point_of_sale', permission: 'inventory.money.view' },
      { name: 'Schedule', href: '/schedule', icon: 'calendar_month', permission: 'staff.view' },
      { name: 'SMS', href: '/sms', icon: 'sms', permission: ['sms.send', 'sms.bulk', 'sms.history.view'] },
    ],
  },
  {
    label: 'Administration',
    items: [
      { name: 'Accounts', href: '/accounts', icon: 'manage_accounts', permission: 'accounts.view' },
      { name: 'Audit Log', href: '/audit-log', icon: 'history', roles: ['admin'] },
      { name: 'Settings', href: '/settings', icon: 'settings', roles: ['admin'] },
    ],
  },
];

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
}

export default function Sidebar({ isOpen, onClose, isCollapsed = false, onToggleCollapse }: SidebarProps) {
  const { user, can } = useAuth();

  const sections: SidebarSection[] = navSections
    .map((s) => ({
      label: s.label,
      items: s.items.filter(
        (item) =>
          !!user &&
          (item.roles ?? ['admin', 'supervisor']).includes(user.role) &&
          (!item.permission || can(item.permission)),
      ),
    }))
    .filter((s) => s.items.length > 0);

  return (
    <AppSidebar
      sections={sections}
      subtitle={user?.role === 'supervisor' ? 'Supervisor' : 'Admin'}
      homeHref="/dashboard"
      isOpen={isOpen}
      onClose={onClose}
      isCollapsed={isCollapsed}
      onToggleCollapse={onToggleCollapse}
      footer={
        user && (
          isCollapsed ? (
            <Link
              href="/profile"
              onClick={onClose}
              className="flex items-center justify-center rounded-lg bg-white/3 p-2 transition-colors hover:bg-white/5"
              aria-label="Open your profile"
              title={user.name}
            >
              <UserAvatar name={user.name} />
            </Link>
          ) : (
            <Link
              href="/profile"
              onClick={onClose}
              className="flex items-center gap-3 rounded-lg bg-white/3 px-3 py-2.5 transition-colors hover:bg-white/5"
              aria-label="Open your profile"
            >
              <UserAvatar name={user.name} />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-white">{user.name}</p>
                <p className="truncate text-xs text-white/40">{ROLE_LABELS[user.role]}</p>
              </div>
            </Link>
          )
        )
      }
    />
  );
}
