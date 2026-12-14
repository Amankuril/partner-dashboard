import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { compactInr, inr, number } from '../lib/format';

const axis = { stroke: 'var(--text-3)', fontSize: 11, tickLine: false, axisLine: false };

function TooltipBox({ active, payload, label, money, labelFormatter }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-pop">
      <p className="mb-1 font-medium text-ink">{labelFormatter ? labelFormatter(label) : label}</p>
      {payload.map(p => (
        <p key={p.dataKey} className="flex items-center gap-2 text-ink-2">
          <span className="size-2 rounded-full" style={{ background: p.color }} />
          {p.name}: <span className="font-semibold text-ink tnum">{(Array.isArray(money) ? money.includes(p.dataKey) : money) ? inr(p.value) : number(p.value)}</span>
        </p>
      ))}
    </div>
  );
}

/** A filled line over time. `series`: [{ key, name, color }]. */
export function TrendChart({ data, xKey = 'date', series, height = 260, money = true, xFormatter, labelFormatter }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          {series.map(s => (
            <linearGradient key={s.key} id={`g-${s.key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity={0.28} />
              <stop offset="100%" stopColor={s.color} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey={xKey} {...axis} tickFormatter={xFormatter} minTickGap={16} />
        <YAxis {...axis} width={52} tickFormatter={v => (money ? compactInr(v) : number(v))} allowDecimals={false} />
        <Tooltip content={<TooltipBox money={money} labelFormatter={labelFormatter || xFormatter} />} cursor={{ stroke: 'var(--border-strong)' }} />
        {series.map(s => <Area key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2} fill={`url(#g-${s.key})`} dot={false} activeDot={{ r: 4 }} />)}
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function BarsChart({ data, xKey, yKey, name, color = 'var(--chart-1)', height = 220, money = false, xFormatter, highlightMax }) {
  const max = Math.max(...data.map(d => d[yKey] || 0));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey={xKey} {...axis} tickFormatter={xFormatter} interval="preserveStartEnd" minTickGap={8} />
        <YAxis {...axis} width={40} allowDecimals={false} tickFormatter={v => (money ? compactInr(v) : number(v))} />
        <Tooltip content={<TooltipBox money={money} />} cursor={{ fill: 'var(--surface-3)' }} />
        <Bar dataKey={yKey} name={name} radius={[4, 4, 0, 0]} maxBarSize={28}>
          {data.map((d, i) => <Cell key={i} fill={highlightMax && max > 0 && d[yKey] === max ? 'var(--chart-2)' : color} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function DonutChart({ data, nameKey = 'name', valueKey = 'value', height = 200, colors = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)'], money }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Pie data={data} dataKey={valueKey} nameKey={nameKey} innerRadius="62%" outerRadius="90%" paddingAngle={2} stroke="none">
          {data.map((_, i) => <Cell key={i} fill={colors[i % colors.length]} />)}
        </Pie>
        <Tooltip content={<TooltipBox money={money} />} />
      </PieChart>
    </ResponsiveContainer>
  );
}
