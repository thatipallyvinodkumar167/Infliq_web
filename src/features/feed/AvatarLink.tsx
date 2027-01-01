import React from 'react';
import type { UserSummary } from '@/api/types';
import { Avatar, Tap } from '@/ui';
/** Avatar linked to the profile. `<Avatar link>` sits on a text baseline and drops a few pixels inside rows. */
export function AvatarLink({ user, size }: { user: UserSummary | null; size: number }) {
  return user ? <Tap href={`/u/${user.username}`} hover={false} aria-label={`${user.username}'s profile`} style={{ width: size, height: size, borderRadius: size }}><Avatar user={user} size={size} /></Tap> : <Avatar size={size} />;
}
