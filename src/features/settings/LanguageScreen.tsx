import React, { useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Check, Languages } from 'lucide-react-native';
import { useTheme } from '@/theme';
import { ErrorState, SectionTitle, T, Tap, toast } from '@/ui';
import { Group, Note, prefsQuery, RowsSkeleton, SearchBox, SettingsPage, useSetPrefs } from './parts';

const LANGS = ([
  ['en-US', 'English (US)', 'English, United States'], ['en-GB', 'English (UK)', 'English, United Kingdom'], ['en-IN', 'English (India)', 'English, India'],
  ['hi-IN', 'हिन्दी', 'Hindi'], ['te-IN', 'తెలుగు', 'Telugu'], ['ta-IN', 'தமிழ்', 'Tamil'], ['kn-IN', 'ಕನ್ನಡ', 'Kannada'], ['ml-IN', 'മലയാളം', 'Malayalam'], ['mr-IN', 'मराठी', 'Marathi'], ['bn-IN', 'বাংলা', 'Bengali'], ['gu-IN', 'ગુજરાતી', 'Gujarati'], ['pa-IN', 'ਪੰਜਾਬੀ', 'Punjabi'], ['ur-PK', 'اردو', 'Urdu'],
  ['es-ES', 'Español', 'Spanish'], ['es-MX', 'Español (México)', 'Spanish, Mexico'], ['fr-FR', 'Français', 'French'], ['de-DE', 'Deutsch', 'German'], ['it-IT', 'Italiano', 'Italian'], ['pt-BR', 'Português (Brasil)', 'Portuguese, Brazil'], ['pt-PT', 'Português (Portugal)', 'Portuguese, Portugal'], ['nl-NL', 'Nederlands', 'Dutch'], ['sv-SE', 'Svenska', 'Swedish'], ['pl-PL', 'Polski', 'Polish'], ['uk-UA', 'Українська', 'Ukrainian'], ['ru-RU', 'Русский', 'Russian'], ['el-GR', 'Ελληνικά', 'Greek'], ['tr-TR', 'Türkçe', 'Turkish'],
  ['ar-SA', 'العربية', 'Arabic'], ['he-IL', 'עברית', 'Hebrew'], ['fa-IR', 'فارسی', 'Persian'], ['sw-KE', 'Kiswahili', 'Swahili'],
  ['ja-JP', '日本語', 'Japanese'], ['ko-KR', '한국어', 'Korean'], ['zh-CN', '简体中文', 'Chinese, Simplified'], ['zh-TW', '繁體中文', 'Chinese, Traditional'], ['id-ID', 'Bahasa Indonesia', 'Indonesian'], ['ms-MY', 'Bahasa Melayu', 'Malay'], ['fil-PH', 'Filipino', 'Filipino'], ['th-TH', 'ไทย', 'Thai'], ['vi-VN', 'Tiếng Việt', 'Vietnamese'],
] as const).map(([code, name, english]) => ({ code: code as string, name: name as string, english: english as string }));

export default function LanguageScreen() {
  const { c } = useTheme(); const q = useQuery(prefsQuery); const set = useSetPrefs(); const [text, setText] = useState('');
  const saved = q.data?.preferences.language.appLanguage;
  // The mobile app may store a bare code such as "hi".
  const current = LANGS.find((l) => l.code === saved) ?? LANGS.find((l) => l.code.split('-')[0] === saved?.split('-')[0]);
  const s = text.trim().toLowerCase();
  const list = LANGS.filter((l) => !s || `${l.name} ${l.english} ${l.code}`.toLowerCase().includes(s));
  return (
    <SettingsPage title="Language" subtitle="The language you feel most at home in.">
      <View style={{ gap: 14 }}>
        <Note icon={Languages} title="This website is in English for now">Your choice is saved to your account for the INFLIQ app and for the web once more languages are ready here.</Note>
        <SearchBox value={text} onChange={setText} placeholder="Search languages" />
      </View>
      {!q.data ? <View style={{ marginTop: 20 }}>{q.error ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : <RowsSkeleton />}</View> : (<>
        <SectionTitle>All languages</SectionTitle>
        {list.length === 0 ? <T tone="secondary" align="center" style={{ padding: 28 }}>No language matches "{text.trim()}".</T> : (
          <Group><View role="radiogroup" aria-label="Language">
            {list.map((l, i) => { const on = l.code === current?.code; return (
              <Tap key={l.code} role="radio" aria-checked={on} onPress={() => { if (!on) set.mutate({ language: l.code }, { onSuccess: () => toast.success(`Preferred language saved: ${l.english}`) }); }} style={{ flexDirection: 'row', alignItems: 'center', padding: 14, borderBottomWidth: i === list.length - 1 ? 0 : 1, borderColor: c.hairline }}>
                <View style={{ flex: 1 }}><T weight={on ? 'semibold' : 'medium'} color={on ? c.primaryText : c.text} {...({ lang: l.code } as any)}>{l.name}</T><T size={13} tone="secondary">{l.english}</T></View>{on ? <Check size={19} color={c.primaryText} /> : null}
              </Tap>); })}
          </View></Group>
        )}
      </>)}
    </SettingsPage>
  );
}
