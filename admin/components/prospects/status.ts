import type { ProspectStatus } from '@/lib/api';

export const STATUS_STYLE: Record<ProspectStatus, string> = {
  pending: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
  converted: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  ignored: 'bg-gray-500/10 text-gray-400 border-gray-500/20',
};
export const STATUS_LABEL: Record<ProspectStatus, string> = { pending: 'Pending', converted: 'Joined', ignored: 'Ignored' };
