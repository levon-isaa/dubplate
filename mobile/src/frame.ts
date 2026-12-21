import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Sizes of the app frame (frosted header and floating tab bar), shared by the Shell and by screens
// that fill the visible area, like Scan.
export const HEADER_H = 52;
export const TABBAR_H = 64;

export function useFrame() {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const headerH = insets.top + HEADER_H;
  const tabBottom = Math.max(insets.bottom - 8, 12);
  const top = headerH + 6;
  const bottom = tabBottom + TABBAR_H + 32;
  // body: the height between the header and the tab bar, inside the page's padding.
  return { insets, width, height, headerH, tabBottom, top, bottom, body: height - top - bottom };
}
