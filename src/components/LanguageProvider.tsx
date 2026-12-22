"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { DICT, type Lang } from "@/lib/i18n";

interface LangContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LangContextValue>({
  lang: "uk",
  setLang: () => {},
  t: (k: string) => k,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("uk");

  useEffect(() => {
    const saved = window.localStorage.getItem("lan_lang");
    if (saved === "uk" || saved === "en") {
      setLangState(saved);
    }
  }, []);

  const setLang = (l: Lang) => {
    setLangState(l);
    window.localStorage.setItem("lan_lang", l);
  };

  const t = (key: string) => DICT[lang][key] || key;

  return <LanguageContext.Provider value={{ lang, setLang, t }}>{children}</LanguageContext.Provider>;
}

export function useLang(): LangContextValue {
  return useContext(LanguageContext);
}
