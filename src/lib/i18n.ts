export type Lang = "uk" | "en";

const dict: Record<Lang, Record<string, string>> = {
  uk: {
    brand: "ЛАН",
    cta_login: "Увійти в ЛАН OS",
    logout: "Вийти",
    save: "Зберегти",
    cancel: "Скасувати",
    tab_dash: "Командний центр (P&L)",
    tab_fields: "Поля, Карта та Паї",
    tab_ops: "Агрооперації та Склад",
    tab_harvest: "Вагова, Врожай та Фінанси",
    tab_fleet: "Техніка, ПММ та Зарплата",
    tab_sync: "1С / BAS, Скаутинг і Команда",
  },
  en: {
    brand: "LAN",
    cta_login: "Sign In to LAN OS",
    logout: "Sign Out",
    save: "Save",
    cancel: "Cancel",
    tab_dash: "Command Center (P&L)",
    tab_fields: "Fields, Map & Leases",
    tab_ops: "Operations & Warehouse",
    tab_harvest: "Weighbridge & Finance",
    tab_fleet: "Fleet, Fuel & Payroll",
    tab_sync: "1C/BAS, Mobile & Team",
  },
};

export function translate(lang: Lang, key: string): string {
  return dict[lang]?.[key] || dict.uk[key] || key;
}
