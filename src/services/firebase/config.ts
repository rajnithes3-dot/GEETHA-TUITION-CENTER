import {getApp, getApps, initializeApp, type FirebaseOptions} from 'firebase/app';
import {getAuth, GoogleAuthProvider} from 'firebase/auth';
import {doc, getDocFromServer, getFirestore} from 'firebase/firestore';
import bundledFirebaseConfig from '../../../firebase-applet-config.json';

interface ResolvedFirebaseConfig extends FirebaseOptions {
  firestoreDatabaseId?: string;
}

const env = import.meta.env as Record<string, string | undefined>;

// Supports independent hosting via .env (VITE_FIREBASE_*) with automatic fallback to firebase-applet-config.json
const resolvedConfig: ResolvedFirebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || bundledFirebaseConfig.apiKey,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || bundledFirebaseConfig.authDomain,
  projectId: env.VITE_FIREBASE_PROJECT_ID || bundledFirebaseConfig.projectId,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || bundledFirebaseConfig.storageBucket,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || bundledFirebaseConfig.messagingSenderId,
  appId: env.VITE_FIREBASE_APP_ID || bundledFirebaseConfig.appId,
  firestoreDatabaseId:
    env.VITE_FIREBASE_DATABASE_ID !== undefined
      ? env.VITE_FIREBASE_DATABASE_ID
      : bundledFirebaseConfig.firestoreDatabaseId,
};

// Single centralized Firebase initialization across the entire GTC application
export const app = getApps().length ? getApp() : initializeApp(resolvedConfig);

// Pass named Firestore database ID when configured (e.g. provisioned DB or "(default)" for custom projects)
export const db =
  resolvedConfig.firestoreDatabaseId && resolvedConfig.firestoreDatabaseId !== '(default)'
    ? getFirestore(app, resolvedConfig.firestoreDatabaseId)
    : getFirestore(app);

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export const firebaseMeta = {
  projectId: resolvedConfig.projectId || '',
  firestoreDatabaseId: resolvedConfig.firestoreDatabaseId || '(default)',
  authDomain: resolvedConfig.authDomain || '',
  storageBucket: resolvedConfig.storageBucket || '',
};

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export interface FirebaseConnectionState {
  checked: boolean;
  reachable: boolean;
  latencyMs: number;
  error?: string;
}

let cachedConnectionState: FirebaseConnectionState = {
  checked: false,
  reachable: false,
  latencyMs: 0,
};

// Startup Firestore connectivity validation
export async function testConnection(): Promise<FirebaseConnectionState> {
  const started = Date.now();
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    cachedConnectionState = {
      checked: true,
      reachable: true,
      latencyMs: Date.now() - started,
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      cachedConnectionState = {
        checked: true,
        reachable: false,
        latencyMs: Date.now() - started,
        error: msg,
      };
    } else {
      cachedConnectionState = {
        checked: true,
        reachable: true,
        latencyMs: Date.now() - started,
      };
    }
  }
  return cachedConnectionState;
}

void testConnection();
