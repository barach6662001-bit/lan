"use client";

import { useState, useMemo, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useLang } from "@/components/LanguageProvider";

export default function LoginClient() {
  const { lang, setLang, t } = useLang();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMsg(null);
    if (mode === "signin") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setMsg(error.message);
      else router.push("/app");
    } else {
      const { error } = await supabase.auth.signUp({ email, password });
      if (error) setMsg(error.message);
      else {
        setMsg(
          lang === "uk"
            ? "Акаунт створено! Перевірте пошту або натисніть «Увійти» (якщо підтвердження email вимкнено)."
            : "Account created! Check your email or switch to Sign In."
        );
      }
    }
    setLoading(false);
  }

  return (
    <div className="min-h-screen bg-obsidian text-bone flex items-center justify-center p-4">
      <div className="w-full max-w-md p-7 rounded-2xl bg-surface border border-white/10 space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-volt text-obsidian font-extrabold flex items-center justify-center">L</div>
            <span className="font-bold text-lg">{t("brand")} OS</span>
          </div>
          <div className="flex rounded-lg border border-white/10 p-0.5 bg-obsidian text-xs font-mono">
            <button type="button" onClick={() => setLang("uk")} className={`px-2 py-1 rounded ${lang === "uk" ? "bg-volt text-obsidian font-bold" : "text-muted"}`}>UA</button>
            <button type="button" onClick={() => setLang("en")} className={`px-2 py-1 rounded ${lang === "en" ? "bg-volt text-obsidian font-bold" : "text-muted"}`}>EN</button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-mono text-muted mb-1">EMAIL</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl bg-obsidian border border-white/15 px-3.5 py-2.5 text-sm outline-none focus:border-volt"
              placeholder="director@agro.ua"
            />
          </div>
          <div>
            <label className="block text-xs font-mono text-muted mb-1">PASSWORD</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl bg-obsidian border border-white/15 px-3.5 py-2.5 text-sm outline-none focus:border-volt"
              placeholder="••••••••"
            />
          </div>
          {msg && <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/30 text-xs text-amber-200">{msg}</div>}
          <button
            disabled={loading}
            className="w-full py-3 rounded-xl bg-volt text-obsidian font-semibold text-sm hover:brightness-110 transition disabled:opacity-50"
          >
            {loading ? "..." : mode === "signin" ? t("cta_login") : t("cta_start")}
          </button>
        </form>

        <button
          type="button"
          onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
          className="w-full text-center text-xs text-muted hover:text-volt transition"
        >
          {mode === "signin"
            ? lang === "uk"
              ? "Немає акаунту? Зареєструватися"
              : "No account yet? Create one"
            : lang === "uk"
            ? "Вже є акаунт? Увійти"
            : "Already have an account? Sign in"}
        </button>
      </div>
    </div>
  );
}
