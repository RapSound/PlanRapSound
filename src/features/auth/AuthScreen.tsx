import { motion } from "framer-motion";
import { AlertTriangle, ArrowRight, Loader2, Lock, Mail } from "lucide-react";
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../app/AuthContext";
import { Button, Field, Input, Panel } from "../../components/ui";
import { Logo } from "../../components/AppShell";
import visual from "../../assets/auth-visual.jpg";

type Mode = "signin" | "signup" | "forgot";

export function AuthScreen() {
  const { phase, signIn, signUp, forgot, useOfflineWorkspace } = useAuth();
  const navigate = useNavigate();
  const location = useLocation() as { state?: { from?: string } };
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "info"; text: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      if (mode === "signin") {
        const res = await signIn(email.trim(), password);
        if (!res.ok) setMessage({ tone: "error", text: res.error ?? "Connexion impossible." });
        else navigate(location.state?.from ?? "/", { replace: true });
      } else if (mode === "signup") {
        const res = await signUp(email.trim(), password);
        if (res.ok && res.needsConfirmation) {
          setMode("signin");
          setMessage({ tone: "info", text: res.error ?? "Confirme ton e-mail puis connecte-toi." });
        } else if (res.ok) {
          navigate("/", { replace: true });
        } else {
          setMessage({ tone: "error", text: res.error ?? "Inscription impossible." });
        }
      } else {
        const res = await forgot(email.trim());
        setMessage({
          tone: res.ok ? "info" : "error",
          text: res.error ?? "E-mail envoyé.",
        });
        if (res.ok) setMode("signin");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      {/* Volet visuel */}
      <div className="relative hidden overflow-hidden bg-[#111] lg:block">
        <img
          src={visual}
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-70"
          aria-hidden="true"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-black/20" />
        <div className="relative flex h-full flex-col justify-between p-10 text-white">
          <span className="flex items-center gap-2.5">
            <span className="text-white">
              <Logo />
            </span>
          </span>
          <div className="max-w-md">
            <div className="smallcaps mb-3 text-[11px] text-white/75">Espace de production</div>
            <h1 className="display text-[61px] uppercase leading-[0.9]">
              Piloter la chaîne
              <br />
              <span className="text-studio">RapSound</span>
            </h1>
            <p className="mt-4 max-w-sm text-[14px] leading-6 text-white/70">
              Projets, tâches, calendrier de publication, catalogue artistes et bibliothèque — au même
              endroit, sur téléphone comme sur ordinateur.
            </p>
          </div>
          <div className="text-[12px] text-white/65">
            Hébergement GitHub Pages · Données Supabase · Aucune clé secrète dans le code
          </div>
        </div>
      </div>

      {/* Volet formulaire */}
      <div className="flex items-center justify-center bg-canvas px-5 py-10">
        <div className="w-full max-w-[400px]">
          <div className="mb-7 flex items-center justify-between lg:hidden">
            <Logo />
          </div>

          <h2 className="display text-[39px] uppercase">
            {mode === "signin" ? "Connexion" : mode === "signup" ? "Créer un compte" : "Mot de passe oublié"}
          </h2>
          <p className="mt-1.5 text-[13.5px] leading-5 text-ink2">
            {mode === "signin"
              ? "Accède à l'espace RapSound Studio."
              : mode === "signup"
                ? "Un compte e-mail + mot de passe, lié à l'espace de production."
                : "Reçois un lien de réinitialisation par e-mail."}
          </p>

          <Panel className="mt-5 p-5">
            <form onSubmit={submit} className="space-y-4">
              <Field label="Adresse e-mail" htmlFor="email">
                <Input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="toi@exemple.fr"
                  className="h-12"
                />
              </Field>

              {mode !== "forgot" && (
                <Field
                  label="Mot de passe"
                  htmlFor="password"
                  hint={mode === "signup" ? "6 caractères minimum." : undefined}
                >
                  <div className="relative">
                    <Lock size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink3" />
                    <Input
                      id="password"
                      type="password"
                      required
                      minLength={mode === "signup" ? 6 : undefined}
                      autoComplete={mode === "signup" ? "new-password" : "current-password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="h-12 pl-9"
                    />
                  </div>
                </Field>
              )}

              {message && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={
                    message.tone === "error"
                      ? "flex gap-2 rounded-lg border border-[#f6c9c9] bg-[#fff2f2] px-3 py-2.5 text-[13px] leading-5 text-[#b00020] dark:border-[#5c1226] dark:bg-[#2a0d14] dark:text-[#ff9db1]"
                      : "flex gap-2 rounded-lg border border-line bg-surface2 px-3 py-2.5 text-[13px] leading-5 text-ink2"
                  }
                >
                  {message.tone === "error" ? (
                    <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                  ) : (
                    <Mail size={16} className="mt-0.5 shrink-0" />
                  )}
                  <span>{message.text}</span>
                </motion.div>
              )}

              <Button type="submit" variant="primary" size="lg" disabled={busy} className="w-full">
                {busy && <Loader2 size={16} className="animate-spin" />}
                {mode === "signin" ? "Se connecter" : mode === "signup" ? "Créer le compte" : "Envoyer le lien"}
                {!busy && <ArrowRight size={16} />}
              </Button>
            </form>

            <div className="mt-4 space-y-2 border-t border-line pt-4 text-[13px]">
              {mode !== "forgot" && (
                <button
                  onClick={() => {
                    setMode("forgot");
                    setMessage(null);
                  }}
                  className="text-ink2 underline decoration-line underline-offset-4 hover:text-ink"
                >
                  Mot de passe oublié ?
                </button>
              )}
              <div className="text-ink2">
                {mode === "signin" ? "Pas encore de compte ? " : "Déjà un compte ? "}
                <button
                  onClick={() => {
                    setMode(mode === "signin" ? "signup" : "signin");
                    setMessage(null);
                  }}
                  className="font-semibold text-studio underline decoration-studio/40 underline-offset-4 hover:text-studiohover"
                >
                  {mode === "signin" ? "Créer un compte" : "Se connecter"}
                </button>
              </div>
            </div>
          </Panel>

          {phase === "offline" && (
            <div className="mt-4 rounded-xl border border-[#f6ddb8] bg-[#fdf7ec] p-4 text-[13px] leading-5 text-[#8a5205] dark:border-[#4d320f] dark:bg-[#241a08] dark:text-[#fbbf24]">
              <div className="flex gap-2">
                <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                <div>
                  <strong className="font-semibold">Supabase injoignable.</strong> La connexion n'a pas pu
                  être vérifiée. Tu peux ouvrir l'espace local pour travailler hors ligne : les
                  modifications resteront sur cet appareil.
                  <button
                    onClick={() => useOfflineWorkspace()}
                    className="mt-2 block font-semibold underline underline-offset-4"
                  >
                    Continuer hors ligne →
                  </button>
                </div>
              </div>
            </div>
          )}

          <p className="mt-5 text-[12px] leading-5 text-ink3">
            URL Supabase : dznuysfbyaxubhdtnoiw.supabase.co · Région Irlande · PostgreSQL 17 · Bucket
            privé rapsound-assets
          </p>
        </div>
      </div>
    </div>
  );
}

export function ResetScreen() {
  const { confirmNewPassword } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await confirmNewPassword(password);
    setBusy(false);
    if (res.ok) {
      setDone(true);
      setTimeout(() => navigate("/", { replace: true }), 1200);
    } else setError(res.error ?? "Impossible de mettre à jour le mot de passe.");
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-canvas px-5 py-10">
      <div className="w-full max-w-[400px]">
        <Logo />
        <h2 className="display mt-6 text-[39px] uppercase">Nouveau mot de passe</h2>
        <p className="mt-1.5 text-[13.5px] text-ink2">
          Ce lien vient de ton e-mail de réinitialisation. Choisis un mot de passe d'au moins 6
          caractères.
        </p>
        <Panel className="mt-5 p-5">
          {done ? (
            <div className="py-6 text-center">
              <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#e6f5f3] text-teal">
                <ArrowRight size={20} />
              </div>
              <p className="mt-3 text-sm font-semibold">Mot de passe mis à jour</p>
              <p className="mt-1 text-[13px] text-ink2">Redirection vers l'espace de production…</p>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <Field label="Nouveau mot de passe">
                <Input
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-12"
                />
              </Field>
              {error && <p className="text-[13px] text-[#b00020] dark:text-[#ff9db1]">{error}</p>}
              <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy}>
                {busy && <Loader2 size={16} className="animate-spin" />} Valider
              </Button>
            </form>
          )}
        </Panel>
      </div>
    </div>
  );
}
