import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import {
  getAuth,
  type Auth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  type User,
} from "firebase/auth";
import type { FirebaseConfig } from "./firebaseSettings";

let app: FirebaseApp | null = null;
let auth: Auth | null = null;

export function initFirebase(cfg: FirebaseConfig): Auth {
  if (app && auth) return auth;
  const existing = getApps();
  if (existing.length > 0) {
    app = existing[0];
  } else {
    app = initializeApp(cfg);
  }
  auth = getAuth(app);
  return auth;
}

export function getFirebaseAuth(): Auth | null {
  return auth;
}

export function resetFirebase() {
  app = null;
  auth = null;
}

export async function signInEmail(email: string, password: string): Promise<User> {
  const a = auth;
  if (!a) throw new Error("Firebase no inicializado");
  const cred = await signInWithEmailAndPassword(a, email, password);
  return cred.user;
}

export async function signUpEmail(email: string, password: string): Promise<User> {
  const a = auth;
  if (!a) throw new Error("Firebase no inicializado");
  const cred = await createUserWithEmailAndPassword(a, email, password);
  return cred.user;
}

export async function signInGoogle(): Promise<User> {
  const a = auth;
  if (!a) throw new Error("Firebase no inicializado");
  const provider = new GoogleAuthProvider();
  const cred = await signInWithPopup(a, provider);
  return cred.user;
}

export async function signOutUser(): Promise<void> {
  const a = auth;
  if (!a) return;
  await firebaseSignOut(a);
}

export { onAuthStateChanged, type User, type Auth };