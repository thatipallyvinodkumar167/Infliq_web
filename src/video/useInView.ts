import { useEffect, useRef, useState } from 'react';
/** Attach `ref` to a View. inView flips at `threshold` visibility; near is true within one viewport (use it to preload). */
export function useInView<T = any>(threshold = 0.6) {
  const ref = useRef<T>(null);
  const [inView, setIn] = useState(false);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const n = ref.current as unknown as Element | null;
    if (!n) return;
    const a = new IntersectionObserver(([e]) => setIn(e.intersectionRatio >= threshold), { threshold: [0, threshold] });
    const b = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: '100% 0px' });
    a.observe(n); b.observe(n);
    return () => { a.disconnect(); b.disconnect(); };
  }, [threshold]);
  return { ref, inView, near };
}
