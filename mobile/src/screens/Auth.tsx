import React, { useEffect, useRef, useState } from 'react';
import {
  Alert, Animated, Easing, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputInstance, TextInputProps, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import Svg, { Circle } from 'react-native-svg';
import { Dither } from '../components/Dither';
import { Glass, TopEdge } from '../components/Glass';
import { useReduceMotion } from '../components/motion';
import { Arrow, Avatar, Btn, Check, Press, Title } from '../components/ui';
import { Logo } from '../components/Logo';
import { MIN_PASSWORD, emailOk, signIn, signUp } from '../auth';
import { LABEL } from '../data';
import { LABEL_ID, useLive } from '../live';
import { HEADER_H, useFrame } from '../frame';
import { C, F, P, T } from '../theme';

// Before the app: welcome, create an account (fan, or artist and label), and sign in.
// Accounts live on this phone for now (src/auth.ts). Each step slides in from the right; back slides it out.

type Step = 'welcome' | 'role' | 'label' | 'details' | 'signin';
type Role = 'fan' | 'label';

export function AuthFlow() {
  const [stack, setStack] = useState<Step[]>(['welcome']);
  const [dir, setDir] = useState<1 | -1>(1);
  const [role, setRole] = useState<Role>('fan');
  const step = stack[stack.length - 1];
  const go = (s: Step) => { setDir(1); setStack((st) => [...st, s]); };
  const back = () => { setDir(-1); setStack((st) => (st.length > 1 ? st.slice(0, -1) : st)); };
  const restart = (s: Step) => { setDir(1); setStack(['welcome', s]); };

  let body: React.ReactNode;
  if (step === 'welcome') body = <Welcome onCreate={() => go('role')} onSignIn={() => go('signin')} />;
  else if (step === 'role') body = <RoleStep onPick={(r) => { setRole(r); go(r === 'label' ? 'label' : 'details'); }} onSignIn={() => restart('signin')} />;
  else if (step === 'label') body = <LabelStep onNext={() => go('details')} />;
  else if (step === 'details') body = <Details role={role} />;
  else body = <SignIn onCreate={() => restart('role')} />;

  return (
    <View style={st.root}>
      <Slide key={`${stack.length}:${step}`} dir={dir} fade={step !== 'welcome'}>{body}</Slide>
      {stack.length > 1 && <BackBtn onPress={back} />}
    </View>
  );
}

// Steps slide and fade in. Welcome only slides: its Liquid Glass does not draw under a fading parent.
function Slide({ dir, fade, children }: { dir: 1 | -1; fade: boolean; children: React.ReactNode }) {
  const reduce = useReduceMotion();
  const enter = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: reduce ? 180 : 300, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [enter, reduce]);
  const x = enter.interpolate({ inputRange: [0, 1], outputRange: [reduce ? 0 : dir * 48, 0] });
  return <Animated.View style={[st.flex, { opacity: fade ? enter : 1, transform: [{ translateX: x }] }]}>{children}</Animated.View>;
}

function BackBtn({ onPress }: { onPress: () => void }) {
  const { insets } = useFrame();
  return (
    <Press onPress={onPress} haptic accessibilityRole="button" accessibilityLabel="Back" hitSlop={10} style={[st.back, { top: insets.top + 8 }]}>
      <Arrow dir="w" size={18} />
    </Press>
  );
}

// ---------- Welcome: the Scan halftone as the cover ----------

const quiet = new Animated.Value(0);

function Welcome({ onCreate, onSignIn }: { onCreate: () => void; onSignIn: () => void }) {
  const { width, height, insets } = useFrame();
  return (
    <View style={st.flex}>
      {/* The halftone runs unbroken under everything. The logo and the words sit on Liquid Glass, like on Scan. */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Dither width={width} height={height} mode="rest" color={P.lime} word={null} level={quiet} midY={height * 0.32} pressed={false} />
      </View>
      <TopEdge height={insets.top + 18} />
      <View style={[st.brand, { top: insets.top + (HEADER_H - 40) / 2 }]} accessible accessibilityRole="header" accessibilityLabel="Dubplate">
        <Glass radius={20} />
        <Logo size={22} />
        <Text style={st.brandT}>Dubplate</Text>
      </View>
      <View style={[st.welcome, { paddingBottom: insets.bottom + 10 }]}>
        <View style={st.card}>
          <Glass radius={28} />
          <Title a="Know the ID" b="before it drops." size={46} toneColor={P.lime} />
          <Text style={[T.sub, st.lead]}>Scan unreleased techno in the club. Join the list, and hear the day it comes out.</Text>
          <Btn label="Create account" onPress={onCreate} style={st.main} />
          <SignInLine onPress={onSignIn} />
        </View>
      </View>
    </View>
  );
}

function SignInLine({ onPress, q = 'Have an account?', a = 'Sign in' }: { onPress: () => void; q?: string; a?: string }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button" accessibilityLabel={`${q} ${a}`} style={st.line}>
      <Text style={st.lineQ}>{q} <Text style={st.lineA}>{a}</Text></Text>
    </Pressable>
  );
}

// ---------- Sign up ----------

function Page({ children }: { children: React.ReactNode }) {
  const { insets } = useFrame();
  return (
    <KeyboardAvoidingView style={st.flex} behavior="padding">
      <ScrollView
        style={st.flex}
        contentContainerStyle={[st.page, { paddingTop: insets.top + 70, paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function RoleStep({ onPick, onSignIn }: { onPick: (r: Role) => void; onSignIn: () => void }) {
  return (
    <Page>
      <Title a="How will you" b="use Dubplate?" size={44} toneColor={P.lime} />
      <View style={{ height: 26 }} />
      <Choice
        icon={<View style={st.ico}><Logo size={24} /></View>}
        title="I'm a fan"
        sub="Scan IDs in the club, join release lists, find techno nights."
        onPress={() => onPick('fan')}
      />
      <Choice
        icon={<View style={st.ico}><Record /></View>}
        title="I make music or run a label"
        sub="Upload unreleased tracks, see who is waiting, send release alerts. You can scan as a fan too."
        onPress={() => onPick('label')}
      />
      <SignInLine onPress={onSignIn} />
    </Page>
  );
}

function Record() {
  return (
    <Svg width={26} height={26} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={9.5} fill="none" stroke={P.lime} strokeWidth={2} />
      <Circle cx={12} cy={12} r={5.5} fill="none" stroke={P.lime} strokeWidth={1.2} strokeOpacity={0.6} />
      <Circle cx={12} cy={12} r={1.6} fill={P.lime} />
    </Svg>
  );
}

function Choice({ icon, title, sub, onPress }: { icon: React.ReactNode; title: string; sub: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} haptic sink={0.98} accessibilityRole="button" accessibilityLabel={`${title}. ${sub}`} style={st.choice}>
      {icon}
      <View style={st.flex}>
        <Text style={st.choiceT}>{title}</Text>
        <Text style={st.choiceS}>{sub}</Text>
      </View>
      <Arrow dir="e" size={18} color={C.sub} />
    </Press>
  );
}

function LabelStep({ onNext }: { onNext: () => void }) {
  const L = useLive();
  return (
    <Page>
      <Title a="Your label" b="in the pilot" size={44} toneColor={P.lime} />
      <Text style={[T.sub, st.lead]}>Dubplate is starting in Yerevan and Tbilisi with one label. More labels join soon with the founding offer.</Text>
      <View style={[st.choice, st.choiceOn]} accessible accessibilityLabel={`${LABEL}, pilot label, selected`}>
        <Avatar name={LABEL} color={P.lime} size={48} image={L.labels[LABEL_ID]?.image} />
        <View style={st.flex}>
          <Text style={st.choiceT}>{LABEL}</Text>
          <Text style={st.choiceS}>Pilot label - vault, fans waiting, promos</Text>
        </View>
        <View style={st.tick}><Check size={14} color={P.ink} /></View>
      </View>
      <Btn label="Continue" onPress={onNext} style={st.main} />
    </Page>
  );
}

function Details({ role }: { role: Role }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [tried, setTried] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const emailRef = useRef<TextInputInstance>(null);
  const pwRef = useRef<TextInputInstance>(null);

  const bad = {
    name: !name.trim() && 'Add your name.',
    email: !emailOk(email) && 'That email does not look right.',
    pw: pw.length < MIN_PASSWORD && `At least ${MIN_PASSWORD} characters.`,
  };
  const submit = async () => {
    setTried(true);
    setErr(null);
    if (bad.name || bad.email || bad.pw) { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {}); return; }
    setBusy(true);
    const e = await signUp({ name, email, password: pw, label: role === 'label' ? LABEL : undefined });
    setBusy(false);
    if (e) { setErr(e); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {}); return; }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  };

  return (
    <Page>
      <Title a="Create your" b="account" size={44} toneColor={P.lime} />
      <Field
        label="Your name"
        value={name}
        onChangeText={setName}
        error={tried && bad.name}
        placeholder={role === 'label' ? 'You, not the label' : 'What should we call you?'}
        textContentType="name"
        autoComplete="name"
        autoCapitalize="words"
        returnKeyType="next"
        onSubmitEditing={() => emailRef.current?.focus()}
        submitBehavior="submit"
      />
      <Field
        inputRef={emailRef}
        label="Email"
        value={email}
        onChangeText={setEmail}
        error={tried && bad.email}
        placeholder="you@example.com"
        textContentType="emailAddress"
        autoComplete="email"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="next"
        onSubmitEditing={() => pwRef.current?.focus()}
        submitBehavior="submit"
      />
      <Field
        inputRef={pwRef}
        label="Password"
        value={pw}
        onChangeText={setPw}
        error={tried && bad.pw}
        placeholder={`At least ${MIN_PASSWORD} characters`}
        secure
        // Not "newPassword": closing iOS's strong password sheet left the field unmasked.
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      {!!err && <Text style={st.formErr} accessibilityLiveRegion="polite">{err}</Text>}
      <Btn label={busy ? 'Creating account' : 'Create account'} onPress={submit} disabled={busy} style={st.main} />
      <Text style={st.fine}>Your account stays on this phone for now. Nothing is sent anywhere.</Text>
    </Page>
  );
}

// ---------- Sign in ----------

function SignIn({ onCreate }: { onCreate: () => void }) {
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const pwRef = useRef<TextInputInstance>(null);

  const submit = async () => {
    setErr(null);
    if (!email.trim() || !pw) { setErr('Enter your email and password.'); return; }
    setBusy(true);
    const e = await signIn(email, pw);
    setBusy(false);
    if (e) { setErr(e); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {}); return; }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  };
  const forgot = () => Alert.alert(
    'Forgot your password?',
    'Resetting a password by email comes with Dubplate\'s server, which is not live yet. For now, accounts live only on this phone, so you can make a new one with another email.',
  );

  return (
    <Page>
      <Title a="Welcome" b="back" size={44} toneColor={P.lime} />
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        placeholder="you@example.com"
        textContentType="username"
        autoComplete="email"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="next"
        onSubmitEditing={() => pwRef.current?.focus()}
        submitBehavior="submit"
      />
      <Field
        inputRef={pwRef}
        label="Password"
        value={pw}
        onChangeText={setPw}
        secure
        textContentType="password"
        autoComplete="current-password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      {!!err && <Text style={st.formErr} accessibilityLiveRegion="polite">{err}</Text>}
      <Btn label={busy ? 'Signing in' : 'Sign in'} onPress={submit} disabled={busy} style={st.main} />
      <Pressable onPress={forgot} hitSlop={8} accessibilityRole="button" style={st.line}>
        <Text style={st.lineQ}>Forgot password?</Text>
      </Pressable>
      <SignInLine onPress={onCreate} q="New here?" a="Create an account" />
    </Page>
  );
}

// ---------- A text field on glass ----------

function Field({ label, error, secure, inputRef, ...rest }: TextInputProps & {
  label: string; error?: string | false; secure?: boolean; inputRef?: React.Ref<TextInputInstance>;
}) {
  const [focus, setFocus] = useState(false);
  const [show, setShow] = useState(false);
  return (
    <View style={st.fieldBox}>
      <Text style={st.fieldL}>{label}</Text>
      <View style={[st.field, focus && st.fieldOn, !!error && st.fieldErr]}>
        <TextInput
          {...rest}
          ref={inputRef}
          style={st.input}
          secureTextEntry={secure && !show}
          onFocus={(e) => { setFocus(true); rest.onFocus?.(e); }}
          onBlur={(e) => { setFocus(false); rest.onBlur?.(e); }}
          placeholderTextColor={C.faint}
          selectionColor={P.lime}
          keyboardAppearance="dark"
          accessibilityLabel={label}
          accessibilityHint={error || undefined}
        />
        {secure && (
          <Pressable onPress={() => setShow(!show)} hitSlop={10} accessibilityRole="button" accessibilityLabel={show ? 'Hide password' : 'Show password'}>
            <Text style={st.show}>{show ? 'Hide' : 'Show'}</Text>
          </Pressable>
        )}
      </View>
      {!!error && <Text style={st.err}>{error}</Text>}
    </View>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  flex: { flex: 1 },
  back: {
    position: 'absolute', left: 16, width: 38, height: 38, borderRadius: 19, backgroundColor: C.glassHi,
    borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center',
  },
  welcome: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 14 },
  card: { paddingHorizontal: 22, paddingTop: 26, paddingBottom: 6, borderRadius: 28 },
  // The logo floats on a Liquid Glass capsule, where the Scan header has it.
  brand: { position: 'absolute', left: 16, zIndex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, paddingLeft: 10, paddingRight: 14, borderRadius: 20 },
  brandT: { fontFamily: F.xb, fontSize: 18, letterSpacing: -0.5, color: C.text },
  lead: { marginTop: 14, marginBottom: 18 },
  main: { alignSelf: 'stretch', marginTop: 18 },
  line: { alignSelf: 'center', paddingVertical: 14, marginTop: 4 },
  lineQ: { fontFamily: F.r, fontSize: 15, color: C.sub, textAlign: 'center' },
  lineA: { fontFamily: F.b, color: P.lime },
  page: { flexGrow: 1, paddingHorizontal: 24 },
  ico: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: C.glassHi },
  choice: {
    flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 24, marginBottom: 12,
    backgroundColor: C.glass, borderWidth: 1.5, borderColor: 'transparent',
  },
  choiceOn: { backgroundColor: 'rgba(227,245,61,0.08)', borderColor: 'rgba(227,245,61,0.4)' },
  choiceT: { fontFamily: F.b, fontSize: 17, color: C.text },
  choiceS: { fontFamily: F.r, fontSize: 14, lineHeight: 19, color: C.sub, marginTop: 3 },
  tick: { width: 24, height: 24, borderRadius: 12, backgroundColor: P.lime, alignItems: 'center', justifyContent: 'center' },
  fieldBox: { marginTop: 18 },
  fieldL: { fontFamily: F.b, fontSize: 14, color: C.text, marginBottom: 8 },
  field: {
    flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 54, borderRadius: 16, paddingHorizontal: 16,
    backgroundColor: C.glass, borderWidth: 1, borderColor: C.line,
  },
  fieldOn: { borderColor: 'rgba(227,245,61,0.55)', backgroundColor: 'rgba(255,255,255,0.08)' },
  fieldErr: { borderColor: 'rgba(242,106,75,0.7)' },
  input: { flex: 1, minHeight: 52, color: C.text, fontFamily: F.r, fontSize: 17 },
  show: { fontFamily: F.b, fontSize: 14, color: C.sub },
  err: { fontFamily: F.r, fontSize: 13, color: P.coral, marginTop: 6 },
  formErr: { fontFamily: F.r, fontSize: 14, lineHeight: 20, color: P.coral, marginTop: 16 },
  fine: { fontFamily: F.r, fontSize: 13, lineHeight: 18, color: C.sub, textAlign: 'center', marginTop: 14 },
});
