import { useEffect, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, KeyRound, Mail, ShieldCheck, TriangleAlert } from "lucide-react";
import { Btn, Field, Input } from "../../components/ui";
import { EqMark, Waveform, Wordmark } from "../../components/rack";
import { resetPassword, signIn, signUp, updatePassword } from "../../services/domain";
import { errText } from "../../services/core";
import studio from "../../assets/studio-night.jpg";

type Mode = "signin" | "signup" | "forgot" | "reset";

export function AuthPage({ initial = "signin" }: { initial?: Mode }) {
  const [mode, setMode] = useState<Mode>(initial);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    setDone(null);
  }, [mode]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setDone(null);
    setBusy(true);
    try {
      if (mode === "signin") {
        await signIn(email.trim(), password);
      } else if (mode === "signup") {
        const res = await signUp(email.trim(), password);
        if (!res.session)
          setDone(
            "Compte créé. Confirme ton adresse depuis le lien envoyé par e-mail, puis connecte-toi.",
          );
        else setDone("Compte créé, tu es connecté.");
      } else if (mode === "forgot") {
        await resetPassword(email.trim());
        setDone("Lien de réinitialisation envoyé. Vérifie ta boîte mail.");
      } else if (mode === "reset") {
        if (password.length < 6) throw new Error("Le mot de passe doit faire au moins 6 caractères.");
        if (password !== confirm) throw new Error("Les deux mots de passe ne correspondent pas.");
        await updatePassword(password);
        window.location.hash = "/";
        setDone("Mot de passe mis à jour.");
      }
    } catch (err) {
      setError(errText(err, "Opération impossible."));
    } finally {
      setBusy(false);
    }
  };

  const titles: Record<Mode, { t: string; s: string }> = {
    signin: { t: "Ouvrir le studio", s: "E-mail et mot de passe" },
    signup: { t: "Créer un compte", s: "Si l'inscription est ouverte" },
    forgot: { t: "Mot de passe oublié", s: "Un lien arrive par e-mail" },
    reset: { t: "Nouveau mot de passe", s: "Choisis-le définitivement" },
  };

  return (
    <div className="relative flex min-h-[100dvh] flex-col overflow-hidden bg-void lg:flex-row">
      {/* ------------------------------------------------------------ décor */}
      <div className="absolute inset-0">
        <img
          src={studio}
          alt=""
          className="h-full w-full object-cover object-center opacity-55 lg:opacity-70"
        />
        <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_20%_10%,rgba(6,7,8,.35)_0%,rgba(6,7,8,.9)_65%,#060708_100%)]" />
        <div className="absolute inset-0 bg-gradient-to-t from-void via-void/45 to-transparent lg:bg-gradient-to-r lg:from-void/85 lg:via-void/40 lg:to-void/90" />
        <div className="grain-layer" />
      </div>

      {/* ------------------------------------------------------- identité */}
      <div className="relative z-10 flex flex-1 flex-col justify-between px-6 pt-10 pb-6 lg:px-14 lg:pt-14">
        <div className="flex items-center gap-3">
          <EqMark size={34} />
          <Wordmark className="text-[22px]" />
        </div>

        <div className="my-10 lg:my-0">
          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 0.61, 0.36, 1] }}
            className="display text-[clamp(3.2rem,13vw,7.5rem)] text-chalk"
          >
            Rap<span className="text-signal">Sound</span>
            <br />
            <span className="text-[0.42em] tracking-[0.08em] text-screen">Studio</span>
          </motion.h1>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.25, duration: 0.6 }}
            className="mt-6 max-w-md"
          >
            <Waveform bars={44} level={0.7} height={44} className="opacity-90" />
            <p className="scre mt-4 leading-relaxed">
              Karaokés · Paroles · Blind Tests · Retours dans le passé
            </p>
          </motion.div>
        </div>

        <p className="hidden text-xs text-screen/70 lg:block">
          Supabase · dznuysfbyaxubhdtnoiw · Irlande · PostgreSQL 17 · bucket rapsound-assets
        </p>
      </div>

      {/* ----------------------------------------------------------- form */}
      <div className="relative z-10 flex items-end px-4 pb-[max(1rem,env(safe-area-inset-bottom))] lg:items-center lg:px-14 lg:pb-14">
        <motion.div
          initial={{ opacity: 0, y: 26 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, type: "spring", stiffness: 260, damping: 30 }}
          className="w-full max-w-md rounded-t-2xl border border-white/10 bg-[#101317]/85 p-5 backdrop-blur-xl shadow-[0_40px_90px_-40px_#000] sm:rounded-lg sm:p-7"
        >
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <p className="scre">{mode === "signin" ? "Connexion" : "Compte"}</p>
              <h2 className="display mt-1 text-2xl text-chalk">{titles[mode].t}</h2>
              <p className="mt-1 text-xs text-screen">{titles[mode].s}</p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-full border border-signal/35 bg-signal/10 text-signal">
              {mode === "reset" ? <KeyRound size={17} /> : mode === "forgot" ? <Mail size={17} /> : <ShieldCheck size={17} />}
            </span>
          </div>

          <AnimatePresence mode="wait">
            {error && (
              <motion.p
                key="err"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="mb-4 flex items-start gap-2 rounded-[4px] border border-clip/45 bg-clip/10 px-3 py-2.5 text-xs leading-relaxed text-clip"
              >
                <TriangleAlert size={14} className="mt-0.5 shrink-0" />
                {error}
              </motion.p>
            )}
            {done && (
              <motion.p
                key="ok"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="mb-4 rounded-[4px] border border-signal/40 bg-signal/10 px-3 py-2.5 text-xs leading-relaxed text-signal"
              >
                {done}
              </motion.p>
            )}
          </AnimatePresence>

          <form onSubmit={submit} className="flex flex-col gap-4">
            {(mode === "signin" || mode === "signup" || mode === "forgot") && (
              <Field label="E-mail">
                <Input
                  type="email"
                  required
                  autoComplete="email"
                  inputMode="email"
                  placeholder="toi@exemple.fr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>
            )}

            {(mode === "signin" || mode === "signup") && (
              <Field label="Mot de passe" hint={mode === "signup" ? "6 caractères minimum." : undefined}>
                <Input
                  type="password"
                  required
                  autoComplete={mode === "signin" ? "current-password" : "new-password"}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </Field>
            )}

            {mode === "reset" && (
              <>
                <Field label="Nouveau mot de passe">
                  <Input
                    type="password"
                    required
                    autoComplete="new-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </Field>
                <Field label="Confirmation">
                  <Input
                    type="password"
                    required
                    autoComplete="new-password"
                    placeholder="••••••••"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                  />
                </Field>
              </>
            )}

            <Btn type="submit" variant="signal" size="lg" block loading={busy}>
              {mode === "signin"
                ? "Entrer dans le studio"
                : mode === "signup"
                  ? "Créer le compte"
                  : mode === "forgot"
                    ? "Envoyer le lien"
                    : "Enregistrer le mot de passe"}
              {!busy && <ArrowRight size={16} />}
            </Btn>
          </form>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-engrave pt-4 text-xs">
            {mode !== "signin" && (
              <button onClick={() => setMode("signin")} className="text-signal hover:underline">
                Retour à la connexion
              </button>
            )}
            {mode === "signin" && (
              <>
                <button onClick={() => setMode("forgot")} className="text-screen hover:text-chalk">
                  Mot de passe oublié ?
                </button>
                <button onClick={() => setMode("signup")} className="text-screen hover:text-chalk">
                  Créer un compte
                </button>
              </>
            )}
            {mode === "signup" && (
              <span className="text-screen/70">L'inscription peut être désactivée.</span>
            )}
          </div>
        </motion.div>
      </div>

    </div>
  );
}
