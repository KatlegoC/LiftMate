import { useEffect, useId, useMemo, useState } from 'react';

export type DottedMapData = {
  width: number;
  height: number;
  points: number[][];
  cities: Record<string, { x: number; y: number }>;
};

export type MapRoute = { from: string; to: string };

export type MapLabel = {
  city: string;
  text: string;
  side?: 'top' | 'bottom' | 'left' | 'right';
};

interface RouteMapProps {
  data: DottedMapData;
  routes?: MapRoute[];
  labels?: MapLabel[];
  lineColor?: string;
  dotColor?: string;
  dotRadius?: number;
  animationDuration?: number;
  labelClassName?: string;
  className?: string;
}

const STAGGER = 0.3;
const PAUSE = 2;
const EASE_IN_OUT = '0.42 0 0.58 1';
const LINEAR = '0 0 1 1';

const LABEL_OFFSET: Record<NonNullable<MapLabel['side']>, string> = {
  top: 'translate(-50%, calc(-100% - 10px))',
  bottom: 'translate(-50%, 10px)',
  left: 'translate(calc(-100% - 10px), -50%)',
  right: 'translate(10px, -50%)',
};

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return reduced;
}

function dotsPath(points: number[][], r: number) {
  return points.map(([x, y]) => `M${x - r},${y}a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 ${-2 * r},0`).join('');
}

function curve(start: { x: number; y: number }, end: { x: number; y: number }) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy) || 1;
  let nx = -dy / length;
  let ny = dx / length;
  if (ny > 0) {
    nx = -nx;
    ny = -ny;
  }
  const bend = length * 0.28;
  const cx = (start.x + end.x) / 2 + nx * bend;
  const cy = (start.y + end.y) / 2 + ny * bend;
  return `M ${start.x} ${start.y} Q ${cx} ${cy} ${end.x} ${end.y}`;
}

export function RouteMap({
  data,
  routes = [],
  labels = [],
  lineColor = '#3ecf8e',
  dotColor = 'rgba(255, 255, 255, 0.16)',
  dotRadius = 0.24,
  animationDuration = 2,
  labelClassName = '',
  className = '',
}: RouteMapProps) {
  const id = useId().replace(/:/g, '');
  const reduceMotion = usePrefersReducedMotion();
  const dots = useMemo(() => dotsPath(data.points, dotRadius), [data.points, dotRadius]);

  const paths = routes
    .map((route) => {
      const start = data.cities[route.from];
      const end = data.cities[route.to];
      return start && end ? { key: `${route.from}-${route.to}`, d: curve(start, end) } : null;
    })
    .filter((path): path is { key: string; d: string } => path !== null);

  const pinned = [...new Set(routes.flatMap((route) => [route.from, route.to]))].filter((city) => data.cities[city]);

  const totalTime = paths.length * STAGGER + animationDuration;
  const cycle = totalTime + PAUSE;
  const resetAt = totalTime / cycle;
  const splines = [LINEAR, EASE_IN_OUT, LINEAR, LINEAR].join(';');

  return (
    <div className={`relative ${className}`} style={{ aspectRatio: `${data.width} / ${data.height}` }} aria-hidden="true">
      <svg viewBox={`0 0 ${data.width} ${data.height}`} className="absolute inset-0 h-full w-full overflow-visible">
        <defs>
          <linearGradient id={`${id}-line`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={lineColor} stopOpacity="0" />
            <stop offset="12%" stopColor={lineColor} stopOpacity="1" />
            <stop offset="88%" stopColor={lineColor} stopOpacity="1" />
            <stop offset="100%" stopColor={lineColor} stopOpacity="0" />
          </linearGradient>
        </defs>

        <path d={dots} fill={dotColor} />

        {paths.map((path, index) => {
          const start = (index * STAGGER) / cycle;
          const end = (index * STAGGER + animationDuration) / cycle;
          const keyTimes = `0;${start.toFixed(3)};${end.toFixed(3)};${resetAt.toFixed(3)};1`;
          return (
            <g key={path.key}>
              <path
                d={path.d}
                fill="none"
                stroke={`url(#${id}-line)`}
                strokeWidth={0.16}
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray="1 1"
                strokeDashoffset={reduceMotion ? 0 : 1}
              >
                {!reduceMotion && (
                  <animate
                    attributeName="stroke-dashoffset"
                    dur={`${cycle}s`}
                    repeatCount="indefinite"
                    values="1;1;0;0;1"
                    keyTimes={keyTimes}
                    calcMode="spline"
                    keySplines={splines}
                  />
                )}
              </path>
              {!reduceMotion && (
                <circle r={0.7} fill={lineColor} opacity={0}>
                  <animateMotion
                    dur={`${cycle}s`}
                    repeatCount="indefinite"
                    path={path.d}
                    keyPoints="0;0;1;1;1"
                    keyTimes={keyTimes}
                    calcMode="spline"
                    keySplines={splines}
                  />
                  <animate attributeName="opacity" dur={`${cycle}s`} repeatCount="indefinite" values="0;0;1;0;0" keyTimes={keyTimes} />
                </circle>
              )}
            </g>
          );
        })}

        {pinned.map((city, index) => {
          const { x, y } = data.cities[city];
          const begin = `${(index % 4) * 0.5}s`;
          return (
            <g key={city}>
              {!reduceMotion && (
                <circle cx={x} cy={y} r={0.7} fill={lineColor} opacity={0}>
                  <animate attributeName="r" from="0.7" to="2.6" dur="2s" begin={begin} repeatCount="indefinite" />
                  <animate attributeName="opacity" from="0.5" to="0" dur="2s" begin={begin} repeatCount="indefinite" />
                </circle>
              )}
              <circle cx={x} cy={y} r={0.7} fill={lineColor} />
            </g>
          );
        })}
      </svg>

      {labels.map((label, index) => {
        const point = data.cities[label.city];
        if (!point) return null;
        return (
          <span
            key={label.city}
            className={`absolute whitespace-nowrap rounded-md border border-edge bg-surface/90 px-1.5 py-0.5 text-[11px] font-medium leading-4 text-ink shadow-[0_4px_12px_rgba(0,0,0,0.4)] backdrop-blur ${
              reduceMotion ? '' : 'animate-lm-fade-in'
            } ${labelClassName}`}
            style={{
              left: `${(point.x / data.width) * 100}%`,
              top: `${(point.y / data.height) * 100}%`,
              transform: LABEL_OFFSET[label.side || 'top'],
              animationDelay: `${0.3 + index * 0.25}s`,
            }}
          >
            {label.text}
          </span>
        );
      })}
    </div>
  );
}

export default RouteMap;
