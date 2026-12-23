'use client';

import { useRouter } from 'next/navigation';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatPaisa } from '@/lib/money';

// Loaded only in the browser, after the dashboard's numbers have shown.

const NEON = '#90f20d';
const GRID = 'rgb(255 255 255 / 0.08)';
const MUTED = '#9ba3ab';

const shortDay = (day: string) =>
  new Intl.DateTimeFormat('en-PK', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(`${day}T00:00:00Z`),
  );

type Point = { day: string; orders: number; sales: number };

function SalesTip({ active, payload }: { active?: boolean; payload?: { payload: Point }[] }) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="rounded-control border border-line-strong bg-raised px-3 py-2 shadow-overlay type-small">
      <p className="font-medium">{shortDay(point.day)}</p>
      <p className="tabular-nums">{formatPaisa(point.sales)}</p>
      <p className="text-muted tabular-nums">
        {point.orders} order{point.orders === 1 ? '' : 's'}
      </p>
    </div>
  );
}

/** Sales per day. Clicking a day opens that day's orders. */
export function SalesChart({ series }: { series: Point[] }) {
  const router = useRouter();
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={series}
          margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
          onClick={(state) => {
            const index = Number(state?.activeTooltipIndex);
            const point = Number.isInteger(index) ? series[index] : undefined;
            if (point) router.push(`/admin/orders?day=${point.day}`);
          }}
          className="cursor-pointer"
        >
          <defs>
            <linearGradient id="sales-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={NEON} stopOpacity={0.35} />
              <stop offset="100%" stopColor={NEON} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis
            dataKey="day"
            tickFormatter={shortDay}
            tick={{ fill: MUTED, fontSize: 12 }}
            tickLine={false}
            axisLine={false}
            minTickGap={24}
          />
          <YAxis
            tickFormatter={(value: number) =>
              value >= 100_000_00
                ? `${Math.round(value / 100_000_00)}L`
                : value >= 100_000
                  ? `${Math.round(value / 100_000)}k`
                  : String(value / 100)
            }
            tick={{ fill: MUTED, fontSize: 12 }}
            tickLine={false}
            axisLine={false}
            width={40}
          />
          <Tooltip content={<SalesTip />} cursor={{ stroke: MUTED, strokeDasharray: '3 3' }} />
          <Area
            type="monotone"
            dataKey="sales"
            stroke={NEON}
            strokeWidth={2}
            fill="url(#sales-fill)"
            activeDot={{ r: 5, stroke: '#0e1012', strokeWidth: 2, fill: NEON }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

type Stage = { label: string; count: number; href: string };

function StageTip({ active, payload }: { active?: boolean; payload?: { payload: Stage }[] }) {
  const stage = payload?.[0]?.payload;
  if (!active || !stage) return null;
  return (
    <div className="rounded-control border border-line-strong bg-raised px-3 py-2 shadow-overlay type-small">
      {stage.label}: <span className="tabular-nums">{stage.count}</span>
    </div>
  );
}

export function StatusDonut({ stages }: { stages: (Stage & { colour: string })[] }) {
  const router = useRouter();
  const shown = stages.filter((stage) => stage.count > 0);
  return (
    <div className="mx-auto size-40 shrink-0">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={shown}
            dataKey="count"
            nameKey="label"
            innerRadius="62%"
            outerRadius="100%"
            paddingAngle={shown.length > 1 ? 2 : 0}
            stroke="#0e1012"
            strokeWidth={2}
            isAnimationActive={false}
            onClick={(slice: { href?: string }) => slice.href && router.push(slice.href)}
            className="cursor-pointer"
          >
            {shown.map((stage) => (
              <Cell key={stage.label} fill={stage.colour} />
            ))}
          </Pie>
          <Tooltip content={<StageTip />} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
