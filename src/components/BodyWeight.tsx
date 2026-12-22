"use client";
// Body-weight log. ADULTS ONLY: the progress page does not show it to under-18s, because watching
// the scale can do harm at that age. No red/green, no "good" or "bad": just the numbers.
import { useState } from "react";
import LineChart from "./LineChart";
import { MAX_BODY_KG, MIN_BODY_KG, validBodyKg } from "@/lib/training";
import { logWeight, useWeights } from "@/lib/trainingStore";

// Today's date where the user is (toISOString would give yesterday early in the morning in India).
function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function BodyWeight() {
  const weights = useWeights() ?? [];
  const [value, setValue] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  function save(e: React.FormEvent) {
    e.preventDefault();
    const kg = Math.round(Number(value.replace(",", ".")) * 10) / 10;
    if (!validBodyKg(kg)) return setMessage({ ok: false, text: `Enter a weight between ${MIN_BODY_KG} and ${MAX_BODY_KG} kg.` });
    if (!logWeight({ date: today(), kg })) return setMessage({ ok: false, text: "Your browser is blocking storage, so this was not saved." });
    setValue("");
    setMessage({ ok: true, text: "Saved. Your meal targets now use this weight." });
  }

  return (
    <section aria-label="Body weight">
      <h2 className="mt-8 text-xl font-extrabold tracking-tight">Body weight</h2>
      <div className="card mt-3 p-4">
        {weights.length > 0 && (
          <LineChart points={weights.map((w) => ({ t: Date.parse(w.date), value: w.kg }))} format={(v) => `${v} kg`} label="Body weight" />
        )}
        <form onSubmit={save} className={["flex gap-2", weights.length > 0 ? "mt-4" : ""].join(" ")}>
          <input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            inputMode="decimal"
            placeholder="Today's weight in kg"
            aria-label="Today's weight in kg"
            className="min-w-0 flex-1 rounded-xl border-2 border-line bg-surface px-3 py-2 outline-none focus:border-primary"
          />
          <button className="btn btn-primary btn-sm">Save</button>
        </form>
        {message && (
          <p role={message.ok ? "status" : "alert"} className={["mt-2 text-sm font-semibold", message.ok ? "text-accent" : "text-red-600 dark:text-red-400"].join(" ")}>
            {message.text}
          </p>
        )}
        <p className="mt-3 text-xs text-muted">Weight moves up and down by 1 to 2 kg from water and food. Once a week is enough.</p>
      </div>
    </section>
  );
}
