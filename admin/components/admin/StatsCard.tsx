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
  /** Makes the card a filter button. */
  onClick?: () => void;
  /** This card's filter is the one applied. */
  active?: boolean;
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
  onClick,
  active = false,
}: StatsCardProps) {
  const Box = onClick ? 'button' : 'div';
  return (
    <Box
      {...(onClick ? { type: 'button' as const, onClick, 'aria-pressed': active } : {})}
      className={`portal-stat @container relative overflow-hidden bg-surface-dark rounded-xl p-4 text-left ${
        onClick ? 'cursor-pointer transition-shadow hover:ring-1 hover:ring-white/20' : ''
      } ${active ? 'ring-1 ring-primary hover:ring-primary' : ''}`}
    >
      <div className="relative flex flex-col items-start gap-3 @3xs:flex-row @3xs:items-center">
        <div
          className={`size-10 shrink-0 rounded-lg flex items-center justify-center ring-1 ring-inset ring-white/5 ${colorClasses[color]}`}
        >
          <Icon name={icon} className="text-xl" />
        </div>
        <div className="w-full min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="text-white/55 text-xs sm:text-sm">{title}</p>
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
          {subtitle && <p className="text-white/40 text-xs">{subtitle}</p>}
        </div>
      </div>
    </Box>
  );
}
