import { initializeApp, type FirebaseOptions } from 'firebase/app';
import { doc, getDocFromServer, getFirestore, type Firestore } from 'firebase/firestore';
import appletConfig from '../firebase-applet-config.json';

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

interface AppletFirebaseConfig {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  firestoreDatabaseId?: string;
}

const rawAppletConfig = appletConfig as AppletFirebaseConfig;

const envApiKey = import.meta.env.VITE_FIREBASE_API_KEY;
const envProjectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
const envAppId = import.meta.env.VITE_FIREBASE_APP_ID;
const hasEnvConfig =
  Boolean(envApiKey && envApiKey !== 'YOUR_FIREBASE_API_KEY') &&
  Boolean(envProjectId && envProjectId !== 'YOUR_PROJECT_ID') &&
  Boolean(envAppId && envAppId !== 'YOUR_FIREBASE_APP_ID');

const resolvedOptions: FirebaseOptions = hasEnvConfig
  ? {
      apiKey: envApiKey,
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || `${envProjectId}.firebaseapp.com`,
      projectId: envProjectId,
      storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || `${envProjectId}.firebasestorage.app`,
      messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
      appId: envAppId,
    }
  : {
      apiKey: rawAppletConfig.apiKey || '',
      authDomain: rawAppletConfig.authDomain || '',
      projectId: rawAppletConfig.projectId || '',
      storageBucket: rawAppletConfig.storageBucket || '',
      messagingSenderId: rawAppletConfig.messagingSenderId || '',
      appId: rawAppletConfig.appId || '',
    };

export const FIRESTORE_DATABASE_ID: string = hasEnvConfig
  ? import.meta.env.VITE_FIREBASE_DATABASE_ID || '(default)'
  : rawAppletConfig.firestoreDatabaseId || '(default)';

export const IS_FIREBASE_CONFIGURED: boolean = Boolean(
  resolvedOptions.apiKey &&
    resolvedOptions.projectId &&
    resolvedOptions.appId &&
    resolvedOptions.projectId !== 'YOUR_PROJECT_ID' &&
    resolvedOptions.projectId !== 'remixed-project-id'
);

let dbInstance: Firestore | null = null;

if (IS_FIREBASE_CONFIGURED) {
  const app = initializeApp(resolvedOptions);
  dbInstance = getFirestore(app, FIRESTORE_DATABASE_ID);
}

export const db: Firestore = dbInstance as Firestore;

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
  clientId?: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: clientId ?? null,
      email: null,
      emailVerified: null,
      isAnonymous: true,
      tenantId: null,
      providerInfo: [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  if (!IS_FIREBASE_CONFIGURED || !dbInstance) return;
  try {
    await getDocFromServer(doc(dbInstance, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
