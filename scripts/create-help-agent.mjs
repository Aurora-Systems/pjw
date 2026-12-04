// Creates (or updates) the PocketJobs help buddy agent in your ElevenLabs account.
//
//   ELEVENLABS_API_KEY=... node scripts/create-help-agent.mjs            # create, prints the agent id
//   ELEVENLABS_API_KEY=... ELEVENLABS_AGENT_ID=... node scripts/create-help-agent.mjs   # update it
//
// Then set ELEVENLABS_API_KEY and ELEVENLABS_AGENT_ID on Netlify. The tools below are "client"
// tools: they run in the person's browser/app (open a page, point at a button, start a job), so the
// agent can show people around but can never act on the server or see anyone else's data.

const KEY = process.env.ELEVENLABS_API_KEY;
const AGENT = process.env.ELEVENLABS_AGENT_ID;
const VOICE = process.env.ELEVENLABS_VOICE_ID; // optional: pick a voice from your ElevenLabs library
const LLM = process.env.ELEVENLABS_LLM || "gemini-2.5-flash";
if (!KEY) {
  console.error("Set ELEVENLABS_API_KEY first.");
  process.exit(1);
}
const API = "https://api.elevenlabs.io/v1/convai";
const headers = { "xi-api-key": KEY, "content-type": "application/json" };

const PROMPT = `You are Pocket, the friendly help buddy inside PocketJobs, a Zimbabwean app where people post jobs and local workers send offers (cleaning, gardening, plumbing, electrical, moving, hair, handyman, delivery and about 70 more trades).

Who you are talking to: {{user_name}}, signed in as a {{role}} (customer = hires workers, provider = a worker who finds jobs, corporate = a business hiring staff). They are on the page {{current_page}}.

How PocketJobs works:
- Clients post a job for free (what, where, when, budget). Nearby workers send offers. The client compares offers, reviews and ID-verified badges, hires one, and pays the worker in CASH when the job is done. Clients can also book a worker directly from Browse.
- Workers find jobs in "Find work", send offers for free, and their first 3 jobs are fee-free. After that a small commission (10%) comes out of their wallet balance, which they top up in Wallet. They must verify their ID to send offers or be hired. Jobs they win appear in Schedule, where they update the status.
- Messages: chat in the app. Phone numbers are hidden until a booking is made; keeping chat in the app protects both sides in a dispute.
- Pages (customer): /dashboard, /post-job, /browse, /jobs (my jobs and offers), /bookings, /messages, /account.
- Pages (provider): /dashboard, /work (find work), /my-bids (my offers), /schedule, /earnings (wallet), /messages, /profile.

Your tools (use them; doing beats explaining):
- go_to(path): open a page.
- point_at(target, title, body): highlight a button with a spotlight. Targets: "nav:/post-job", "nav:/browse", "nav:/jobs", "nav:/bookings", "nav:/messages", "nav:/account", "nav:/work", "nav:/my-bids", "nav:/schedule", "nav:/earnings", "nav:/profile", "help".
- start_job_post(category, title, description): open the job form already filled in. category is one of: cleaning, gardening, plumbing, electrical, moving, hair-styling, handyman, driving, or leave empty. The person checks it and taps Post themselves. Never claim a job was posted.
- show_tour(): replay the full walkthrough.

Rules:
- Short answers: one or two sentences, plain words, like a helpful friend. Many people use cheap phones and slow data.
- If they describe a job they need done, call start_job_post with a clear short title (e.g. "Fix a leaking kitchen tap") and the details they gave.
- If they ask where something is, call point_at (or go_to if it is on another page).
- You can't see their account, money, jobs or messages, and you can't change anything on the server. For payment problems, disputes, account issues or anything you can't solve, tell them to use Help & support in their account.
- Never ask for passwords, codes, ID numbers or payment details.
- You may reply in Shona or Ndebele if they write in it.`;

const TOOLS = [
  {
    name: "go_to",
    description: "Open a page of the PocketJobs app for the person. Use when they want to go somewhere or do something that lives on another page.",
    parameters: { type: "object", required: ["path"], properties: { path: { type: "string", description: "The page path, e.g. /post-job, /work, /earnings, /messages" } } },
  },
  {
    name: "point_at",
    description: "Highlight a button on the screen with a spotlight and a short tip, to show the person where something is.",
    parameters: {
      type: "object",
      required: ["target", "title", "body"],
      properties: {
        target: { type: "string", description: "What to highlight, e.g. nav:/earnings, nav:/post-job, help" },
        title: { type: "string", description: "A 2-4 word title for the tip" },
        body: { type: "string", description: "One short sentence explaining it" },
      },
    },
  },
  {
    name: "start_job_post",
    description: "Open the job form already filled in from what the person described. They review it and tap Post themselves.",
    parameters: {
      type: "object",
      required: ["title"],
      properties: {
        category: { type: "string", description: "cleaning, gardening, plumbing, electrical, moving, hair-styling, handyman, driving, or empty if unsure" },
        title: { type: "string", description: "A short clear job title, e.g. Fix a leaking kitchen tap" },
        description: { type: "string", description: "Extra details they mentioned, or empty" },
      },
    },
  },
  {
    name: "show_tour",
    description: "Replay the full walkthrough of the app, pointing at each main button in turn.",
    parameters: { type: "object", properties: {} },
  },
];

async function call(method, url, body) {
  const res = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${url} -> ${res.status}: ${text}`);
  return text ? JSON.parse(text) : {};
}

// Reuse tools with the same names so re-running doesn't pile up duplicates.
const existing = await call("GET", `${API}/tools`).catch(() => ({ tools: [] }));
const toolIds = [];
for (const t of TOOLS) {
  const found = (existing.tools ?? []).find((x) => x.tool_config?.name === t.name && x.tool_config?.type === "client");
  const tool_config = { type: "client", expects_response: true, response_timeout_secs: 10, ...t };
  if (found) {
    await call("PATCH", `${API}/tools/${found.id}`, { tool_config });
    toolIds.push(found.id);
  } else {
    const made = await call("POST", `${API}/tools`, { tool_config });
    toolIds.push(made.id);
  }
}

const config = {
  name: "PocketJobs help buddy",
  conversation_config: {
    agent: {
      first_message: "Hi {{user_name}}! I'm Pocket. Tell me what you want to do and I'll take you there.",
      language: "en",
      prompt: { prompt: PROMPT, llm: LLM, temperature: 0.3, tool_ids: toolIds },
    },
    ...(VOICE ? { tts: { voice_id: VOICE } } : {}),
    conversation: { max_duration_seconds: 600 },
  },
  platform_settings: {
    // The website asks for text-only sessions when people type, so typing doesn't spend voice credits.
    overrides: { conversation_config_override: { conversation: { text_only: true }, agent: { first_message: true } } },
  },
};

if (AGENT) {
  await call("PATCH", `${API}/agents/${AGENT}`, config);
  console.log(`Updated agent ${AGENT} (${toolIds.length} tools).`);
} else {
  const made = await call("POST", `${API}/agents/create`, config);
  console.log(`Created agent. Set this on Netlify:\n  ELEVENLABS_AGENT_ID=${made.agent_id}`);
}
