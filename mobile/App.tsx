import React, { useEffect } from 'react';
import { LogBox, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
// Import each weight on its own so only these four font files ship with the app.
import { Archivo_400Regular } from '@expo-google-fonts/archivo/400Regular';
import { Archivo_600SemiBold } from '@expo-google-fonts/archivo/600SemiBold';
import { Archivo_700Bold } from '@expo-google-fonts/archivo/700Bold';
import { Archivo_800ExtraBold } from '@expo-google-fonts/archivo/800ExtraBold';
import { Shell } from './src/Shell';
import { StoreProvider } from './src/store';
import { useMe } from './src/auth';
import { AuthFlow } from './src/screens/Auth';
import { startLive } from './src/live';

// The frosted tab bar and glass cards cast shadows on purpose without a solid background.
// React Native's development tip about that is not useful here.
LogBox.ignoreLogs(['cannot calculate shadow efficiently']);
import { C, LINE } from './src/theme';

export default function App() {
  const [loaded, error] = useFonts({ Archivo_400Regular, Archivo_600SemiBold, Archivo_700Bold, Archivo_800ExtraBold });
  // Events, artists and labels from Resident Advisor start loading while the fonts do.
  useEffect(() => { startLive(); }, []);
  if (!loaded && !error) return <View style={{ flex: 1, backgroundColor: C.bg }} />;
  return (
    <SafeAreaProvider>
      <View style={st.page}>
        <View style={st.phone}>
          <Main />
        </View>
      </View>
    </SafeAreaProvider>
  );
}

// Signed out: welcome, create an account, sign in. Signed in: the app, with that account's own data.
function Main() {
  const me = useMe();
  if (!me) return <AuthFlow />;
  return (
    <StoreProvider key={me.id}>
      <Shell />
    </StoreProvider>
  );
}

// On a phone this fills the screen. In the web preview it keeps the app at phone width.
const st = StyleSheet.create({
  page: { flex: 1, alignItems: 'center', backgroundColor: Platform.OS === 'web' ? '#1c1c1f' : C.bg },
  phone: {
    flex: 1,
    width: '100%',
    ...(Platform.OS === 'web' ? { maxWidth: 430, borderLeftWidth: 1, borderRightWidth: 1, borderColor: LINE } : null),
  },
});
