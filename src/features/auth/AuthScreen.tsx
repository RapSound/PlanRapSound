import React, { useState } from "react";
import { motion } from "framer-motion";
import { Eye, EyeOff, Loader2, Lock, Mail, KeyRound, ArrowLeft, CheckCircle2 } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { useRoute, navigate } from "../../lib/router";
import { Btn, Equalizer, Waveform } from "../../components/ui";
import { cn } from "../../utils/cn";

type Mode = "login" | "signup" | "forgot" | "reset";

export function AuthScreen() {
  const { signIn, signUp, requestPasswordReset, updatePassword, isRecovery, clearRecovery } = useAuth();
  const route = useRoute();
  const [mode, setMode] = useState<Mode>(route.path === "/nouveau-mot-de-passe" || isRecovery ? "reset" : "login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const effectiveMode: Mode = isRecovery || route.path === "/nouveau-mot-de-passe" ? "reset" : mode;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (effectiveMode === "login") {
        await signIn(email, password);
        navigate("/");
      } else if (effectiveMode === "signup") {
        await signUp(email, password);
        setSent(true);
      } else if (effectiveMode === "forgot") {
        await requestPasswordReset(email);
        setSent(true);
      } else if (effectiveMode === "reset") {
        await updatePassword(password);
        clearRecovery();
        navigate("/");
      }
    } catch (err: any) {
      setError(err?.message ?? "Une erreur est survenue.");
    } finally {
      setBusy(false);
    }
  };

  const titles: Record<Mode, { title: string; sub: string }> = {
    login: { title: "Bon retour au studio", sub: "Connectez-vous pour reprendre vos productions." },
    signup: { title: "Créer votre espace", sub: "Un compte, un studio RapSound." },
    forgot: { title: "Mot de passe oublié", sub: "Recevez un lien de réinitialisation par e-mail." },
    reset: { title: "Nouveau mot de passe", sub: "Choisissez un mot de passe pour votre compte." },
  };

  return (
    <div className="relative min-h-dvh overflow-hidden flex items-center justify-center px-4 py-10">
      {/* Fond : égaliseur géant + lueurs */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute -top-40 -left-40 w-[480px] h-[480px] rounded-full bg-accent/10 blur-[120px]" />
        <div className="absolute -bottom-48 -right-32 w-[520px] h-[520px] rounded-full bg-energy/10 blur-[130px]" />
        <div className="absolute inset-x-0 bottom-0 h-40 opacity-60">
          <Waveform bars={64} />
        </div>
        <div className="absolute inset-x-0 top-0 h-24 opacity-30 rotate-180">
          <Waveform bars={64} />
        </div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="relative w-full max-w-md"
      >
        {/* Logo animé */}
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 200, damping: 18, delay: 0.1 }}
          className="flex flex-col items-center mb-8"
        >
          <div className="w-20 h-20 rounded-3xl bg-surface2 border border-line flex items-center justify-center shadow-[0_0_60px_rgba(25,224,213,0.18)] mb-4">
            <Equalizer size={34} />
          </div>
          <h1 className="font-display italic font-black uppercase text-5xl tracking-wide text-ink leading-none">
            Rap<span className="text-accent">Sound</span>
          </h1>
          <p className="text-[11px] font-bold uppercase tracking-[0.4em] text-ink2 mt-1.5">Studio</p>
        </motion.div>

        {/* Carte verre fumé */}
        <div className="glass border border-line rounded-3xl p-6 sm:p-8 shadow-2xl">
          {sent ? (
            <div className="text-center py-6">
              <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 300, damping: 16 }}>
                <CheckCircle2 className="w-14 h-14 text-accent mx-auto mb-4" />
              </motion.div>
              <h2 className="font-display italic font-extrabold uppercase text-2xl mb-2">
                {effectiveMode === "signup" ? "Vérifiez votre boîte mail" : "Lien envoyé"}
              </h2>
              <p className="text-sm text-ink2 mb-6">
                {effectiveMode === "signup"
                  ? "Si les inscriptions sont activées, un e-mail de confirmation vient de vous être adressé. Confirmez puis connectez-vous."
                  : "Si un compte existe pour cet e-mail, vous recevrez un lien de réinitialisation dans quelques instants."}
              </p>
              <Btn variant="subtle" className="w-full" onClick={() => { setSent(false); setMode("login"); }}>
                Retour à la connexion
              </Btn>
            </div>
          ) : (
            <>
              <h2 className="font-display italic font-extrabold uppercase text-[26px] leading-tight">{titles[effectiveMode].title}</h2>
              <p className="text-sm text-ink2 mb-6">{titles[effectiveMode].sub}</p>

              {effectiveMode === "login" && (
                <div className="flex bg-surface2 border border-line rounded-xl p-1 mb-6">
                  {(["login", "signup"] as const).map((m) => (
                    <button
                      key={m}
                      onClick={() => { setMode(m); setError(null); }}
                      className={cn(
                        "flex-1 py-2.5 rounded-lg text-sm font-semibold transition-colors min-h-[44px]",
                        mode === m ? "bg-accent text-night" : "text-ink2 hover:text-ink"
                      )}
                    >
                      {m === "login" ? "Connexion" : "Inscription"}
                    </button>
                  ))}
                </div>
              )}

              <form onSubmit={submit} className="space-y-4">
                {effectiveMode !== "reset" && (
                  <label className="block">
                    <span className="block text-[12px] font-semibold uppercase tracking-wider text-ink2 mb-1.5">E-mail</span>
                    <span className="relative block">
                      <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-ink3 w-[18px] h-[18px]" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="vous@exemple.fr"
                        className="w-full bg-surface2 border border-line rounded-xl pl-11 pr-3.5 py-3 text-[15px] placeholder:text-ink3 focus:border-accent/60 focus:ring-2 focus:ring-accent/20 outline-none transition min-h-[52px]"
                        autoComplete="email"
                      />
                    </span>
                  </label>
                )}

                {effectiveMode !== "forgot" && (
                  <label className="block">
                    <span className="block text-[12px] font-semibold uppercase tracking-wider text-ink2 mb-1.5">
                      {effectiveMode === "reset" ? "Nouveau mot de passe" : "Mot de passe"}
                    </span>
                    <span className="relative block">
                      <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink3 w-[18px] h-[18px]" />
                      <input
                        type={showPassword ? "text" : "password"}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full bg-surface2 border border-line rounded-xl pl-11 pr-12 py-3 text-[15px] placeholder:text-ink3 focus:border-accent/60 focus:ring-2 focus:ring-accent/20 outline-none transition min-h-[52px]"
                        autoComplete={effectiveMode === "login" ? "current-password" : "new-password"}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-ink3 hover:text-ink"
                      >
                        {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                      </button>
                    </span>
                  </label>
                )}

                {error && (
                  <motion.p
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-sm text-danger bg-danger/10 border border-danger/30 rounded-xl px-3.5 py-3"
                  >
                    {error}
                  </motion.p>
                )}

                <Btn type="submit" size="lg" className="w-full" disabled={busy}>
                  {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : (
                    <>
                      {effectiveMode === "login" && "Entrer dans le studio"}
                      {effectiveMode === "signup" && "Créer mon espace"}
                      {effectiveMode === "forgot" && "Envoyer le lien"}
                      {effectiveMode === "reset" && "Définir le mot de passe"}
                    </>
                  )}
                </Btn>
              </form>

              <div className="mt-5 flex items-center justify-between text-sm">
                {effectiveMode === "login" && (
                  <button onClick={() => { setMode("forgot"); setError(null); }} className="text-accent hover:underline font-medium inline-flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4" /> Mot de passe oublié
                  </button>
                )}
                {(effectiveMode === "forgot" || effectiveMode === "signup") && (
                  <button onClick={() => { setMode("login"); setError(null); }} className="text-accent hover:underline font-medium inline-flex items-center gap-1.5">
                    <ArrowLeft className="w-4 h-4" /> Retour
                  </button>
                )}
                {effectiveMode === "reset" && (
                  <button onClick={() => { clearRecovery(); navigate("/"); }} className="text-ink2 hover:text-ink font-medium">
                    Annuler
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        <p className="text-center text-[11px] text-ink3 mt-6">RapSound Studio · vos données restent dans votre espace Supabase.</p>
      </motion.div>
    </div>
  );
}
