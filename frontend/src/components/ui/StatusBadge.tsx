import { Badge } from './Badge';

const statusConfig: Record<string, { variant: 'success' | 'warning' | 'danger' | 'info' | 'secondary' | 'default'; label?: string }> = {
  active: { variant: 'success' },
  completed: { variant: 'success' },
  delivered: { variant: 'success' },
  approved: { variant: 'success' },
  read: { variant: 'success' },
  sent: { variant: 'info' },
  processing: { variant: 'info' },
  in_progress: { variant: 'info', label: 'In Progress' },
  open: { variant: 'info' },
  pending: { variant: 'warning' },
  pending_verification: { variant: 'warning', label: 'Pending' },
  scheduled: { variant: 'warning' },
  queued: { variant: 'warning' },
  draft: { variant: 'secondary' },
  paused: { variant: 'secondary' },
  closed: { variant: 'secondary' },
  resolved: { variant: 'secondary' },
  failed: { variant: 'danger' },
  rejected: { variant: 'danger' },
  cancelled: { variant: 'danger' },
  banned: { variant: 'danger' },
  expired: { variant: 'danger' },
  suspended: { variant: 'danger' },
  disconnected: { variant: 'danger' },
  disabled: { variant: 'danger' },
};

interface StatusBadgeProps {
  status: string;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const config = statusConfig[status] || { variant: 'secondary' as const };
  const label = config.label || status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  return <Badge variant={config.variant} dot className={className}>{label}</Badge>;
}
