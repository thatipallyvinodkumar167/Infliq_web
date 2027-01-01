import { useEffect, useState } from 'react';
/** True only once `on` has held for `ms`. Stops spinners and icons from flashing. */
export function useDelayed(on: boolean, ms: number) {
  const [v, setV] = useState(false);
  useEffect(() => {
    if (!on) { setV(false); return; }
    const t = setTimeout(() => setV(true), ms);
    return () => clearTimeout(t);
  }, [on, ms]);
  return on && v;
}
