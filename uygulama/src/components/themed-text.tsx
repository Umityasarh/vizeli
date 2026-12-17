import { StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';

import { ThemeColor, yaziAilesi } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ThemedTextProps = TextProps & {
  type?: 'default' | 'title' | 'subtitle' | 'heading' | 'small' | 'smallBold' | 'tiny' | 'link' | 'eyebrow';
  themeColor?: ThemeColor;
};

const BASLIK = new Set(['title', 'subtitle', 'heading']);

/* Yazı tipi, sitedeki gibi: başlıklar Bricolage Grotesque, metin Nunito Sans. Kalınlık (fontWeight) verildiyse
 * o kalınlığın yazı tipi dosyası seçilir; aksi halde telefon sahte kalın çizerdi. */
export function ThemedText({ style, type = 'default', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();
  const renk = type === 'link' && !themeColor ? theme.brand : theme[themeColor ?? 'text'];
  const duz = StyleSheet.flatten([styles[type], style]) as TextStyle;
  const aile = duz.fontFamily ?? yaziAilesi(BASLIK.has(type) ? 'baslik' : 'govde', duz.fontWeight);
  return <Text style={[{ color: renk }, duz, { fontFamily: aile, fontWeight: undefined }]} {...rest} />;
}

const styles = StyleSheet.create({
  default: { fontSize: 16, lineHeight: 23, fontWeight: 400 },
  title: { fontSize: 30, lineHeight: 35, fontWeight: 800, letterSpacing: -0.4 },
  subtitle: { fontSize: 22, lineHeight: 27, fontWeight: 800, letterSpacing: -0.2 },
  heading: { fontSize: 18, lineHeight: 23, fontWeight: 700 },
  small: { fontSize: 14, lineHeight: 20, fontWeight: 400 },
  smallBold: { fontSize: 14, lineHeight: 20, fontWeight: 700 },
  tiny: { fontSize: 12, lineHeight: 16, fontWeight: 500 },
  link: { fontSize: 15, lineHeight: 22, fontWeight: 700 },
  eyebrow: { fontSize: 12, lineHeight: 16, fontWeight: 800, letterSpacing: 1.2, textTransform: 'uppercase' },
});
