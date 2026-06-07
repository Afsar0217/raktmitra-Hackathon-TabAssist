import { useEffect, useState } from 'react';
import { PieChart, Pie, Cell, Tooltip } from 'recharts';
import { prepareRiskChartData } from '../utils/chartData';
import { formatCount } from '../utils/format';
import { useChartWidth } from '../hooks/useChartWidth';

const CHART_HEIGHT = 220;

function makePieLabel(total) {
  return function pieLabel({ payload }) {
    const count = Number(payload?.count ?? 0);
    if (!total || count <= 0) return '';
    const pct = (count / total) * 100;
    if (pct < 0.5) return '<1%';
    if (pct < 8) return '';
    return `${Math.round(pct)}%`;
  };
}

function RiskTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;

  const entry = payload[0];
  const row = entry?.payload ?? {};
  const label = row.label ?? entry?.name ?? '—';
  const count = Number(row.count ?? entry?.value ?? 0);
  const fill = row.fill ?? entry?.color ?? '#616161';
  const pct = entry?.percent != null ? (entry.percent * 100).toFixed(1) : '0.0';

  return (
    <div className="rounded-lg border border-outline-variant/60 bg-surface px-3 py-2 shadow-card text-xs font-sans">
      <p className="font-display font-bold text-text-heading mb-1">{label}</p>
      <p className="font-mono text-text-body">
        {formatCount(count)} donors · {pct}%
      </p>
      <span className="inline-block w-2 h-2 rounded-full mt-1" style={{ backgroundColor: fill }} />
    </div>
  );
}

const RISK_LEGEND_ORDER = ['HIGH', 'MEDIUM', 'LOW'];
const RISK_LEGEND_COLORS = { HIGH: '#d32f2f', MEDIUM: '#f57c00', LOW: '#2e7d32' };

function RiskLegend({ data, total }) {
  const byLabel = Object.fromEntries(data.map((d) => [d.label, d]));
  return (
    <ul className="mt-4 space-y-2">
      {RISK_LEGEND_ORDER.map((label) => {
        const entry = byLabel[label] || { label, count: 0, fill: RISK_LEGEND_COLORS[label] };
        const pct = total > 0 ? ((entry.count / total) * 100).toFixed(1) : '0.0';
        return (
          <li key={label} className="flex items-center justify-between gap-3 text-xs">
            <span className="flex items-center gap-2 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: entry.fill }}
              />
              <span className="font-mono font-bold text-text-heading uppercase">{label}</span>
            </span>
            <span className="font-mono text-text-body whitespace-nowrap">
              {formatCount(entry.count)}{' '}
              <span className="text-on-surface-variant">({pct}%)</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export default function RiskChart({ data }) {
  const { ref, width } = useChartWidth(320);
  const [mounted, setMounted] = useState(false);
  const chartData = prepareRiskChartData(data);
  const total = chartData.reduce((sum, d) => sum + (Number(d.count) || 0), 0);
  const minShare =
    total > 0 ? Math.min(...chartData.map((d) => (Number(d.count) || 0) / total)) : 1;
  const paddingAngle = minShare < 0.03 ? 0 : 1;

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!chartData.length || total === 0) {
    return (
      <div className="h-[260px] flex items-center justify-center text-sm text-text-body">
        No risk distribution data available.
      </div>
    );
  }

  return (
    <div className="w-full min-w-0">
      <div
        ref={ref}
        className="relative w-full"
        style={{ height: CHART_HEIGHT, minHeight: CHART_HEIGHT }}
      >
        {mounted && width > 0 && (
          <PieChart width={width} height={CHART_HEIGHT}>
            <Pie
              data={chartData}
              dataKey="count"
              nameKey="label"
              cx={width / 2}
              cy={CHART_HEIGHT / 2}
              innerRadius={58}
              outerRadius={88}
              paddingAngle={paddingAngle}
              minAngle={4}
              stroke="#ffffff"
              strokeWidth={2}
              label={makePieLabel(total)}
              labelLine={false}
            >
              {chartData.map((entry) => (
                <Cell
                  key={entry.label}
                  fill={entry.fill}
                  stroke={entry.fill}
                  strokeWidth={1}
                />
              ))}
            </Pie>
            <Tooltip content={<RiskTooltip />} />
          </PieChart>
        )}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="font-display font-bold text-2xl text-text-heading leading-none">
            {formatCount(total)}
          </span>
          <span className="text-[10px] font-mono uppercase tracking-wider text-text-body mt-1">
            donors
          </span>
        </div>
      </div>
      <RiskLegend data={chartData} total={total} />
    </div>
  );
}
