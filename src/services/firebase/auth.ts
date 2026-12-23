import {onAuthStateChanged, signInWithPopup, signOut, type Unsubscribe, type User} from 'firebase/auth';
import type {AuthUser} from '../../types/gtc';
import {apiFetch, getSessionToken, setSessionToken} from '../api';
import {auth, googleProvider} from './config';

// Firebase Google authentication (used for Admin Firestore verification & sync)
export async function signInFirebaseGoogle(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signOutFirebaseGoogle(): Promise<void> {
  await signOut(auth);
}

export function subscribeFirebaseAuth(callback: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, callback);
}

// GTC Portal Role Authentication (Admin, Teacher, Student, Parent)
export async function loginPortalAccount(
  username: string,
  password: string,
  role?: string
): Promise<{token: string; user: AuthUser}> {
  const res = await apiFetch<{token: string; user: AuthUser}>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({username, password, role}),
  });
  setSessionToken(res.token);
  return res;
}

export async function logoutPortalAccount(): Promise<void> {
  try {
    if (getSessionToken()) {
      await apiFetch('/api/auth/logout', {method: 'POST'});
    }
  } finally {
    setSessionToken(null);
  }
}

export function hasActivePortalSession(): boolean {
  return Boolean(getSessionToken());
}
