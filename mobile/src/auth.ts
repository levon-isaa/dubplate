import { useSyncExternalStore } from 'react';
import * as Crypto from 'expo-crypto';
import { adoptLegacy, readJson, setUser, writeJson } from './persist';
import type { Mode } from './store';

// Accounts. Dubplate has no server yet, so accounts live on this phone only (accounts.json):
// signing in works on the phone the account was made on. Nothing is sent anywhere.
// The password is never stored: only a salted SHA-256 hash of it. A real server will use a slow
// password hash (Argon2 or bcrypt) and email checks.
// Each account keeps its own scans, lists and uploads (persist.ts, u/<account>/).

export type Account = {
  id: string;
  name: string;
  email: string;
  salt: string;
  hash: string;
  label?: string; // the artist or label profile on this account, if any
  created: number;
};

type Saved = { v: 1; accounts: Account[]; current?: string };

let data: Saved = load();
const subs = new Set<() => void>();
setUser(data.current ?? null);

function load(): Saved {
  const d = readJson<Saved>('accounts');
  if (!d || d.v !== 1 || !Array.isArray(d.accounts)) return { v: 1, accounts: [] };
  if (d.current && !d.accounts.some((a) => a.id === d.current)) return { ...d, current: undefined };
  return d;
}

function save(next: Saved) {
  data = next;
  writeJson('accounts', data);
  setUser(data.current ?? null);
  subs.forEach((f) => f());
}

const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const current = () => data.accounts.find((a) => a.id === data.current) ?? null;

// The signed-in account, or null.
export const useMe = () => useSyncExternalStore(subscribe, current);
export const me = current;

// A message for the app to show once it opens after signing in, and which side to open on.
let hello: { msg: string; mode?: Mode } | null = null;
export function takeHello() {
  const h = hello;
  hello = null;
  return h;
}

export const cleanEmail = (e: string) => e.trim().toLowerCase();
export const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail(e));
export const MIN_PASSWORD = 8;
const first = (name: string) => name.trim().split(/\s+/)[0];

async function hashOf(salt: string, password: string) {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${password}`);
}

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');

// Returns an error to show, or null when the account was made and is signed in.
export async function signUp(p: { name: string; email: string; password: string; label?: string }): Promise<string | null> {
  const email = cleanEmail(p.email);
  const name = p.name.trim();
  if (!name) return 'Add your name.';
  if (!emailOk(email)) return 'That email does not look right.';
  if (p.password.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters for the password.`;
  if (data.accounts.some((a) => a.email === email)) return 'There is already an account with this email on this phone. Sign in instead.';
  const salt = hex(Crypto.getRandomBytes(16));
  const acct: Account = { id: Crypto.randomUUID(), name, email, salt, hash: await hashOf(salt, p.password), label: p.label, created: Date.now() };
  // The first account on the phone keeps the data from before accounts.
  if (!data.accounts.length) adoptLegacy(acct.id);
  hello = { msg: `Welcome, ${first(name)}`, mode: acct.label ? 'lab' : 'fan' };
  save({ ...data, accounts: [...data.accounts, acct], current: acct.id });
  return null;
}

export async function signIn(emailIn: string, password: string): Promise<string | null> {
  const email = cleanEmail(emailIn);
  if (!emailOk(email)) return 'That email does not look right.';
  const acct = data.accounts.find((a) => a.email === email);
  if (!acct) return 'There is no account with this email on this phone.';
  if ((await hashOf(acct.salt, password)) !== acct.hash) return 'That password is not right.';
  hello = { msg: `Welcome back, ${first(acct.name)}` };
  save({ ...data, current: acct.id });
  return null;
}

export function signOut() {
  save({ ...data, current: undefined });
}

// Adds an artist or label profile to the signed-in account.
export function addLabel(label: string) {
  save({ ...data, accounts: data.accounts.map((a) => (a.id === data.current ? { ...a, label } : a)) });
}
