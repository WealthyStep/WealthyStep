"use client";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";

const PIE_COLORS = ["#1B0F4D", "#84BD3C", "#7C3AED", "#F59E0B"];

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white p-3 rounded-lg shadow-lg border border-gray-100 text-[11px]">
        <p className="font-bold text-navy mb-2">{label} Years</p>
        <div className="flex items-center gap-2 mb-1">
          <div className="w-2 h-2 rounded-full bg-navy"></div>
          <span className="text-text-body">Estimated Returns</span>
          <span className="font-bold text-navy ml-auto">₹{(payload[1]?.value / 100000).toFixed(2)}L</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-lime"></div>
          <span className="text-text-body">Invested Amount</span>
          <span className="font-bold text-navy ml-auto">₹{(payload[0]?.value / 100000).toFixed(2)}L</span>
        </div>
      </div>
    );
  }
  return null;
};

const formatYAxis = (tickItem: number) => {
  if (tickItem === 0) return "₹0";
  if (tickItem >= 100000) return `₹${(tickItem / 100000).toFixed(0)}L`;
  return `₹${tickItem}`;
};

export function SipGrowthChart({ yearlyData }: { yearlyData: any[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={yearlyData} margin={{ top: 5, right: 0, left: -20, bottom: 0 }}>
        <defs>
          <linearGradient id="colorReturns" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#180D45" stopOpacity={0.8} />
            <stop offset="95%" stopColor="#180D45" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="colorInvested" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#84BD3C" stopOpacity={0.8} />
            <stop offset="95%" stopColor="#84BD3C" stopOpacity={0} />
          </linearGradient>
        </defs>
        <XAxis
          dataKey="year"
          tickFormatter={(val) => (val === 0 ? "0" : `${val}Y`)}
          axisLine={false}
          tickLine={false}
          tick={{ fontSize: 10, fill: "#888" }}
          dy={10}
        />
        <YAxis
          tickFormatter={formatYAxis}
          axisLine={false}
          tickLine={false}
          tick={{ fontSize: 10, fill: "#888" }}
        />
        <Tooltip content={<CustomTooltip />} />
        <Area
          type="monotone"
          dataKey="maturityValue"
          stroke="#180D45"
          strokeWidth={2}
          fillOpacity={1}
          fill="url(#colorReturns)"
        />
        <Area
          type="monotone"
          dataKey="investedAmount"
          stroke="#84BD3C"
          strokeWidth={2}
          fillOpacity={1}
          fill="url(#colorInvested)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function SipAllocationChart() {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie
          data={[
            { name: "Equity", value: 65 },
            { name: "Debt", value: 20 },
            { name: "Hybrid", value: 10 },
            { name: "Others", value: 5 },
          ]}
          innerRadius={30}
          outerRadius={45}
          paddingAngle={2}
          dataKey="value"
          stroke="none"
        >
          {PIE_COLORS.map((color, index) => (
            <Cell key={`cell-${index}`} fill={color} />
          ))}
        </Pie>
      </PieChart>
    </ResponsiveContainer>
  );
}
