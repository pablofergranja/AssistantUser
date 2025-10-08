import { runAssistantOnce } from "./openai.js";

export async function orchestrate({ threadId, text, level, onEmit }) {
  const events = [];
  const vocalId = process.env.ASSISTANT_VOCAL_ID || "";
  const deepId = process.env.ASSISTANT_DEEP_ID || "";
  const validatorId = process.env.ASSISTANT_VALIDATOR_ID || "";

  // If API key is missing, short-circuit with clear error events
  if (!process.env.OPENAI_API_KEY) {
    const errs = [
      { type: "draft", payload: { error: "Falta OPENAI_API_KEY en el servidor" } },
      { type: "outline", payload: { error: "Falta OPENAI_API_KEY en el servidor" } },
      { type: "canonicalReady", payload: { error: "Falta OPENAI_API_KEY en el servidor" } },
      { type: "validation", payload: { status: "skipped" } },
      { type: "final", payload: { status: "error" } },
    ];
    errs.forEach((e) => onEmit?.(e.type, e.payload));
    return errs;
  }

  // launch in parallel
  const vocalPromise = vocalId
    ? runAssistantOnce({ assistantId: vocalId, userText: text })
        .then((r) => ({ type: "draft", payload: { message: r.text } }))
        .catch((err) => ({ type: "draft", payload: { error: err.message } }))
    : Promise.resolve({ type: "draft", payload: { error: "Vocal assistant not configured" } });

  const outlinePromise = deepId
    ? runAssistantOnce({
        assistantId: deepId,
        userText: text,
        instructions:
          "Devuelve solo un plan breve (3-5 pasos) para resolver el problema. No des la solución completa.",
      })
        .then((r) => ({ type: "outline", payload: { plan: r.text } }))
        .catch((err) => ({ type: "outline", payload: { error: err.message } }))
    : Promise.resolve({ type: "outline", payload: { error: "Deep assistant not configured" } });

  const canonicalPromise = deepId
    ? runAssistantOnce({
        assistantId: deepId,
        userText: text,
        instructions:
          "Resuelve el ejercicio con pasos claros, ecuaciones clave y la solución final en detalle (nivel bachillerato).",
      })
        .then((r) => ({ type: "canonicalReady", payload: { canonical: r.text } }))
        .catch((err) => ({ type: "canonicalReady", payload: { error: err.message } }))
    : Promise.resolve({ type: "canonicalReady", payload: { error: "Deep assistant not configured" } });

  // Emit as they complete
  const promises = [vocalPromise, outlinePromise, canonicalPromise];
  for (const p of promises) {
    p.then((evt) => {
      events.push(evt);
      onEmit?.(evt.type, evt.payload);
    });
  }

  // Wait for canonical to finish, then final
  const canonical = await canonicalPromise;
  // Optional validation pass
  if (validatorId && canonical?.payload?.canonical) {
    try {
      const validation = await runAssistantOnce({
        assistantId: validatorId,
        userText: canonical.payload.canonical,
        instructions: "Valida de forma determinista (equivalencia, muestreo, dominio) y devuelve un breve veredicto.",
      });
      onEmit?.("validation", { report: validation.text });
      events.push({ type: "validation", payload: { report: validation.text } });
    } catch (err) {
      onEmit?.("validation", { error: err.message });
      events.push({ type: "validation", payload: { error: err.message } });
    }
  } else {
    onEmit?.("validation", { status: "skipped" });
    events.push({ type: "validation", payload: { status: "skipped" } });
  }
  const finalEvt = { type: "final", payload: { status: canonical.payload?.error ? "error" : "ok" } };
  events.push(finalEvt);
  onEmit?.(finalEvt.type, finalEvt.payload);

  return events;
}
