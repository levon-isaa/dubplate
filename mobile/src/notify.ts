import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

// Local notifications on this phone: release alerts, "matched later", and new IDs from artists you follow.
// With accounts and a server these would be push notifications from the backend.

const web = Platform.OS === 'web';

if (!web) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

export async function allowNotifications(): Promise<boolean> {
  if (web) return false;
  try {
    const now = await Notifications.getPermissionsAsync();
    if (now.granted) return true;
    if (!now.canAskAgain) return false;
    return (await Notifications.requestPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

export type Go = { track?: number; tab?: 'ids' | 'nights' };

export function notify(title: string, body: string, go: Go = {}) {
  if (web) return;
  Notifications.scheduleNotificationAsync({ content: { title, body, data: go }, trigger: null }).catch(() => {});
}

export function onNotificationTap(cb: (go: Go) => void) {
  if (web) return () => {};
  const go = (r: Notifications.NotificationResponse) => cb((r.notification.request.content.data ?? {}) as Go);
  // A tap that launched the app from closed arrives before this listener exists, so handle it once here.
  try {
    const first = Notifications.getLastNotificationResponse();
    if (first) { Notifications.clearLastNotificationResponse(); go(first); }
  } catch {}
  const sub = Notifications.addNotificationResponseReceivedListener(go);
  return () => sub.remove();
}
