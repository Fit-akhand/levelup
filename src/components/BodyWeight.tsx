"use client";

import { useState } from "react";
import LineChart from "./LineChart";
import { MAX_BODY_KG, MIN_BODY_KG, validBodyKg } from "@/lib/training";
import { logWeight, useWeights } from "@/lib/trainingStore";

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
    if (!validBodyKg(kg)) {
      return setMessage({ ok: false, text: `Enter a weight between ${MIN_BODY_KG} and ${MAX_BODY_KG} kg.` });
    }
    if (!logWeight({ date: today(), kg })) {
      return setMessage({ ok: false, text: "Browser storage is blocked, so this entry could not be saved." });
    }
    setValue("");
    setMessage({ ok: true, text: "Logged. Daily nutrition targets updated." });
  }

  return (
    <section aria-label="Body weight" className="mt-8">
      <h2 className="text-xl font-black uppercase tracking-tight">Body weight log</h2>
      <div className="card mt-3 p-4 sm:p-5">
        {weights.length > 0 && (
          <LineChart
            points={weights.map((w) => ({ t: Date.parse(w.date), value: w.kg }))}
            format={(v) => `${v} kg`}
            label="Body weight"
          />
        )}
        <form onSubmit={save} className={["flex gap-2", weights.length > 0 ? "mt-4" : ""].join(" ")}>
          <input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            inputMode="decimal"
            placeholder="Log today's weight (kg)"
            aria-label="Today's weight in kg"
            className="input-field min-w-0 flex-1 py-2 font-mono text-sm"
          />
          <button className="btn btn-primary btn-sm px-5">Log</button>
        </form>
        {message && (
          <p
            role={message.ok ? "status" : "alert"}
            className={[
              "mt-2.5 text-xs font-semibold",
              message.ok ? "text-forest" : "text-red-700 dark:text-red-300",
            ].join(" ")}
          >
            {message.text}
          </p>
        )}
        <p className="mt-3 text-xs text-muted">
          Daily weight fluctuates 1–2 kg with hydration and meals. Checking once a week is plenty.
        </p>
      </div>
    </section>
  );
}
