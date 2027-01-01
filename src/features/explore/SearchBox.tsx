import React, { useEffect, useState } from 'react';
import { TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { Search, X } from 'lucide-react-native';
import { useTheme } from '@/theme';
import { IconButton } from '@/ui';

type Props = Omit<TextInputProps, 'style' | 'value' | 'onChangeText' | 'onChange'> & { label: string; value: string; onChange: (v: string) => void; onKey?: (key: string, e: { preventDefault: () => void }) => void; big?: boolean; inputRef?: React.Ref<any>; style?: StyleProp<ViewStyle>; combobox?: { open: boolean; listId: string; activeId?: string } };
/** Search field with a clear button. `label` is the accessible name. */
export function SearchBox({ label, value, onChange, onKey, big, inputRef, style, combobox, ...p }: Props) {
  const { c } = useTheme(); const [focus, setFocus] = useState(false); const h = big ? 54 : 46;
  const aria = combobox ? { role: 'combobox', 'aria-expanded': combobox.open, 'aria-controls': combobox.listId, 'aria-activedescendant': combobox.activeId, 'aria-autocomplete': 'list' } : null;
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 10, height: h, borderRadius: h / 2, paddingLeft: 18, paddingRight: 6, backgroundColor: focus ? c.bg : c.elevated, borderWidth: 1.5, borderColor: focus ? c.primaryText : 'transparent' }, focus && ({ boxShadow: `0 0 0 4px ${c.primarySoft}` } as any), style]}>
      <Search size={big ? 21 : 18} color={focus ? c.primaryText : c.muted} />
      <TextInput ref={inputRef} aria-label={label} placeholderTextColor={c.muted} autoCorrect={false} autoCapitalize="none" enterKeyHint="search" {...(aria as any)} {...p} value={value} onChangeText={onChange}
        onKeyPress={(e) => onKey?.(e.nativeEvent.key, e as any)} onFocus={(e) => { setFocus(true); p.onFocus?.(e); }} onBlur={(e) => { setFocus(false); p.onBlur?.(e); }}
        style={{ flex: 1, minWidth: 0, height: h - 4, color: c.text, fontFamily: 'DMSans_400Regular', fontSize: big ? 17 : 15, outlineStyle: 'none' } as any} />
      {value ? <IconButton size={34} label="Clear search" onPress={() => onChange('')} icon={<X size={17} color={c.text2} />} /> : null}
    </View>
  );
}

export function useDebounced<V>(value: V, ms = 260): V {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}
