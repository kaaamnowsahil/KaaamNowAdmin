import { useState } from 'react';

export type MonthValue = { month: string; value: number };

type ForecastChartProps = {
  points: MonthValue[];
  from: string;
  to: string;
  color: string;
  label: string;
  forecast?: boolean;
};

const WIDTH = 640;
const HEIGHT = 240;
const PAD_X = 8;
const PAD_Y = 16;

function chartMax(value: number) {
  if (value <= 1) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  return Math.ceil(value / magnitude) * magnitude;
}

function monthName(month: string) {
  const [year, index] = month.split('-').map(Number);
  if (!year || !index) return month;
  return new Intl.DateTimeFormat('en-IN', { month: 'short' }).format(new Date(year, index - 1, 1));
}

function yTicks(top: number) {
  const steps = top <= 8 ? top : 4;
  const ticks = Array.from({ length: steps + 1 }, (_, index) => Math.round((top / steps) * index));
  return [...new Set(ticks)];
}

function nextMonth(month: string, step: number) {
  const [year, index] = month.split('-').map(Number);
  if (!year || !index) return month;
  const date = new Date(year, index - 1 + step, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function forecast(values: number[], steps: number) {
  const count = values.length;
  if (steps < 1) return [];
  if (count < 2) return Array.from({ length: steps }, () => values[0] ?? 0);
  const xMean = (count - 1) / 2;
  const yMean = values.reduce((sum, value) => sum + value, 0) / count;
  let rise = 0;
  let spread = 0;
  values.forEach((value, index) => {
    rise += (index - xMean) * (value - yMean);
    spread += (index - xMean) ** 2;
  });
  const slope = spread === 0 ? 0 : rise / spread;
  return Array.from({ length: steps }, (_, index) =>
    Math.max(0, Math.round(yMean + slope * (count - xMean + index))),
  );
}

function todayInIndia() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const year = parts.find(part => part.type === 'year')?.value ?? '';
  const month = parts.find(part => part.type === 'month')?.value ?? '';
  const day = Number(parts.find(part => part.type === 'day')?.value ?? '1');
  return { month: `${year}-${month}`, day };
}

function daySeries(months: { month: string; value: number; forecast: boolean }[], top: number) {
  const plotHeight = HEIGHT - PAD_Y * 2;
  const today = todayInIndia();
  const rows = months.flatMap(month => {
    const [year, index] = month.month.split('-').map(Number);
    if (!year || !index) return [];
    let count = new Date(year, index, 0).getDate();
    if (month.month > today.month) {
      if (!month.forecast) return [];
    } else if (month.month === today.month && !month.forecast) {
      count = Math.min(count, today.day);
    }
    const name = monthName(month.month);
    return Array.from({ length: count }, (_, day) => ({
      label: `${day + 1} ${name}`,
      value: month.value,
      forecast: month.forecast,
      monthStart: day === 0,
      x: 0,
      y: PAD_Y + (1 - (top === 0 ? 0 : month.value / top)) * plotHeight,
    }));
  });
  const span = Math.max(rows.length - 1, 1);
  return rows.map((row, index) => ({
    ...row,
    x: rows.length === 1 ? WIDTH / 2 : PAD_X + (index / span) * (WIDTH - PAD_X * 2),
  }));
}

function cubic(start: number, controlA: number, controlB: number, end: number, t: number) {
  const rest = 1 - t;
  return rest * rest * rest * start + 3 * rest * rest * t * controlA + 3 * rest * t * t * controlB + t * t * t * end;
}

function curveY(anchors: { x: number; y: number }[], x: number) {
  const first = anchors[0];
  const last = anchors[anchors.length - 1];
  if (!first || !last) return PAD_Y;
  if (anchors.length === 1 || x <= first.x) return first.y;
  if (x >= last.x) return last.y;
  let index = 0;
  while (index < anchors.length - 2 && (anchors[index + 1]?.x ?? x) < x) index += 1;
  const before = anchors[index - 1] ?? anchors[index];
  const start = anchors[index];
  const end = anchors[index + 1];
  const after = anchors[index + 2] ?? end;
  if (!before || !start || !end || !after) return first.y;
  const lowY = Math.min(start.y, end.y);
  const highY = Math.max(start.y, end.y);
  const controlAx = start.x + (end.x - before.x) / 6;
  const controlAy = Math.min(highY, Math.max(lowY, start.y + (end.y - before.y) / 6));
  const controlBx = end.x - (after.x - start.x) / 6;
  const controlBy = Math.min(highY, Math.max(lowY, end.y - (after.y - start.y) / 6));
  let low = 0;
  let high = 1;
  for (let step = 0; step < 18; step += 1) {
    const mid = (low + high) / 2;
    if (cubic(start.x, controlAx, controlBx, end.x, mid) < x) low = mid;
    else high = mid;
  }
  const y = cubic(start.y, controlAy, controlBy, end.y, (low + high) / 2);
  return Math.min(HEIGHT - PAD_Y, Math.max(PAD_Y, y));
}

function smoothSeries<T extends { x: number; y: number; monthStart: boolean }>(rows: T[]) {
  const anchors = rows.filter(row => row.monthStart).map(row => ({ x: row.x, y: row.y }));
  const last = rows[rows.length - 1];
  if (last && anchors[anchors.length - 1]?.x !== last.x) anchors.push({ x: last.x, y: last.y });
  if (anchors.length < 2) return rows;
  return rows.map(row => ({ ...row, y: curveY(anchors, row.x) }));
}

function ChartTip({
  left,
  top,
  title,
  rows,
}: {
  left: number;
  top: number;
  title: string;
  rows: { label: string; value: number; color: string }[];
}) {
  return (
    <div className="chart-tip" style={{ left: `${left}%`, top: `${top}%` }}>
      <strong>{title}</strong>
      {rows.map(row => (
        <span key={row.label}>
          <i style={{ background: row.color }} />
          {row.label}
          <b>{row.value}</b>
        </span>
      ))}
    </div>
  );
}

function linePath(rows: { x: number; y: number }[]) {
  return rows.map((row, index) => `${index === 0 ? 'M' : 'L'}${row.x},${row.y}`).join(' ');
}

function areaPath(rows: { x: number; y: number }[]) {
  const line = linePath(rows);
  const first = rows[0];
  const last = rows[rows.length - 1];
  if (!line || !first || !last) return '';
  return `${line} L${last.x},${HEIGHT - PAD_Y} L${first.x},${HEIGHT - PAD_Y} Z`;
}

function monthsBetween(from: string, to: string) {
  const start = from <= to ? from : to;
  const end = from <= to ? to : from;
  const months: string[] = [];
  let cursor = start;
  while (cursor <= end && months.length < 6) {
    months.push(cursor);
    cursor = nextMonth(cursor, 1);
  }
  return months;
}

function drawnMonths(points: MonthValue[], from: string, to: string, allowForecast: boolean) {
  const byMonth = new Map(points.map(point => [point.month, point.value]));
  const lastActual = points[points.length - 1]?.month ?? '';
  const span = monthsBetween(from, to);
  const historyValues = span.filter(month => month <= lastActual).map(month => byMonth.get(month) ?? 0);
  const futureMonths = allowForecast ? span.filter(month => month > lastActual) : [];
  const projected = forecast(historyValues.length >= 2 ? historyValues : points.map(point => point.value), futureMonths.length);
  return span.map(month => {
    const futureIndex = futureMonths.indexOf(month);
    return {
      month,
      value: futureIndex === -1 ? (byMonth.get(month) ?? 0) : (projected[futureIndex] ?? 0),
      forecast: allowForecast && futureIndex !== -1,
    };
  }).filter(point => allowForecast || point.month <= lastActual);
}

export function ForecastChart({ points, from, to, color, label, forecast: allowForecast = true }: ForecastChartProps) {
  const [hover, setHover] = useState<{ left: number; top: number; title: string; value: number } | null>(null);
  if (points.length === 0 || !from || !to) return null;
  const drawn = drawnMonths(points, from, to, allowForecast);
  if (drawn.length === 0) return null;
  const top = chartMax(Math.max(0, ...drawn.map(point => point.value)));
  const days = smoothSeries(daySeries(drawn, top));
  const history = days.filter(day => !day.forecast);
  const future = days.filter(day => day.forecast);
  const bridge = history[history.length - 1];
  const historyLine = linePath(history);
  const forecastLine = linePath(bridge ? [bridge, ...future] : future);
  const first = history[0];
  const last = history[history.length - 1];
  const area = first && last ? `${historyLine} L${last.x},${HEIGHT - PAD_Y} L${first.x},${HEIGHT - PAD_Y} Z` : '';
  const ticks = yTicks(top);
  const plotHeight = HEIGHT - PAD_Y * 2;
  const fillId = `forecast-fill-${label.replace(/\s+/g, '-').toLowerCase()}`;

  const showValue = (clientX: number, width: number) => {
    const x = (clientX / width) * WIDTH;
    const span = Math.max(days.length - 1, 1);
    const ratio = Math.min(1, Math.max(0, (x - PAD_X) / (WIDTH - PAD_X * 2)));
    const day = days[Math.round(ratio * span)];
    if (!day) return;
    setHover({
      left: (day.x / WIDTH) * 100,
      top: (day.y / HEIGHT) * 100,
      title: day.label,
      value: day.value,
    });
  };

  return (
    <div className="chart-wrap chart-wrap-plain">
      <div className="chart-axis-row">
      <div className="chart-y-scale" aria-hidden="true">
        {ticks.map(tick => (
          <span key={tick} style={{ top: `${((PAD_Y + (1 - tick / top) * plotHeight) / HEIGHT) * 100}%` }}>{tick}</span>
        ))}
      </div>
      <div className="chart-plot">
      {hover ? <ChartTip left={hover.left} top={hover.top} title={hover.title} rows={[{ label, value: hover.value, color }]} /> : null}
      <svg
        className="activity-chart"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`${label} area chart`}
        onMouseMove={event => {
          const rect = event.currentTarget.getBoundingClientRect();
          showValue(event.clientX - rect.left, rect.width);
        }}
        onMouseLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.34" />
            <stop offset="100%" stopColor={color} stopOpacity="0.03" />
          </linearGradient>
        </defs>
        {ticks.map(tick => {
          const y = PAD_Y + (1 - tick / top) * plotHeight;
          return <line key={tick} className="chart-gridline" x1={PAD_X} x2={WIDTH - PAD_X} y1={y} y2={y} />;
        })}
        {area ? <path d={area} fill={`url(#${fillId})`} /> : null}
        {historyLine ? <path className="chart-line" d={historyLine} style={{ stroke: color }} /> : null}
        {future.length ? <path className="chart-line chart-line-forecast" d={forecastLine} style={{ stroke: color }} /> : null}
        {hover ? <circle cx={(hover.left / 100) * WIDTH} cy={(hover.top / 100) * HEIGHT} r={5} fill="#fff" stroke={color} strokeWidth={3} /> : null}
      </svg>
      </div>
      </div>
      <div className="chart-x-labels area-x-labels">
        <span className="chart-x-spacer" />
        <div className="chart-x-track">
          {days.filter(day => day.monthStart).map(day => (
            <span key={day.label} style={{ left: `${(day.x / WIDTH) * 100}%` }}>{day.label}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

type StatusSeries = { points: MonthValue[]; color: string; label: string };

export function StatusChart({ series, from, to }: { series: StatusSeries[]; from: string; to: string }) {
  const [hover, setHover] = useState<{ left: number; top: number; title: string; rows: { label: string; value: number; color: string }[] } | null>(null);
  if (!from || !to || series.every(item => item.points.length === 0)) return null;
  const built = series.map(item => ({ ...item, drawn: drawnMonths(item.points, from, to, true) }));
  const top = chartMax(Math.max(1, ...built.flatMap(item => item.drawn.map(point => point.value))));
  const plotted = built.map(item => ({ ...item, days: smoothSeries(daySeries(item.drawn, top)) })).filter(item => item.days.length > 0);
  const days = plotted[0]?.days ?? [];
  if (days.length === 0) return null;
  const ticks = yTicks(top);
  const plotHeight = HEIGHT - PAD_Y * 2;

  const showValue = (clientX: number, width: number) => {
    const x = (clientX / width) * WIDTH;
    const span = Math.max(days.length - 1, 1);
    const ratio = Math.min(1, Math.max(0, (x - PAD_X) / (WIDTH - PAD_X * 2)));
    const index = Math.round(ratio * span);
    const day = days[index];
    if (!day) return;
    const highest = plotted.reduce((best, item) => ((item.days[index]?.y ?? HEIGHT) < best ? item.days[index]?.y ?? HEIGHT : best), HEIGHT);
    setHover({
      left: (day.x / WIDTH) * 100,
      top: (highest / HEIGHT) * 100,
      title: day.label,
      rows: plotted.map(item => ({ label: item.label, value: item.days[index]?.value ?? 0, color: item.color })),
    });
  };

  return (
    <div className="chart-wrap chart-wrap-plain">
      <div className="chart-axis-row">
        <div className="chart-y-scale" aria-hidden="true">
          {ticks.map(tick => (
            <span key={tick} style={{ top: `${((PAD_Y + (1 - tick / top) * plotHeight) / HEIGHT) * 100}%` }}>{tick}</span>
          ))}
        </div>
        <div className="chart-plot">
          {hover ? <ChartTip left={hover.left} top={hover.top} title={hover.title} rows={hover.rows} /> : null}
          <svg
            className="activity-chart"
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            preserveAspectRatio="none"
            role="img"
            aria-label="Payment status area chart"
            onMouseMove={event => {
              const rect = event.currentTarget.getBoundingClientRect();
              showValue(event.clientX - rect.left, rect.width);
            }}
            onMouseLeave={() => setHover(null)}
          >
            <defs>
              {plotted.map(item => (
                <linearGradient key={item.label} id={`status-fill-${item.label}-${item.color.slice(1)}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={item.color} stopOpacity="0.22" />
                  <stop offset="100%" stopColor={item.color} stopOpacity="0.02" />
                </linearGradient>
              ))}
            </defs>
            {ticks.map(tick => {
              const y = PAD_Y + (1 - tick / top) * plotHeight;
              return <line key={tick} className="chart-gridline" x1={PAD_X} x2={WIDTH - PAD_X} y1={y} y2={y} />;
            })}
            {plotted.map(item => {
              const history = item.days.filter(day => !day.forecast);
              const future = item.days.filter(day => day.forecast);
              const bridge = history[history.length - 1];
              const historyLine = linePath(history);
              const forecastLine = linePath(bridge ? [bridge, ...future] : future);
              const area = areaPath(history);
              const hovered = hover ? item.days[Math.round(((hover.left / 100) * WIDTH - PAD_X) / (WIDTH - PAD_X * 2) * Math.max(item.days.length - 1, 1))] : undefined;
              return (
                <g key={item.label}>
                  {area ? <path d={area} fill={`url(#status-fill-${item.label}-${item.color.slice(1)})`} /> : null}
                  {historyLine ? <path className="chart-line" d={historyLine} style={{ stroke: item.color }} /> : null}
                  {future.length ? <path className="chart-line chart-line-forecast" d={forecastLine} style={{ stroke: item.color }} /> : null}
                  {hovered ? <circle cx={hovered.x} cy={hovered.y} r={4} fill="#fff" stroke={item.color} strokeWidth={3} /> : null}
                </g>
              );
            })}
          </svg>
        </div>
      </div>
      <div className="chart-x-labels area-x-labels">
        <span className="chart-x-spacer" />
        <div className="chart-x-track">
          {days.filter(day => day.monthStart).map(day => (
            <span key={day.label} style={{ left: `${(day.x / WIDTH) * 100}%` }}>{day.label}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

type DayPoint = { day: string; value: number };
type DaySeries = { label: string; color: string; points: DayPoint[] };

function nextCalendarDay(day: string) {
  const [year, month, date] = day.split('-').map(Number);
  if (!year || !month || !date) return day;
  const next = new Date(year, month - 1, date + 1);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`;
}

function daysInRange(from: string, to: string) {
  const today = todayInIndia();
  const todayKey = `${today.month}-${String(today.day).padStart(2, '0')}`;
  const endMonth = from <= to ? to : from;
  const earliest = nextMonth(endMonth, -5);
  const requestedStart = from <= to ? from : to;
  const startMonth = requestedStart < earliest ? earliest : requestedStart;
  const [endYear, endIndex] = endMonth.split('-').map(Number);
  if (!endYear || !endIndex) return [];
  const monthEnd = `${endMonth}-${String(new Date(endYear, endIndex, 0).getDate()).padStart(2, '0')}`;
  const last = endMonth < today.month ? monthEnd : endMonth === today.month ? todayKey : monthEnd;
  const start = `${startMonth}-01`;
  if (start > last) return [];
  const days: string[] = [];
  let cursor = start;
  while (cursor <= last && days.length < 186) {
    days.push(cursor);
    cursor = nextCalendarDay(cursor);
  }
  return days;
}

function dayLabel(day: string) {
  const [year, month, date] = day.split('-').map(Number);
  if (!year || !month || !date) return day;
  const name = new Intl.DateTimeFormat('en-IN', { month: 'short' }).format(new Date(year, month - 1, 1));
  return `${date} ${name}`;
}

export function DailyChart({ series, from, to }: { series: DaySeries[]; from: string; to: string }) {
  const [hover, setHover] = useState<{ left: number; top: number; title: string; rows: { label: string; value: number; color: string }[] } | null>(null);
  const calendar = !from || !to ? [] : daysInRange(from, to);
  if (calendar.length === 0) return null;
  const plotted = series.map(item => {
    const byDay = new Map(item.points.map(point => [point.day, point.value]));
    return { ...item, values: calendar.map(day => byDay.get(day) ?? 0) };
  });
  const top = chartMax(Math.max(1, ...plotted.flatMap(item => item.values)));
  const plotHeight = HEIGHT - PAD_Y * 2;
  const span = Math.max(calendar.length - 1, 1);
  const coords = calendar.map((day, index) => ({
    day,
    label: dayLabel(day),
    monthStart: day.endsWith('-01'),
    x: calendar.length === 1 ? WIDTH / 2 : PAD_X + (index / span) * (WIDTH - PAD_X * 2),
  }));
  const ticks = yTicks(top);

  const showValue = (clientX: number, width: number) => {
    const x = (clientX / width) * WIDTH;
    const ratio = Math.min(1, Math.max(0, (x - PAD_X) / (WIDTH - PAD_X * 2)));
    const index = Math.round(ratio * span);
    const point = coords[index];
    if (!point) return;
    const rows = plotted.map(item => ({ label: item.label, value: item.values[index] ?? 0, color: item.color }));
    const highest = Math.min(...rows.map(row => PAD_Y + (1 - row.value / top) * plotHeight));
    setHover({ left: (point.x / WIDTH) * 100, top: (highest / HEIGHT) * 100, title: point.label, rows });
  };

  return (
    <div className="chart-wrap chart-wrap-plain">
      <div className="chart-axis-row">
        <div className="chart-y-scale" aria-hidden="true">
          {ticks.map(tick => (
            <span key={tick} style={{ top: `${((PAD_Y + (1 - tick / top) * plotHeight) / HEIGHT) * 100}%` }}>{tick}</span>
          ))}
        </div>
        <div className="chart-plot">
          {hover ? <ChartTip left={hover.left} top={hover.top} title={hover.title} rows={hover.rows} /> : null}
          <svg
            className="activity-chart"
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            preserveAspectRatio="none"
            role="img"
            aria-label="Shifts posted and live each day"
            onMouseMove={event => {
              const rect = event.currentTarget.getBoundingClientRect();
              showValue(event.clientX - rect.left, rect.width);
            }}
            onMouseLeave={() => setHover(null)}
          >
            <defs>
              {plotted.map(item => (
                <linearGradient key={item.label} id={`day-fill-${item.label}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={item.color} stopOpacity="0.28" />
                  <stop offset="100%" stopColor={item.color} stopOpacity="0.03" />
                </linearGradient>
              ))}
            </defs>
            {ticks.map(tick => {
              const y = PAD_Y + (1 - tick / top) * plotHeight;
              return <line key={tick} className="chart-gridline" x1={PAD_X} x2={WIDTH - PAD_X} y1={y} y2={y} />;
            })}
            {plotted.map(item => {
              const rows = coords.map((point, index) => ({
                x: point.x,
                y: PAD_Y + (1 - (item.values[index] ?? 0) / top) * plotHeight,
              }));
              const line = linePath(rows);
              const area = areaPath(rows);
              const hovered = hover ? rows[Math.round(((hover.left / 100) * WIDTH - PAD_X) / (WIDTH - PAD_X * 2) * span)] : undefined;
              return (
                <g key={item.label}>
                  {area ? <path d={area} fill={`url(#day-fill-${item.label})`} /> : null}
                  {line ? <path className="chart-line" d={line} style={{ stroke: item.color }} /> : null}
                  {hovered ? <circle cx={hovered.x} cy={hovered.y} r={4} fill="#fff" stroke={item.color} strokeWidth={3} /> : null}
                </g>
              );
            })}
          </svg>
        </div>
      </div>
      <div className="chart-x-labels area-x-labels">
        <span className="chart-x-spacer" />
        <div className="chart-x-track">
          {coords.filter(point => point.monthStart).map(point => (
            <span key={point.day} style={{ left: `${(point.x / WIDTH) * 100}%` }}>{point.label}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

