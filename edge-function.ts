import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
const URL_ = "https://zklkuhuaihbledgtylhy.supabase.co";
const KEY = "sb_publishable_uHvKLAkkRsmb2PIWQYGpcA_s2GXc6p6";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const reply = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const auth = req.headers.get("Authorization") ?? "";
    const db = createClient(URL_, KEY, { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await db.auth.getUser(auth.replace("Bearer ", ""));
    if (!user) return reply({ error: "Log in again" }, 401);
    const { data: p } = await db.from("profiles").select("role").eq("id", user.id).single();
    if (!p || p.role === "student") return reply({ error: "Faculty only" }, 403);
    const i = await req.json();
    const f = (k: string) => String(i[k] ?? "").slice(0, 200);
    if (!f("subject").trim() || !f("title").trim()) return reply({ error: "Subject and topic are required" }, 400);
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "anthropic-version": "2023-06-01", "x-api-key": Deno.env.get("ANTHROPIC_API_KEY") ?? "" },
      body: JSON.stringify({
        model: Deno.env.get("AI_MODEL") ?? "claude-haiku-5-5",
        max_tokens: 6000,
        system: 'Write college study material. Return only JSON: {"body":string,"questions":[{"prompt":string,"options":[string],"answer":number,"explanation":string}]}. body is plain text with headings: Introduction, Definitions, Features, Types, Advantages, Disadvantages, Applications and examples, Summary. Give 5 questions with 4 options; answer is the zero-based index.',
        messages: [{ role: "user", content: `Subject: ${f("subject")}\nTopic: ${f("title")}\nSubtopic: ${f("subtopic")}\nLanguage: ${f("language")}\nDifficulty: ${f("level")}` }],
      }),
    });
    if (!res.ok) { console.error(await res.text()); return reply({ error: "AI service failed. Check the API key and function logs." }, 502); }
    const out = await res.json();
    const text = out.content.map((c: { text?: string }) => c.text ?? "").join("");
    const g = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
    const qs = (g.questions ?? []).filter((q: any) => q.prompt && Array.isArray(q.options) && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length);
    if (!g.body || !qs.length) return reply({ error: "AI returned bad data. Try again." }, 502);
    const { data: t, error } = await db.from("topics").insert({ subject: f("subject"), title: f("title"), subtopic: f("subtopic"), body: String(g.body) }).select().single();
    if (error) throw error;
    const { error: qe } = await db.from("questions").insert(qs.map((q: any) => ({ topic_id: t.id, prompt: q.prompt, options: q.options, answer: q.answer, explanation: q.explanation ?? "" })));
    if (qe) { await db.from("topics").delete().eq("id", t.id); throw qe; }
    return reply({ id: t.id });
  } catch (e) { console.error(e); return reply({ error: "Generation failed. Try again." }, 500); }
});
