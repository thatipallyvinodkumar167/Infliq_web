/** INFLIQ design tokens (from the Figma Mobile-Light / Mobile-Dark variables), extended for desktop web. */
export const light = {
  bg: '#FFFFFF', subtle: '#F9FAFB', card: '#FFFFFF', elevated: '#F3F4F6', hover: '#F2F1F7',
  border: '#D0D5DD', hairline: '#EAECF0',
  text: '#101828', text2: '#667085', muted: '#667085',
  primary: '#5F03FF', primaryPressed: '#4B02CC', primarySoft: '#F1EAFF', primaryText: '#5F03FF', onPrimary: '#FFFFFF',
  like: '#FF3B5C', success: '#067647', danger: '#D92D20', warning: '#B54708',
  overlay: 'rgba(12,14,28,0.62)', skeleton: '#EEF0F4', shadow: 'rgba(16,24,40,0.10)',
};
export type Palette = typeof light;
export const dark: Palette = {
  bg: '#0B0D18', subtle: '#111526', card: '#111526', elevated: '#1C2237', hover: '#171C30',
  border: '#2D354C', hairline: '#1E2438',
  text: '#F8FAFC', text2: '#A7B0C0', muted: '#8E97A8',
  primary: '#5F03FF', primaryPressed: '#7526FF', primarySoft: '#241A4D', primaryText: '#A98BFF', onPrimary: '#FFFFFF',
  like: '#FF4D6D', success: '#32D583', danger: '#F97066', warning: '#FDB022',
  overlay: 'rgba(4,5,12,0.76)', skeleton: '#1A2034', shadow: 'rgba(0,0,0,0.45)',
};
/** "Increase contrast" in Accessibility settings: stronger secondary text, borders and links. */
export const highContrast = {
  light: { ...light, text: '#000000', text2: '#344054', muted: '#344054', border: '#667085', hairline: '#98A2B3', primaryText: '#4300B8' } as Palette,
  dark: { ...dark, text: '#FFFFFF', text2: '#E4E7EC', muted: '#D0D5DD', border: '#7A859C', hairline: '#4A5470', primaryText: '#C9B6FF' } as Palette,
};
export const gradients = {
  brand: ['#13197D', '#5D25B4'] as const,
  hero: ['#001487', '#7040BD'] as const,
  violet: ['#5F03FF', '#9B62FF'] as const,
  coral: ['#FF4F64', '#FF9363'] as const,
  /** Unseen story ring: brand lime into violet, as on the Figma profile avatar. */
  ring: ['#EAFF00', '#5F03FF'] as const,
};
export const accents = { cyan: '#00B2FF', lime: '#EAFF00' };
export const radius = { sm: 8, button: 10, input: 14, card: 20, sheet: 28, full: 9999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const font = {
  regular: 'DMSans_400Regular', medium: 'DMSans_500Medium', semibold: 'DMSans_600SemiBold',
  bold: 'DMSans_700Bold', extrabold: 'DMSans_800ExtraBold',
};
/** Shell breakpoints. */
export const bp = { tablet: 768, desktop: 1100, wide: 1280 };
