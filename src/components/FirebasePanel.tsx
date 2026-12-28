"use client";

import { useEffect, useState } from "react";
import { loadFirebaseConfig, saveFirebaseConfig, type FirebaseConfig } from "@/lib/firebaseSettings";
import {
  initFirebase,
  resetFirebase,
  signInEmail,
  signUpEmail,
  signInGoogle,
  signOutUser,
  onAuthStateChanged,
  type User,
  type Auth,
} from "@/lib/firebase";

type Tab = "config" | "auth";

export default function FirebasePanel({
  open,
  onClose,
  onAuthChange,
}: {
  open: boolean;
  onClose: () => void;
  onAuthChange: (user: User | null) => void;
}) {
  const [tab, setTab] = useState<Tab>("config");

  const [cfg, setCfg] = useState<FirebaseConfig>({
    apiKey: "",
    authDomain: "",
    projectId: "",
    storageBucket: "",
    messagingSenderId: "",
    appId: "",
  });
  const [saved, setSaved] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [auth, setAuth] = useState<Auth | null>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [authStatus, setAuthStatus] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    if (!open) return;
    const existing = loadFirebaseConfig();
    if (existing) {
      setCfg({
        apiKey: existing.apiKey,
        authDomain: existing.authDomain,
        projectId: existing.projectId,
        storageBucket: existing.storageBucket || "",
        messagingSenderId: existing.messagingSenderId || "",
        appId: existing.appId || "",
      });
      try {
        const a = initFirebase(existing);
        setAuth(a);
        setSaved(true);
        setInitError(null);
      } catch (e) {
        setInitError((e as Error).message);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!auth) return;
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      onAuthChange(u);
    });
    return () => unsub();
  }, [auth, onAuthChange]);

  function saveConfig(e: React.FormEvent) {
    e.preventDefault();
    if (!cfg.apiKey.trim() || !cfg.authDomain.trim() || !cfg.projectId.trim()) {
      setInitError("Faltan apiKey, authDomain o projectId.");
      return;
    }
    const toSave: FirebaseConfig = {
      apiKey: cfg.apiKey.trim(),
      authDomain: cfg.authDomain.trim(),
      projectId: cfg.projectId.trim(),
      storageBucket: (cfg.storageBucket ?? "").trim() || undefined,
      messagingSenderId: (cfg.messagingSenderId ?? "").trim() || undefined,
      appId: (cfg.appId ?? "").trim() || undefined,
    };
    try {
      resetFirebase();
      const a = initFirebase(toSave);
      saveFirebaseConfig(toSave);
      setAuth(a);
      setSaved(true);
      setInitError(null);
      setTab("auth");
    } catch (e) {
      setInitError((e as Error).message);
    }
  }

  function clearConfig() {
    saveFirebaseConfig(null);
    resetFirebase();
    setAuth(null);
    setSaved(false);
    setUser(null);
    onAuthChange(null);
    setCfg({ apiKey: "", authDomain: "", projectId: "", storageBucket: "", messagingSenderId: "", appId: "" });
  }

  async function handleEmail(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setAuthLoading(true);
    setAuthStatus(null);
    try {
      if (mode === "signin") await signInEmail(email.trim(), password);
      else await signUpEmail(email.trim(), password);
      setAuthStatus(mode === "signin" ? "Sesión iniciada." : "Cuenta creada.");
      setPassword("");
    } catch (err) {
      setAuthStatus(`Error: ${(err as Error).message}`);
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleGoogle() {
    setAuthLoading(true);
    setAuthStatus(null);
    try {
      await signInGoogle();
      setAuthStatus("Sesión iniciada con Google.");
    } catch (err) {
      setAuthStatus(`Error: ${(err as Error).message}`);
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleSignOut() {
    setAuthLoading(true);
    try {
      await signOutUser();
      setAuthStatus("Sesión cerrada.");
    } catch (err) {
      setAuthStatus(`Error: ${(err as Error).message}`);
    } finally {
      setAuthLoading(false);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50" aria-hidden={false}>
      <div onClick={onClose} className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
      <div className="absolute inset-0 flex items-center justify-center p-4">
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Firebase Auth"
          className="w-full max-w-md rounded-2xl border border-border bg-card shadow-[0_24px_60px_-20px_rgb(0_0_0/0.4)]"
        >
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <p className="font-display text-[16px] font-semibold tracking-tight">Firebase Auth</p>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="grid h-9 w-9 place-items-center rounded-xl border border-border bg-muted/70 text-muted-foreground hover:text-foreground"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>

          <div className="flex border-b border-border">
            {(["config", "auth"] as Tab[]).map((t) => {
              const labels: Record<Tab, string> = { config: "Configuración", auth: "Autenticación" };
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`flex-1 px-3 py-2.5 text-[13px] font-medium transition-colors ${tab === t ? "border-b-2 border-primary text-primary" : "text-muted-foreground hover:text-foreground"}`}
                >
                  {labels[t]}
                </button>
              );
            })}
          </div>

          <div className="max-h-[70vh] overflow-y-auto px-4 py-4">
            {tab === "config" && (
              <form onSubmit={saveConfig} className="space-y-3">
                <p className="text-[12px] text-muted-foreground">
                  Pega la configuración de tu proyecto Firebase (Consola → Configuración del proyecto → Apps web).
                </p>
                {initError && <p className="text-[12px] text-danger">{initError}</p>}
                {saved && !initError && <p className="text-[12px] text-primary">Configuración guardada e inicializada.</p>}
                {[
                  { key: "apiKey", label: "apiKey", placeholder: "AIza..." },
                  { key: "authDomain", label: "authDomain", placeholder: "tu-proyecto.firebaseapp.com" },
                  { key: "projectId", label: "projectId", placeholder: "tu-proyecto" },
                  { key: "storageBucket", label: "storageBucket (opcional)", placeholder: "tu-proyecto.appspot.com" },
                  { key: "messagingSenderId", label: "messagingSenderId (opcional)", placeholder: "123456789" },
                  { key: "appId", label: "appId (opcional)", placeholder: "1:123:web:abc" },
                ].map((f) => (
                  <div key={f.key}>
                    <label className="mb-1 block text-[12px] font-medium text-muted-foreground">{f.label}</label>
                    <input
                      value={(cfg as Record<string, string | undefined>)[f.key] ?? ""}
                      onChange={(e) => setCfg((prev) => ({ ...prev, [f.key]: e.target.value }))}
                      placeholder={f.placeholder}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-[13px] outline-none focus:border-primary"
                    />
                  </div>
                ))}
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 rounded-lg bg-gradient-to-br from-primary to-accent px-3 py-2 text-[13px] font-semibold text-primary-foreground"
                  >
                    Guardar e inicializar
                  </button>
                  <button
                    type="button"
                    onClick={clearConfig}
                    className="rounded-lg border border-border px-3 py-2 text-[13px] text-muted-foreground hover:text-danger"
                  >
                    Borrar
                  </button>
                </div>
              </form>
            )}

            {tab === "auth" && (
              <div className="space-y-4">
                {!saved && (
                  <p className="text-[12px] text-muted-foreground">
                    Primero guarda la configuración en la pestaña "Configuración".
                  </p>
                )}
                {user && (
                  <div className="rounded-xl border border-border bg-muted/40 p-3">
                    <p className="text-[13px] font-semibold">Sesión activa</p>
                    <p className="mt-1 text-[12px] text-muted-foreground">{user.email || user.uid}</p>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      disabled={authLoading}
                      className="mt-2 w-full rounded-lg border border-border px-3 py-2 text-[13px] font-medium hover:text-danger disabled:opacity-50"
                    >
                      {authLoading ? "…" : "Cerrar sesión"}
                    </button>
                  </div>
                )}
                {!user && saved && (
                  <>
                    <div className="flex rounded-lg border border-border bg-muted/40 p-1">
                      {(["signin", "signup"] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setMode(m)}
                          className={`flex-1 rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors ${mode === m ? "bg-card text-primary shadow-sm" : "text-muted-foreground"}`}
                        >
                          {m === "signin" ? "Iniciar sesión" : "Crear cuenta"}
                        </button>
                      ))}
                    </div>
                    <form onSubmit={handleEmail} className="space-y-2">
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Correo electrónico"
                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-[13px] outline-none focus:border-primary"
                      />
                      <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Contraseña"
                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-[13px] outline-none focus:border-primary"
                      />
                      <button
                        type="submit"
                        disabled={authLoading}
                        className="w-full rounded-lg bg-gradient-to-br from-primary to-accent px-3 py-2 text-[13px] font-semibold text-primary-foreground disabled:opacity-50"
                      >
                        {authLoading ? "…" : mode === "signin" ? "Entrar" : "Registrarse"}
                      </button>
                    </form>
                    <button
                      type="button"
                      onClick={handleGoogle}
                      disabled={authLoading}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-[13px] font-medium hover:border-primary disabled:opacity-50"
                    >
                      Continuar con Google
                    </button>
                  </>
                )}
                {authStatus && <p className="text-[12px] text-muted-foreground">{authStatus}</p>}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}