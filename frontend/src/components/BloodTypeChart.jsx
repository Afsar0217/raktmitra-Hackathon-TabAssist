import { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { prepareBloodGroupChartData } from '../utils/chartData';
import { useChartWidth } from '../hooks/useChartWidth';

const CHART_HEIGHT = 300;

function BloodGroupTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;

  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="rounded-lg border border-outline-variant/60 bg-surface px-3 py-2.5 shadow-card text-xs font-sans">
      <p className="font-display font-bold text-text-heading mb-1.5">{row.group}</p>
      <p className="text-text-body">
        Total donors: <span className="font-mono font-semibold text-text-heading">{row.count}</span>
      </p>
      <p className="text-text-body">
        Eligible: <span className="font-mono font-semibold text-primary-container">{row.eligible}</span>
      </p>
      {row.otherGroups?.length > 0 && (
        <div className="mt-2 pt-2 border-t border-outline-variant/40 max-h-32 overflow-y-auto">
          {row.otherGroups.map((g) => (
            <p key={g.group} className="text-[10px] text-text-body font-mono">
              {g.group}: {g.count} ({g.eligible} eligible)
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

export default function BloodTypeChart({ data }) {
  const { ref, width } = useChartWidth(500);
  const [mounted, setMounted] = useState(false);
  const chartData = prepareBloodGroupChartData(data);
  const maxCount = Math.max(...chartData.map((d) => Number(d.count) || 0), 0);
  const yMax = maxCount > 0 ? Math.ceil(maxCount / 500) * 500 : 500;

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!chartData.length) {
    return (
      <div className="h-[300px] flex items-center justify-center text-sm text-text-body">
        No blood group data available.
      </div>
    );
  }

  return (
    <div ref={ref} className="w-full min-w-0" style={{ height: CHART_HEIGHT, minHeight: CHART_HEIGHT }}>
      {mounted && width > 0 && (
        <BarChart
          width={width}
          height={CHART_HEIGHT}
          data={chartData}
          margin={{ top: 12, right: 12, left: 4, bottom: 8 }}
          barGap={4}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#e4beba" vertical={false} />
          <XAxis
            dataKey="group"
            tick={{ fontSize: 11, fill: '#616161', fontFamily: 'IBM Plex Mono' }}
            axisLine={{ stroke: '#e4beba' }}
            tickLine={false}
            interval={0}
            angle={chartData.length > 6 ? -28 : 0}
            textAnchor={chartData.length > 6 ? 'end' : 'middle'}
            height={chartData.length > 6 ? 72 : 36}
          />
          <YAxis
            domain={[0, yMax]}
            tick={{ fontSize: 11, fill: '#616161', fontFamily: 'IBM Plex Mono' }}
            axisLine={false}
            tickLine={false}
            allowDecimals={false}
            width={48}
          />
          <Tooltip content={<BloodGroupTooltip />} cursor={{ fill: 'rgba(198, 40, 40, 0.06)' }} />
          <Legend
            verticalAlign="top"
            align="right"
            iconType="circle"
            iconSize={8}
            wrapperStyle={{ fontSize: 12, fontFamily: 'Inter', paddingBottom: 8 }}
          />
          <Bar dataKey="count" name="Total donors" fill="#1a1a2e" radius={[4, 4, 0, 0]} maxBarSize={40} />
          <Bar dataKey="eligible" name="Eligible" fill="#c62828" radius={[4, 4, 0, 0]} maxBarSize={40} />
        </BarChart>
      )}
    </div>
  );
}
