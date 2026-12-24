'use client';

import dynamic from 'next/dynamic';
import { Skeleton } from '@/components/ui/states';

// The chart library is large, so it loads after the dashboard's numbers are on screen.

export const SalesChart = dynamic(() => import('./DashboardCharts').then((module) => module.SalesChart), {
  ssr: false,
  loading: () => <Skeleton className="h-64 w-full" />,
});

export const StatusDonut = dynamic(() => import('./DashboardCharts').then((module) => module.StatusDonut), {
  ssr: false,
  loading: () => <Skeleton className="mx-auto size-40 rounded-pill" />,
});

export const ReportChart = dynamic(() => import('./ReportChart').then((module) => module.ReportChart), {
  ssr: false,
  loading: () => <Skeleton className="h-72 w-full" />,
});
