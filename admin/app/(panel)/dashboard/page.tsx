'use client';

import { useState, useEffect } from 'react';
import {
  dashboardApi,
  DashboardOverview,
  RevenueBreakdown,
  MemberGrowth,
  isForbidden,
} from '@/lib/api';
import StatsCard from '@/components/admin/StatsCard';
import { useAuth } from '@/contexts/AuthContext';
import FinanceFromTag from '@/components/admin/FinanceFromTag';
import Icon from '@/components/ui/Icon';
import RecentPayments from '@/components/admin/RecentPayments';

export default function DashboardPage() {
  // Business figures (member totals, growth, revenue) need dashboard.business; the
  // API strips or refuses them too, so this only decides what to draw.
  const { can } = useAuth();
  const isAdmin = can('dashboard.business');
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [revenue, setRevenue] = useState<RevenueBreakdown | null>(null);
  const [growth, setGrowth] = useState<MemberGrowth | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchDashboardData() {
      try {
        setIsLoading(true);
        // A widget the account may not see comes back 403: leave it empty rather
        // than failing the whole dashboard.
        const orNull = <T,>(p: Promise<T>) =>
          p.catch((err: unknown) => {
            if (isForbidden(err)) return null;
            throw err;
          });
        const [overviewData, revenueData, growthData] = await Promise.all([
          orNull(dashboardApi.getOverview()),
          isAdmin ? orNull(dashboardApi.getRevenue()) : Promise.resolve(null),
          isAdmin ? orNull(dashboardApi.getMemberGrowth()) : Promise.resolve(null),
        ]);
        setOverview(overviewData);
        setRevenue(revenueData);
        setGrowth(growthData);
      } catch (err) {
        setError('Failed to load dashboard data');
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    }

    fetchDashboardData();
  }, [isAdmin]);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-ET', {
      style: 'currency',
      currency: 'ETB',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <Icon name="error" className="text-4xl text-red-400 mb-2" />
          <p className="text-white/60">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 px-4 py-2 bg-primary text-black rounded-lg font-medium hover:bg-primary/90 transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-white text-2xl font-bold">Dashboard</h1>
        <p className="text-white/60 mt-1">Your gym at a glance</p>
        <FinanceFromTag className="mt-2" />
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {isLoading ? (
          [...Array(4)].map((_, i) => (
            <div
              key={i}
              className="bg-surface-dark rounded-xl border border-surface-dark-lighter p-4 animate-pulse flex items-center gap-3"
            >
              <div className="size-10 shrink-0 rounded-lg bg-surface-dark-lighter" />
              <div className="flex-1">
                <div className="h-3 bg-surface-dark-lighter rounded w-1/2 mb-2" />
                <div className="h-6 bg-surface-dark-lighter rounded w-3/4" />
              </div>
            </div>
          ))
        ) : (
          <>
            {isAdmin && (
              <StatsCard
                title="Total Members"
                value={overview?.totalMembers || 0}
                icon="group"
                color="primary"
                trend={growth ? { value: growth.monthOverMonthGrowth, isPositive: growth.monthOverMonthGrowth > 0 } : undefined}
              />
            )}
            {isAdmin && (
              <StatsCard
                title="Active Members"
                value={overview?.activeMembers || 0}
                icon="verified"
                color="green"
              />
            )}
            <StatsCard
              title="Today's Check-ins"
              value={overview?.attendanceToday || 0}
              icon="fact_check"
              color="blue"
            />
            {isAdmin ? (
              <StatsCard
                title="Monthly Revenue"
                value={formatCurrency(overview?.revenueThisMonth || 0)}
                icon="payments"
                color="orange"
                subtitle={`${overview?.newMembersThisMonth || 0} new this month`}
              />
            ) : (
              <StatsCard
                title="Avg. Daily Check-ins"
                value={overview?.averageDailyAttendance || 0}
                icon="insights"
                color="orange"
                subtitle="Last 30 days"
              />
            )}
          </>
        )}
      </div>

      {/* Revenue Overview - full width (admins only) */}
      {isAdmin && (
      <div className="grid grid-cols-1 gap-6">
        <div className="bg-surface-dark rounded-xl border border-surface-dark-lighter p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-white font-semibold">Revenue Overview</h2>
              <p className="text-white/40 text-sm">By month, net of refunds</p>
            </div>
            <div className="text-right">
              <p className="text-white text-2xl font-bold">
                {formatCurrency(revenue?.thisYear || 0)}
              </p>
              <p className="text-white/40 text-xs">Total Revenue</p>
            </div>
          </div>
          {isLoading ? (
            <div className="h-48 bg-surface-dark-lighter rounded-lg animate-pulse" />
          ) : (
            <div className="space-y-3">
              {revenue?.byMonth?.slice().reverse().map((month, i) => (
                <div key={i} className="flex items-center gap-4">
                  <span className="text-white/60 text-sm w-16">{month.month}</span>
                  <div className="flex-1 h-6 bg-surface-dark-lighter rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-primary/60 to-primary rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.min(
                          (Math.max(month.revenue, 0) / Math.max(1, ...revenue.byMonth.map((m) => m.revenue))) * 100,
                          100
                        )}%`,
                      }}
                    />
                  </div>
                  <span className="text-white text-sm font-medium w-24 text-right">
                    {formatCurrency(month.revenue)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      )}

      {/* Latest payments (needs finance.view, like the Transactions page) & Member Growth */}
      {isAdmin && (
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {can('finance.view') && <RecentPayments />}

        {/* Member Growth */}
        <div className="bg-surface-dark rounded-xl border border-surface-dark-lighter p-6">
          <h3 className="text-white font-semibold mb-4 flex items-center gap-2">
            <Icon name="trending_up" className="text-emerald-400" />
            Growth Metrics
          </h3>
          {isLoading ? (
            <div className="space-y-2">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-8 bg-surface-dark-lighter rounded animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-white/60">Growth Rate</span>
                <span
                  className={`font-bold ${
                    (growth?.monthOverMonthGrowth || 0) >= 0 ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {(growth?.monthOverMonthGrowth || 0) >= 0 ? '+' : ''}
                  {growth?.monthOverMonthGrowth?.toFixed(1) || 0}%
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-white/60">New This Month</span>
                <span className="text-white font-bold">
                  {growth?.newThisMonth || 0}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-white/60">New Last Month</span>
                <span className="text-white font-bold">
                  {growth?.newLastMonth || 0}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-white/60">Total Members</span>
                <span className="text-white font-bold">
                  {growth?.total || 0}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
      )}
    </div>
  );
}
