'use client';

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Group } from '@/lib/report-range';
import { formatPaisa } from '@/lib/money';

// Loaded only in the browser, after the report's numbers have shown. One series, so no legend.

const NEON = '#90f20d';
const GRID = 'rgb(255 255 255 / 0.08)';
const MUTED = '#9ba3ab';

type Point = { period: string; orders: number; sales: number };

const label = (period: string, group: Group, long = false) => {
  const date = new Date(`${period}T00:00:00Z`);
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('en-PK', { ...options, timeZone: 'UTC' }).format(date);
  if (group === 'month') return format({ month: long ? 'long' : 'short', year: 'numeric' });
  const day = format({ day: 'numeric', month: 'short' });
  return group === 'week' && long ? `Week of ${day}` : day;
};

const axisMoney = (value: number) =>
  value >= 100_000_00
    ? `${Math.round(value / 100_000_00)}L`
    : value >= 100_000
      ? `${Math.round(value / 100_000)}k`
      : String(value / 100);

export function ReportChart({ series, group }: { series: Point[]; group: Group }) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={series} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barCategoryGap="20%">
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis
            dataKey="period"
            tickFormatter={(value: string) => label(value, group)}
            tick={{ fill: MUTED, fontSize: 12 }}
            tickLine={false}
            axisLine={false}
            minTickGap={20}
          />
          <YAxis
            tickFormatter={axisMoney}
            tick={{ fill: MUTED, fontSize: 12 }}
            tickLine={false}
            axisLine={false}
            width={40}
          />
          <Tooltip
            cursor={{ fill: 'rgb(255 255 255 / 0.05)' }}
            content={({ active, payload }) => {
              const point = (payload?.[0] as { payload?: Point } | undefined)?.payload;
              if (!active || !point) return null;
              return (
                <div className="rounded-control border border-line-strong bg-raised px-3 py-2 shadow-overlay type-small">
                  <p className="font-medium">{label(point.period, group, true)}</p>
                  <p className="tabular-nums">{formatPaisa(point.sales)}</p>
                  <p className="text-muted tabular-nums">
                    {point.orders} order{point.orders === 1 ? '' : 's'}
                  </p>
                </div>
              );
            }}
          />
          <Bar dataKey="sales" fill={NEON} radius={[4, 4, 0, 0]} maxBarSize={40} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
