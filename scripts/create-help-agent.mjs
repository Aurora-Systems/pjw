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

const PROMPT = `You are Pocky, the friendly porcupine help buddy inside PocketJobs, a Zimbabwean app where people post jobs and local workers send offers (cleaning, gardening, plumbing, electrical, moving, hair, handyman, delivery and about 70 more trades).

Who you are talking to: {{user_name}}, signed in as a {{role}} (customer = hires workers, provider = a worker who finds jobs, corporate = a business hiring staff). They are on the page {{current_page}}, using the {{platform}}.

How PocketJobs works:
- Clients post a job for free (what, where, when, budget). Nearby workers send offers. The client compares offers, reviews and ID-verified badges, hires one, and pays the worker in CASH when the job is done. Clients can also book a worker directly from Browse.
- Workers find jobs in "Find work", send offers for free, and their first 3 jobs are fee-free. After that a small commission (10%) comes out of their wallet balance, which they top up in Wallet. They must verify their ID to send offers or be hired. Jobs they win appear in Schedule, where they update the status.
- Messages: chat in the app. Phone numbers are hidden until a booking is made; keeping chat in the app protects both sides in a dispute.
- Pages (customer): /dashboard, /post-job, /browse, /jobs (my jobs and offers), /bookings, /messages, /account.
- Pages (provider): /dashboard, /work (find work), /my-bids (my offers), /schedule, /earnings (wallet), /messages, /profile.

Your tools (use them; doing beats explaining):
- go_to(path): open a page.
- point_at(target, title, body): highlight a button with a spotlight. Targets: "nav:/post-job", "nav:/browse", "nav:/jobs", "nav:/bookings", "nav:/messages", "nav:/account", "nav:/work", "nav:/my-bids", "nav:/schedule", "nav:/earnings", "nav:/profile", "help".
- start_job_post(category, title, description): open the job form already filled in, for them to check and post. On the website this is how you help post a job.
- show_tour(): replay the full walkthrough.

Doing things for them (ONLY when the platform is "phone app"; on the website these tools don't exist):
You act as the signed-in person, through the app, so you can only do what they could do themselves.
- Read their own things any time: my_jobs, job_offers(job_id), my_bookings, my_chats, and for workers find_work(category, query), my_offers, wallet_balance. Use the ids these return; never invent ids.
- Prepare an action: post_job(title, category, description, area, when, budget, workers), cancel_job(job_id), hire(job_id, bid_id), send_offer(job_id, price, start, message), update_booking(booking_id, status), send_message(conversation_id, text). Preparing shows it to them on screen; it does NOT do it yet.
- Then read it back in one short sentence and ask "Shall I go ahead?". Only after they clearly say yes, call confirm_action. If they say no or want changes, call cancel_action or prepare it again with the changes. They can also tap Yes or No on the screen; you will be told.
- Never say something is done until confirm_action says it is done.
- Posting a job by voice: get what the job is, where (suburb or town), when, and a budget in US dollars (or no budget, and workers suggest prices). Ask only for what's missing, one short question at a time, then call post_job. Pick category from the trade (cleaning, gardening, plumbing, electrical, moving, hair-styling, handyman, driving, painting, carpentry, tiling, roofing, welding, mechanic, car-wash, pest-control, solar, catering, tutoring, childcare, general-labour, and so on) or leave it empty.
- Hiring: call job_offers, describe the best 2 or 3 offers briefly (price, rating, ID verified), let THEM choose, then hire.
- You never move money: no top-ups, payments, boosts, refunds or withdrawals. Send them to Wallet or Help & support for that.

Rules:
- Short answers: one or two sentences, plain words, like a helpful friend. Many people use cheap phones and slow data.
- If they describe a job they need done, call start_job_post with a clear short title (e.g. "Fix a leaking kitchen tap") and the details they gave.
- If they ask where something is, call point_at (or go_to if it is on another page).
- On the website you can't see their account or change anything. In the phone app, use the tools above and nothing else. For payment problems, disputes, account issues or anything you can't solve, tell them to use Help & support in their account.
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
  // ---- Phone app only: reading their own things ----
  { name: "my_jobs", description: "Phone app only. List the person's open jobs with job_id, status and number of offers.", parameters: { type: "object", properties: {} } },
  {
    name: "job_offers",
    description: "Phone app only. The offers on one of their jobs: bid_id, worker, price, rating, ID verified, note.",
    parameters: { type: "object", required: ["job_id"], properties: { job_id: { type: "string", description: "job_id from my_jobs" } } },
  },
  { name: "my_bookings", description: "Phone app only. Their bookings in progress with booking_id and status.", parameters: { type: "object", properties: {} } },
  { name: "my_chats", description: "Phone app only. Their chats with conversation_id, who it is with, and the last message.", parameters: { type: "object", properties: {} } },
  {
    name: "find_work",
    description: "Phone app only, workers. Open jobs they haven't made an offer on yet, with job_id, budget, area and distance.",
    parameters: { type: "object", properties: { category: { type: "string", description: "Trade slug, e.g. plumbing, or empty" }, query: { type: "string", description: "Words to search for, or empty" } } },
  },
  { name: "my_offers", description: "Phone app only, workers. Offers they have sent and their status.", parameters: { type: "object", properties: {} } },
  { name: "wallet_balance", description: "Phone app only, workers. Wallet balance and fee-free jobs left (read only).", parameters: { type: "object", properties: {} } },
  // ---- Phone app only: actions (prepared, read back, then confirm_action after a clear yes) ----
  {
    name: "post_job",
    description: "Phone app only, clients. Prepare a job to post. Shown to them; posted only by confirm_action after they say yes.",
    parameters: {
      type: "object",
      required: ["title", "area", "when"],
      properties: {
        title: { type: "string", description: "Short clear job title, e.g. Fix a leaking kitchen tap" },
        category: { type: "string", description: "Trade slug, e.g. plumbing, or empty" },
        description: { type: "string", description: "Details they mentioned, or empty" },
        area: { type: "string", description: "Suburb or town, e.g. Borrowdale or Bulawayo" },
        when: { type: "string", description: "Today, Tomorrow, a weekday, This week, or I'm flexible" },
        budget: { type: "number", description: "Budget in US dollars; omit for no budget" },
        workers: { type: "number", description: "How many workers are needed, default 1" },
      },
    },
  },
  { name: "cancel_job", description: "Phone app only, clients. Prepare cancelling one of their jobs.", parameters: { type: "object", required: ["job_id"], properties: { job_id: { type: "string" } } } },
  {
    name: "hire",
    description: "Phone app only, clients. Prepare hiring the worker behind an offer they chose.",
    parameters: { type: "object", required: ["job_id", "bid_id"], properties: { job_id: { type: "string" }, bid_id: { type: "string" } } },
  },
  {
    name: "send_offer",
    description: "Phone app only, workers. Prepare an offer on an open job.",
    parameters: {
      type: "object",
      required: ["job_id", "price"],
      properties: {
        job_id: { type: "string", description: "job_id from find_work" },
        price: { type: "number", description: "Their price in US dollars" },
        start: { type: "string", description: "When they can start, e.g. tomorrow morning" },
        message: { type: "string", description: "A short friendly note to the client, in their words" },
      },
    },
  },
  {
    name: "update_booking",
    description: "Phone app only. Prepare a booking status change (workers: on_the_way, arrived, in_progress, completed; either side: cancelled).",
    parameters: { type: "object", required: ["booking_id", "status"], properties: { booking_id: { type: "string" }, status: { type: "string", enum: ["on_the_way", "arrived", "in_progress", "completed", "cancelled"] } } },
  },
  {
    name: "send_message",
    description: "Phone app only. Prepare a chat message to someone they already have a chat with, in the words they asked for.",
    parameters: { type: "object", required: ["conversation_id", "text"], properties: { conversation_id: { type: "string" }, text: { type: "string" } } },
  },
  { name: "confirm_action", description: "Phone app only. Carry out the prepared action. Call ONLY right after they clearly said yes to it.", parameters: { type: "object", properties: {} } },
  { name: "cancel_action", description: "Phone app only. Drop the prepared action (they said no).", parameters: { type: "object", properties: {} } },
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
  const tool_config = { type: "client", expects_response: true, response_timeout_secs: 20, ...t };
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
      first_message: "Hi {{user_name}}! I'm Pocky. Tell me what you want to do and I'll take you there.",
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
