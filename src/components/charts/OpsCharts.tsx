"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export const CHART_COLORS = {
  neon: "#00FF6A",
  cyan: "#38BDF8",
  amber: "#FFB020",
  violet: "#A78BFA",
  danger: "#FF4D4F",
} as const;

const TOOLTIP_STYLE = {
  backgroundColor: "#0D1410",
  border: "1px solid #395343",
  borderRadius: "8px",
  fontSize: "12px",
  color: "#F2F7F4",
};

export interface DistributionDatum {
  name: string;
  value: number;
  color?: string;
}

export function OpsBarChart({
  data,
  height = 190,
  barColor = CHART_COLORS.neon,
  unit = "",
}: {
  data: DistributionDatum[];
  height?: number;
  barColor?: string;
  unit?: string;
}) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
          <CartesianGrid stroke="#273A2E" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="name"
            stroke="#7E9487"
            tick={{ fontSize: 11, fill: "#B6C7BC" }}
            axisLine={{ stroke: "#395343" }}
            tickLine={false}
          />
          <YAxis
            stroke="#7E9487"
            tick={{ fontSize: 11, fill: "#B6C7BC" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            cursor={{ fill: "rgba(255,255,255,0.04)" }}
            formatter={(val: number) => [`${val}${unit ? ` ${unit}` : ""}`, "Count"]}
          />
          <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={44}>
            {data.map((entry, idx) => (
              <Cell key={entry.name + idx} fill={entry.color ?? barColor} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function OpsAreaChart({
  data,
  height = 190,
  stroke = CHART_COLORS.cyan,
  label = "Value",
}: {
  data: Array<{ name: string; value: number }>;
  height?: number;
  stroke?: string;
  label?: string;
}) {
  const gradId = `opsArea-${stroke.replace("#", "")}`;
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={stroke} stopOpacity={0.35} />
              <stop offset="95%" stopColor={stroke} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="#273A2E" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="name"
            stroke="#7E9487"
            tick={{ fontSize: 11, fill: "#B6C7BC" }}
            axisLine={{ stroke: "#395343" }}
            tickLine={false}
          />
          <YAxis
            stroke="#7E9487"
            tick={{ fontSize: 11, fill: "#B6C7BC" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Area
            type="monotone"
            dataKey="value"
            name={label}
            stroke={stroke}
            strokeWidth={2}
            fillOpacity={1}
            fill={`url(#${gradId})`}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
