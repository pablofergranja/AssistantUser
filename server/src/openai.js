import OpenAI from "openai";
import fs from "fs";

function getClient() {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("Missing OPENAI_API_KEY");
  return new OpenAI({ apiKey: key });
}

export async function transcribeAudio(filePath, model = process.env.TRANSCRIPTION_MODEL || "whisper-1") {
  const client = getClient();
  const fileStream = fs.createReadStream(filePath);
  const resp = await client.audio.transcriptions.create({
    file: fileStream,
    model,
  });
  return resp.text || "";
}

export async function runAssistantOnce({ assistantId, userText, instructions }) {
  if (!assistantId) throw new Error("Missing assistantId");
  const client = getClient();
  const thread = await client.beta.threads.create();
  await client.beta.threads.messages.create(thread.id, {
    role: "user",
    content: userText,
  });
  const run = await client.beta.threads.runs.create(thread.id, {
    assistant_id: assistantId,
    instructions,
  });
  // poll
  let status = run.status;
  const start = Date.now();
  while (!["completed", "failed", "cancelled", "expired"].includes(status)) {
    await new Promise((r) => setTimeout(r, 700));
    const cur = await client.beta.threads.runs.retrieve(thread.id, run.id);
    status = cur.status;
    if (Date.now() - start > 240000) {
      throw new Error("Assistant run timed out");
    }
  }
  if (status !== "completed") {
    throw new Error(`Assistant run ended with status: ${status}`);
  }
  const msgs = await client.beta.threads.messages.list(thread.id, { limit: 10 });
  const newest = msgs.data[0];
  const parts = newest?.content || [];
  const text = parts
    .map((p) => (p.type === "text" ? p.text.value : ""))
    .filter(Boolean)
    .join("\n\n");
  return { text, threadId: thread.id };
}
