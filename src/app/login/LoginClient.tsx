"use client";

import { useState, useMemo, type FormEvent } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useLang } from "@/components/LanguageProvider";
import { useTheme } from "@/components/ThemeProvider";

export default function LoginClient() {
  const { lang, setLang, t } = useLang();
  const { theme, toggleTheme } = useTheme();
  const supabase = useMemo(() => createClient(), []);
  const uk = lang === "uk";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMsg(null);

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      setMsg(error.message);
      setLoading(false);
      return;
    }

    try {
      const meRes = await fetch("/api/admin/me", { cache: "no-store" });
      const me = (await meRes.json()) as { isSuperAdmin: boolean };
      // Hard navigation guarantees fresh auth cookies hit Next.js middleware immediately
      window.location.href = me.isSuperAdmin ? "/admin" : "/app";
    } catch {
      window.location.href = "/app";
    }
  }

  return (
    <div className="min-h-screen bg-canvas text-ink flex items-center justify-center p-4">
      <div className="w-full max-w-md p-8 rounded-3xl bg-card border border-line shadow-soft space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-brand text-white font-extrabold flex items-center justify-center shadow-sm">
              Л
            </div>
            <div>
              <div className="font-extrabold text-lg leading-tight">{t("brand")} OS</div>
              <div className="text-[10px] font-mono text-muted">ENTERPRISE AGRO-OS</div>
            </div>
          </Link>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleTheme}
              className="w-8 h-8 rounded-xl border border-line bg-card2 flex items-center justify-center text-xs"
            >
              {theme === "light" ? "🌙" : "☀️"}
            </button>
            <div className="flex rounded-xl border border-line p-0.5 bg-card2 text-xs font-mono">
              <button type="button" onClick={() => setLang("uk")} className={`px-2 py-1 rounded-lg ${uk ? "bg-brand text-white font-bold" : "text-muted"}`}>UA</button>
              <button type="button" onClick={() => setLang("en")} className={`px-2 py-1 rounded-lg ${!uk ? "bg-brand text-white font-bold" : "text-muted"}`}>EN</button>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-muted mb-1.5">EMAIL</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl bg-card2 border border-line px-3.5 py-2.5 text-sm outline-none focus:border-brand"
              placeholder="director@agro.ua"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted mb-1.5">{uk ? "ПАРОЛЬ" : "PASSWORD"}</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl bg-card2 border border-line px-3.5 py-2.5 text-sm outline-none focus:border-brand"
              placeholder="••••••••"
            />
          </div>
          {msg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-200">
              {msg}
            </div>
          )}
          <button
            disabled={loading}
            className="w-full py-3 rounded-xl bg-brand text-white font-semibold text-sm hover:bg-brand-dark transition shadow-sm disabled:opacity-50"
          >
            {loading ? "..." : t("cta_login")}
          </button>
        </form>

        <p className="text-center text-xs text-muted leading-relaxed">
          {uk
            ? "Закритий B2B-доступ: створення підприємств та видачу облікових записів здійснює адміністратор платформи ЛАН."
            : "Closed B2B Access: enterprise accounts and logins are provisioned by the LAN platform administrator."}
        </p>
      </div>
    </div>
  );
}
