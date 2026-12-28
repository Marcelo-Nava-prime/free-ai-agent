export type FirebaseConfig = {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
};

const KEY = "betas.firebase.v1";

export function loadFirebaseConfig(): FirebaseConfig | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return null;
    const c = parsed as Partial<FirebaseConfig>;
    if (!c.apiKey || !c.authDomain || !c.projectId) return null;
    return {
      apiKey: c.apiKey,
      authDomain: c.authDomain,
      projectId: c.projectId,
      storageBucket: c.storageBucket,
      messagingSenderId: c.messagingSenderId,
      appId: c.appId,
    };
  } catch {
    return null;
  }
}

export function saveFirebaseConfig(cfg: FirebaseConfig | null) {
  if (typeof window === "undefined") return;
  try {
    if (cfg) window.localStorage.setItem(KEY, JSON.stringify(cfg));
    else window.localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}

export function isFirebaseConfigured(): boolean {
  return loadFirebaseConfig() !== null;
}