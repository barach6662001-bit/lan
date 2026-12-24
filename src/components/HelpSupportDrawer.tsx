"use client";

import { useState, type FormEvent } from "react";
import type { SupportTicketRecord } from "@/types/agro";

interface HelpSupportDrawerProps {
  open: boolean;
  onClose: () => void;
  lang: "uk" | "en";
  tickets: SupportTicketRecord[];
  onSubmitTicket: (category: string, subject: string, message: string) => Promise<string | null>;
}

export default function HelpSupportDrawer({
  open,
  onClose,
  lang,
  tickets,
  onSubmitTicket,
}: HelpSupportDrawerProps) {
  const uk = lang === "uk";
  const [tab, setTab] = useState<"guide" | "ticket">("guide");
  const [category, setCategory] = useState("Setup");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSending(true);
    setFeedback(null);
    const err = await onSubmitTicket(category, subject, message);
    setSending(false);
    if (err) {
      setFeedback(err);
    } else {
      setSubject("");
      setMessage("");
      setFeedback(uk ? "Запит надіслано куратору ЛАН! Відповідь з'явиться нижче." : "Ticket sent to LAN support!");
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] bg-slate-900/50 backdrop-blur-sm flex justify-end">
      <div className="w-full max-w-lg bg-card text-ink h-full shadow-2xl border-l border-line flex flex-col">
        <div className="p-5 border-b border-line flex items-center justify-between">
          <div>
            <h2 className="font-bold text-lg">{uk ? "Центр допомоги та підтримки" : "Help & Support Center"}</h2>
            <p className="text-xs text-muted">
              {uk ? "Як працюють формули, бізнес-логіка та зв'язок з куратором" : "Formulas, workflows & direct support"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg border border-line hover:bg-card2 flex items-center justify-center text-sm"
          >
            ✕
          </button>
        </div>

        <div className="px-5 pt-3 flex gap-2 border-b border-line pb-3">
          <button
            type="button"
            onClick={() => setTab("guide")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
              tab === "guide" ? "bg-brand text-white" : "bg-card2 text-muted hover:text-ink"
            }`}
          >
            📘 {uk ? "Довідник та формули" : "Workflow & Formulas"}
          </button>
          <button
            type="button"
            onClick={() => setTab("ticket")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
              tab === "ticket" ? "bg-brand text-white" : "bg-card2 text-muted hover:text-ink"
            }`}
          >
            💬 {uk ? `Написати куратору (${tickets.length})` : `Contact Support (${tickets.length})`}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {tab === "guide" ? (
            <>
              <div className="p-4 rounded-xl bg-card2 border border-line space-y-2">
                <div className="font-semibold text-sm text-brand dark:text-brand-volt">
                  1. {uk ? "Повний цикл господарства в ЛАН OS" : "Full Farm Cycle in LAN OS"}
                </div>
                <ol className="text-xs text-muted space-y-1.5 list-decimal pl-4 leading-relaxed">
                  <li>{uk ? "Намалюйте поля на супутниковій карті або завантажте .kml/.geojson." : "Draw fields on the satellite map or upload .kml/.geojson."}</li>
                  <li>{uk ? "Внесіть «Прихід на склад» — система сама порахує середньозважену ціну ТМЦ." : "Record 'Stock Receipt' — weighted-average unit cost updates automatically."}</li>
                  <li>{uk ? "Натисніть «Техкарта» на полі або внесіть операцію — статус «Виконано» автоматично спише ТМЦ зі складу і додасть витрату в P&L поля." : "Apply a Crop Tech Card or add an operation — 'Done' automatically deducts stock and updates field P&L."}</li>
                  <li>{uk ? "Внесіть зважування (ТТН) — залікова вага і виручка розрахуються автоматично." : "Log weighbridge TTN tickets — DSTU accountable weight & revenue calculate automatically."}</li>
                </ol>
              </div>

              <div className="p-4 rounded-xl bg-card2 border border-line space-y-2">
                <div className="font-semibold text-sm">
                  2. {uk ? "Як рахується Точка беззбитковості (т/га)" : "Break-Even Yield (t/ha) Formula"}
                </div>
                <p className="text-xs text-muted leading-relaxed">
                  {uk
                    ? "Повні витрати на 1 га (прямі операції + пропорційна частка непрямих витрат: оренда, податки, офіс) діляться на ринкову ціну 1 тонни культури. Ви відразу бачите мінімальну врожайність, щоб вийти в «0»."
                    : "Total cost per hectare (direct operations + allocated overhead) divided by market crop price per ton."}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-card2 border border-line space-y-2">
                <div className="font-semibold text-sm">
                  3. {uk ? "Формула Вагової (Залікова вага)" : "Weighbridge Accountable Weight Formula"}
                </div>
                <p className="text-xs text-muted leading-relaxed">
                  {uk
                    ? "Нетто = Брутто − Тара. Якщо фактична вологість або сміттєва домішка вища за базову, застосовується коефіцієнт усушки/доробки: Нетто × (100 − ВологФакт)/(100 − ВологБаз) × (100 − СмітФакт)/(100 − СмітБаз)."
                    : "Net = Gross - Tare. Excess moisture and impurity above base standard reduce net weight to accountable tonnage."}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-card2 border border-line space-y-2">
                <div className="font-semibold text-sm">
                  4. {uk ? "Контроль перевитрат і дефіциту" : "Overrun & Deficit Control"}
                </div>
                <p className="text-xs text-muted leading-relaxed">
                  {uk
                    ? "Якщо фактичне списання ТМЦ перевищує планову норму (Норма/га × Площа) більш ніж на 5%, система підсвічує операцію червоним у Командному центрі та рахує суму втрат у доларах. Заплановані операції звіряються зі складом і формують «Прогноз закупівель»."
                    : "Operations exceeding planned rate/ha × area by >5% trigger red overrun alerts. Planned operations check warehouse stock to forecast procurement gaps."}
                </p>
              </div>
            </>
          ) : (
            <div className="space-y-5">
              <form onSubmit={handleSubmit} className="space-y-3 p-4 rounded-xl bg-card2 border border-line">
                <div className="font-semibold text-sm">{uk ? "Нове звернення до підтримки ЛАН" : "New Support Request"}</div>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl bg-card border border-line px-3 py-2 text-xs"
                >
                  <option value="Setup">{uk ? "Допомога з налаштуванням" : "Setup Assistance"}</option>
                  <option value="1C/BAS">{uk ? "Інтеграція 1С / BAS або GPS" : "1C/BAS or GPS Integration"}</option>
                  <option value="Limit">{uk ? "Збільшення ліміту га / нові модулі" : "Upgrade Hectare Limit / Modules"}</option>
                  <option value="Bug">{uk ? "Технічна проблема" : "Technical Issue"}</option>
                </select>
                <input
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder={uk ? "Коротка тема запиту" : "Short subject"}
                  className="w-full rounded-xl bg-card border border-line px-3 py-2 text-sm"
                />
                <textarea
                  required
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={uk ? "Опишіть питання або що потрібно налаштувати..." : "Describe your question..."}
                  className="w-full rounded-xl bg-card border border-line px-3 py-2 text-sm"
                />
                {feedback && (
                  <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200">
                    {feedback}
                  </div>
                )}
                <button
                  disabled={sending}
                  className="w-full py-2.5 rounded-xl bg-brand text-white font-semibold text-xs hover:bg-brand-dark transition disabled:opacity-50"
                >
                  {sending ? "..." : uk ? "Надіслати запит куратору" : "Send to Support"}
                </button>
              </form>

              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-muted uppercase">
                  {uk ? "Історія звернень вашого підприємства" : "Your Support History"}
                </div>
                {tickets.map((tk) => (
                  <div key={tk.id} className="p-3.5 rounded-xl bg-card border border-line space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-xs">{tk.subject}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          tk.status === "Resolved"
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300"
                            : "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300"
                        }`}
                      >
                        {tk.status}
                      </span>
                    </div>
                    <p className="text-xs text-muted">{tk.message}</p>
                    {tk.admin_reply && (
                      <div className="mt-2 p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs">
                        <span className="font-semibold text-brand dark:text-brand-volt">
                          {uk ? "Відповідь куратора:" : "Support Reply:"}
                        </span>{" "}
                        {tk.admin_reply}
                      </div>
                    )}
                  </div>
                ))}
                {tickets.length === 0 && (
                  <p className="text-xs text-muted">{uk ? "Звернень ще немає." : "No support requests yet."}</p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
