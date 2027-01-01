import { useRouter } from 'expo-router';
import { useAuth } from '@/auth/store';
import { Policy } from '@/features/settings/PolicyScreen';
import { Button } from '@/ui';

/** Public address for "how do I delete my account", as app stores require. Deleting itself needs a login. */
export default function DeleteAccountPage() {
  const router = useRouter(); const authed = useAuth((s) => s.status) === 'authed';
  return (
    <Policy slug="account-deletion-policy">
      <Button title={authed ? 'Delete my account' : 'Log in to delete my account'} variant="secondary" onPress={() => router.push((authed ? '/settings/tools' : '/login?next=/settings/tools') as any)} />
    </Policy>
  );
}
