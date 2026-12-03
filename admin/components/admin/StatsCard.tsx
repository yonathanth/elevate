import Icon from '@/components/ui/Icon';
interface StatsCardProps {
  title: string;
  value: string | number;
  icon: string;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  subtitle?: string;
  color?: 'primary' | 'green' | 'blue' | 'orange' | 'red';
}

const colorClasses = {
  primary: 'bg-primary/10 text-primary',
  green: 'bg-emerald-500/10 text-emerald-400',
  blue: 'bg-blue-500/10 text-blue-400',
  orange: 'bg-orange-500/10 text-orange-400',
  red: 'bg-red-500/10 text-red-400',
};

export default function StatsCard({
  title,
  value,
  icon,
  trend,
  subtitle,
  color = 'primary',
}: StatsCardProps) {
  return (
    <div className="portal-stat relative overflow-hidden bg-surface-dark rounded-xl p-4">
      <div className="relative flex items-center gap-3">
        <div
          className={`size-10 shrink-0 rounded-lg flex items-center justify-center ring-1 ring-inset ring-white/5 ${colorClasses[color]}`}
        >
          <Icon name={icon} className="text-xl" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="text-white/55 text-xs sm:text-sm truncate">{title}</p>
            {trend && (
              <div
                className={`flex shrink-0 items-center gap-0.5 text-xs font-medium ${
                  trend.isPositive ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                <Icon name={trend.isPositive ? 'trending_up' : 'trending_down'} className="text-base" />
                <span>{Math.abs(trend.value)}%</span>
              </div>
            )}
          </div>
          <p className="text-white text-xl sm:text-2xl font-semibold tracking-tight break-words tabular-nums leading-tight">
            {value}
          </p>
          {subtitle && <p className="text-white/40 text-xs truncate">{subtitle}</p>}
        </div>
      </div>
    </div>
  );
}
