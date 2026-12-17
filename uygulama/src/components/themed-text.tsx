import { StyleSheet, Text, type TextProps } from 'react-native';

import { ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ThemedTextProps = TextProps & {
  type?: 'default' | 'title' | 'subtitle' | 'heading' | 'small' | 'smallBold' | 'tiny' | 'link';
  themeColor?: ThemeColor;
};

export function ThemedText({ style, type = 'default', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();
  const renk = type === 'link' && !themeColor ? theme.brand : theme[themeColor ?? 'text'];
  return <Text style={[{ color: renk }, styles[type], style]} {...rest} />;
}

const styles = StyleSheet.create({
  default: { fontSize: 16, lineHeight: 23, fontWeight: 400 },
  title: { fontSize: 30, lineHeight: 36, fontWeight: 800 },
  subtitle: { fontSize: 22, lineHeight: 28, fontWeight: 700 },
  heading: { fontSize: 17, lineHeight: 23, fontWeight: 700 },
  small: { fontSize: 14, lineHeight: 20, fontWeight: 400 },
  smallBold: { fontSize: 14, lineHeight: 20, fontWeight: 700 },
  tiny: { fontSize: 12, lineHeight: 16, fontWeight: 500 },
  link: { fontSize: 15, lineHeight: 22, fontWeight: 600 },
});
