import { useEffect, useRef, useState } from 'react';

/** Measure container width so Recharts gets a real pixel width (avoids -1 size errors). */
export function useContainerWidth(minWidth = 200) {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);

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

  return { ref, width: Math.max(width, minWidth), ready: width > 0 };
}
