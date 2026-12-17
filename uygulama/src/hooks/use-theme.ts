import { Colors } from '@/constants/theme';
import { useGorunum } from '@/lib/gorunum';

/* Seçili görünümün renkleri (varsayılan açık tema, sitedeki gibi). */
export function useTheme() {
  return Colors[useGorunum().sema];
}
