import { useEffect } from 'react';
import { toast } from '@/ui/toast';
/** Says when the connection drops and when it is back. */
export function useConnection() {
  useEffect(() => {
    let lost = false;
    const off = () => { lost = true; toast.error('You are offline. Some things will not load until you reconnect.'); };
    const on = () => { if (lost) toast.success('You are back online.'); lost = false; };
    window.addEventListener('offline', off); window.addEventListener('online', on);
    return () => { window.removeEventListener('offline', off); window.removeEventListener('online', on); };
  }, []);
}
