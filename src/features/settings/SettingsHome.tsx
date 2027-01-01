import React from 'react';
import { useLayout } from '@/theme';
import { Page } from '@/ui';
import PersonalScreen from './PersonalScreen';
import { SettingsNav } from './SettingsNav';

export default function SettingsHome() {
  const { isDesktop } = useLayout();
  return isDesktop ? <PersonalScreen /> : <Page title="Settings" back width={640}><SettingsNav /></Page>;
}
