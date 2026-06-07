import { useEffect, useRef, useState } from 'react';

/** Measure container width for charts — avoids ResponsiveContainer sizing bugs. */
export function useChartWidth(defaultWidth = 400) {
  const ref = useRef(null);
  const [width, setWidth] = useState(defaultWidth);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const measure = () => {
      const next = el.offsetWidth;
      if (next > 0) setWidth(next);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    window.addEventListener('resize', measure);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  return { ref, width: Math.max(width, 280) };
}
