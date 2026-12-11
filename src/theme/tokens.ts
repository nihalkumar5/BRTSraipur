// Clean Transit design system: the only place colours, type, spacing and radii are defined.
import { Platform, TextStyle } from 'react-native';
import { FONT } from './typography';

export const color = {
  bg: '#F5F6F8',
  surface: '#FFFFFF',
  surfaceMuted: '#F0F2F5',
  border: '#E3E6EB',
  borderStrong: '#CDD2DA',

  text: '#0B1220',
  textSecondary: '#475467',
  textTertiary: '#667085',
  textOnPrimary: '#FFFFFF',

  primary: '#1F4FD8',
  primaryPressed: '#1A43B8',
  primarySoft: '#EBF0FD',
  primaryDeep: '#0B2A8A',

  success: '#067647',
  successSoft: '#E6F4EC',
  warning: '#B54708',
  warningSoft: '#FEF3E6',
  danger: '#C4320A',
  dangerSoft: '#FDEDE8',

  scrim: 'rgba(11, 18, 32, 0.45)',
};

// Each route family keeps one colour everywhere in the app.
const ROUTE_FAMILY: Record<string, string> = {
  '1': '#1F4FD8', // BRT 1xx trunk
  '2': '#D92D20', // BRT 2xx city connector
  '3': '#0E9F6E', // Feeder 3xx
  '4': '#7A5AF8', // Feeder 4xx
  '5': '#DC6803', // Feeder 5xx
};

export function routeColor(route?: string | null): string {
  const digit = (route || '').match(/\d/)?.[0];
  return (digit && ROUTE_FAMILY[digit]) || color.textSecondary;
}

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 };
export const radius = { sm: 10, md: 16, lg: 24, pill: 999 };

const w = (weight: TextStyle['fontWeight']) => (Platform.OS === 'web' ? { fontWeight: weight } : {});

// Six sizes only: 13 / 15 / 17 / 20 / 28 / 40
export const type = {
  display: { fontFamily: FONT.extraBold, fontSize: 40, lineHeight: 44, letterSpacing: -1.2, ...w('800') } as TextStyle,
  title: { fontFamily: FONT.bold, fontSize: 28, lineHeight: 34, letterSpacing: -0.6, ...w('700') } as TextStyle,
  heading: { fontFamily: FONT.bold, fontSize: 20, lineHeight: 26, letterSpacing: -0.3, ...w('700') } as TextStyle,
  bodyStrong: { fontFamily: FONT.semiBold, fontSize: 17, lineHeight: 24, letterSpacing: -0.2, ...w('600') } as TextStyle,
  body: { fontFamily: FONT.regular, fontSize: 15, lineHeight: 22, ...w('400') } as TextStyle,
  bodyMedium: { fontFamily: FONT.semiBold, fontSize: 15, lineHeight: 22, ...w('600') } as TextStyle,
  caption: { fontFamily: FONT.medium, fontSize: 13, lineHeight: 18, ...w('500') } as TextStyle,
  captionStrong: { fontFamily: FONT.bold, fontSize: 13, lineHeight: 18, ...w('700') } as TextStyle,
  overline: { fontFamily: FONT.bold, fontSize: 13, lineHeight: 18, letterSpacing: 0.4, ...w('700') } as TextStyle,
};

export const shadow = Platform.select({
  web: { boxShadow: '0 1px 2px rgba(16, 24, 40, 0.06), 0 1px 3px rgba(16, 24, 40, 0.08)' } as any,
  default: {
    shadowColor: '#101828',
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
});

export const MIN_TOUCH = 44;
