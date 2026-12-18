"use client";

import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { SETTINGS, type HourStat } from "@/lib/sim";

export default function HourlyChart({ data }: { data: HourStat[] }) {
  const sla = SETTINGS.slaS / 60;
  return (
    <ResponsiveContainer width="100%" height={280}>
      <ComposedChart data={data} margin={{ top: 10, right: 8, bottom: 0, left: -10 }}>
        <CartesianGrid stroke="var(--grid)" vertical={false} />
        <XAxis dataKey="hour" stroke="var(--muted)" fontSize={12} />
        <YAxis yAxisId="n" stroke="var(--muted)" fontSize={12} allowDecimals={false} />
        <YAxis
          yAxisId="min"
          orientation="right"
          stroke="var(--muted)"
          fontSize={12}
          unit=" min"
          width={60}
          domain={[0, (max: number) => Math.max(sla + 5, Math.ceil(max))]}
        />
        <Tooltip />
        <Legend />
        <ReferenceLine yAxisId="min" y={sla} stroke="#d6483f" strokeDasharray="4 4" />
        <Bar yAxisId="n" dataKey="onTime" name="On time" stackId="a" fill="#1aa37a" isAnimationActive={false} />
        <Bar yAxisId="n" dataKey="late" name="Late" stackId="a" fill="#d6483f" isAnimationActive={false} />
        <Line
          yAxisId="min"
          dataKey="avgMin"
          name="Avg delivery (min)"
          stroke="#2a78d6"
          strokeWidth={2}
          dot={false}
          connectNulls
          isAnimationActive={false}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
