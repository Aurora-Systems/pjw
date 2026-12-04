"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ConversationProvider, useConversation } from "@elevenlabs/react";
import { api } from "../lib/api";
import type { TourStep } from "./OnboardingTour";

/**
 * "Pocket", the help buddy: a Help button on every signed-in page that opens a small chat.
 *
 * Two brains:
 * 1. Built in (always on, free, works offline): recognises the common questions and jobs people
 *    describe, answers in a line, and acts: opens the page, spotlights the button, or opens the
 *    job form already filled in.
 * 2. The ElevenLabs agent (when ELEVENLABS_API_KEY / ELEVENLABS_AGENT_ID are set on the server):
 *    real conversation by text or voice, with the same powers through client tools. If it can't
 *    connect, the built-in brain answers instead, so the buddy never goes silent.
 *
 * It never posts, pays or changes anything by itself: it opens the screen and the person confirms.
 */

type Action = { label: string; href?: string; spot?: TourStep; tour?: boolean };
type Msg = { from: "me" | "bot"; text: string; actions?: Action[] };

const TRADES: [RegExp, string, string][] = [
  [/clean|maid|laundry|iron|wash (my|the)/i, "cleaning", "Cleaning"],
  [/garden|grass|lawn|hedge|weed|yard|tree/i, "gardening", "Gardening"],
  [/plumb|tap|leak|pipe|geyser|drain|toilet|sink|borehole/i, "plumbing", "Plumbing"],
  [/electric|light|plug|socket|power|wiring|wire|stove|solar/i, "electrical", "Electrical"],
  [/move|moving|truck|load|furniture removal|relocat/i, "moving", "Moving"],
  [/hair|braid|barber|cut my|nails|makeup/i, "hair-styling", "Barber & Beauty"],
  [/fix|repair|door|lock|shelf|shelves|curtain|assemble|paint|handyman|broken/i, "handyman", "Handyman"],
  [/deliver|parcel|driver|pick up|drop off|errand|shopping/i, "driving", "Delivery"],
];

const nav = (target: string, title: string, body: string): TourStep => ({ target: `nav:${target}`, title, body });

/** The built-in brain. Small on purpose: the questions people actually ask, and the job they describe. */
function answer(text: string, role: string): Msg {
  const t = text.toLowerCase();
  const provider = role === "provider";

  if (/tour|show me around|how does (this|it|the app) work|where is everything|new here|getting started/.test(t)) {
    return { from: "bot", text: "Let me walk you around. I'll point at each part of the app.", actions: [{ label: "Start the tour", tour: true }] };
  }
  if (/wallet|top ?up|balance|commission|fee|charge|ecocash|credit/.test(t)) {
    return provider
      ? {
          from: "bot",
          text: "Sending offers is free, and your first 3 jobs are fee-free. After that, a 10% commission comes out of your wallet, which you top up in Wallet.",
          actions: [{ label: "Open my wallet", href: "/earnings" }, { label: "Show me where", spot: nav("/earnings", "Your wallet", "Your balance, top-ups and fee-free jobs left.") }],
        }
      : { from: "bot", text: "Posting jobs is free and you pay the worker in cash when the job is done. There's nothing to top up." };
  }
  if (/pay|cash|money|price|cost|how much/.test(t) && !provider) {
    return { from: "bot", text: "You pay the worker in cash, only when the job is done. Workers offer a price on your job and you choose. Posting is free." };
  }
  if (/verif|id |id$|identity|badge/.test(t)) {
    return provider
      ? { from: "bot", text: "Verify your ID on your profile. It takes about 2 minutes and you need it to send offers.", actions: [{ label: "Go to my profile", href: "/profile" }] }
      : { from: "bot", text: "Look for the Verified badge on a worker's profile and offers. It means their ID was checked." };
  }
  if (/message|chat|talk|contact|phone number|call/.test(t)) {
    return {
      from: "bot",
      text: "All your chats are in Messages. Phone numbers stay hidden until you book, which keeps both sides safe.",
      actions: [{ label: "Open Messages", href: "/messages" }, { label: "Show me where", spot: nav("/messages", "Messages", "Every chat with clients and workers lives here.") }],
    };
  }
  if (provider) {
    if (/offer|bid|quote|applied/.test(t)) {
      return {
        from: "bot",
        text: "Open a job in Find work, set your price and when you can start, and send. Track your offers in My offers.",
        actions: [{ label: "Find work", href: "/work" }, { label: "My offers", href: "/my-bids" }],
      };
    }
    if (/schedule|booking|today|status|on the way|arrived/.test(t)) {
      return { from: "bot", text: "Jobs you've won are in Schedule. Update the status as you go so the client can follow.", actions: [{ label: "Open Schedule", href: "/schedule" }] };
    }
    if (/profile|photo|service|rate|portfolio|bio/.test(t)) {
      return { from: "bot", text: "Your photo, services, rates and past work are on your profile. Complete profiles win more jobs.", actions: [{ label: "Edit my profile", href: "/profile" }] };
    }
    const trade = TRADES.find(([re]) => re.test(t));
    if (/job|work|find|near|gig|earn/.test(t) || trade) {
      return {
        from: "bot",
        text: trade ? `Here are open ${trade[2].toLowerCase()} jobs near you.` : "Here are the open jobs near you. Filter by your trade at the top.",
        actions: [{ label: "Find work", href: trade ? `/work?category=${trade[1]}` : "/work" }],
      };
    }
  } else {
    if (/my jobs?|offers?|bids?|quotes?/.test(t) && !/post|need/.test(t)) {
      return { from: "bot", text: "Your jobs and the offers on them are in My jobs. Open a job to compare offers and hire.", actions: [{ label: "Open My jobs", href: "/jobs" }] };
    }
    if (/booking|track|on the way|arrived|where is (my|the) worker/.test(t)) {
      return { from: "bot", text: "Bookings shows each job live: confirmed, on the way, arrived, working, done.", actions: [{ label: "Open Bookings", href: "/bookings" }] };
    }
    if (/browse|find (a|someone)|book (a|someone)|hire (a|someone) (now|directly)/.test(t)) {
      return { from: "bot", text: "Browse lets you pick a verified worker yourself and book directly.", actions: [{ label: "Browse workers", href: "/browse" }] };
    }
    if (/become a worker|earn|work as|switch|provider/.test(t)) {
      return { from: "bot", text: "You can earn too. Switch to worker mode in Account. Nothing you've posted is lost.", actions: [{ label: "Open Account", href: "/account" }] };
    }
    const trade = TRADES.find(([re]) => re.test(t));
    if (trade || /post|need|hire|someone to|help with|looking for/.test(t)) {
      const title = text.replace(/^(i (need|want)|please|can you|help me|looking for)\s+(someone|a person|somebody)?\s*(to)?\s*/i, "").trim();
      const nice = title ? title.charAt(0).toUpperCase() + title.slice(1).replace(/[.?!]+$/, "") : "";
      const p = new URLSearchParams();
      if (trade) p.set("category", trade[1]);
      if (nice && nice.length <= 80 && trade) p.set("q", nice);
      return {
        from: "bot",
        text: trade ? `Sounds like a ${trade[2].toLowerCase()} job. I've started it for you: check the details and tap Post. It's free.` : "Let's post your job. It takes about a minute and it's free.",
        actions: [{ label: trade ? "Open my job" : "Post a job", href: `/post-job${p.toString() ? `?${p}` : ""}` }],
      };
    }
  }
  if (/support|problem|wrong|dispute|refund|complain|report|scam|unsafe/.test(t)) {
    return { from: "bot", text: "Sorry about that. Our team can sort it out: send the details through Help & support in your account.", actions: [{ label: "Get support", href: provider ? "/profile" : "/account" }] };
  }
  return {
    from: "bot",
    text: provider ? "I can help you find work, send offers, top up your wallet or get verified. What would you like to do?" : "I can post a job for you, find a worker, or show you around. What do you need done?",
    actions: [{ label: "Show me around", tour: true }],
  };
}

const SUGGEST: Record<string, string[]> = {
  customer: ["I need my grass cut", "How do I pay?", "Where are my offers?", "Show me around"],
  provider: ["Find jobs near me", "How do fees work?", "Verify my ID", "Show me around"],
};

function Buddy({ role, name }: { role: string; name: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>(() => [
    {
      from: "bot",
      text: `Hi ${name.split(" ")[0] || "there"}! I'm Pocket. Tell me what you want to do and I'll take you there${role === "customer" ? ", or describe a job and I'll start it for you" : ""}.`,
    },
  ]);
  const [text, setText] = useState("");
  const [thinking, setThinking] = useState(false);
  const [ai, setAi] = useState<"unknown" | "on" | "off">("unknown");
  const [voice, setVoice] = useState(false);
  const pending = useRef<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const say = useCallback((m: Msg) => setMsgs((list) => [...list, m]), []);

  const run = useCallback(
    (a: Action) => {
      if (a.tour) {
        setOpen(false);
        window.dispatchEvent(new Event("pj:tour"));
      } else if (a.spot) {
        setOpen(false);
        window.dispatchEvent(new CustomEvent("pj:spotlight", { detail: a.spot }));
      } else if (a.href) {
        router.push(a.href);
        if (window.innerWidth < 640) setOpen(false);
      }
    },
    [router]
  );

  const conversation = useConversation({
    clientTools: {
      go_to: ({ path }: { path?: string }) => {
        if (typeof path === "string" && path.startsWith("/") && !path.startsWith("//")) router.push(path);
        return "opened";
      },
      point_at: ({ target, title, body }: { target?: string; title?: string; body?: string }) => {
        window.dispatchEvent(new CustomEvent("pj:spotlight", { detail: { target: String(target ?? ""), title: String(title ?? "Here"), body: String(body ?? "") } }));
        return "highlighted";
      },
      start_job_post: ({ category, title, description }: { category?: string; title?: string; description?: string }) => {
        const p = new URLSearchParams();
        if (category) p.set("category", String(category));
        if (title) p.set("q", String(title).slice(0, 200));
        if (description) p.set("desc", String(description).slice(0, 2000));
        router.push(`/post-job?${p}`);
        return "The job form is open and filled in. Ask them to check it and tap Post.";
      },
      show_tour: () => {
        setOpen(false);
        window.dispatchEvent(new Event("pj:tour"));
        return "tour started";
      },
    },
    onMessage: ({ message, role: who }) => {
      if (!message) return;
      setThinking(false);
      if (who !== "user") say({ from: "bot", text: message });
    },
    onError: () => {
      setThinking(false);
      setAi("off");
    },
  });

  const status = conversation.status;

  // Send what was typed once the AI session is connected.
  useEffect(() => {
    if (status === "connected" && pending.current) {
      conversation.sendUserMessage(pending.current);
      pending.current = null;
    }
  }, [status, conversation]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [msgs, thinking]);

  // Let the agent know where the person is, so "where is…" answers fit the page.
  useEffect(() => {
    if (status === "connected") conversation.sendContextualUpdate(`The person is now on ${pathname}.`);
  }, [pathname, status, conversation]);

  const connect = async (withVoice: boolean) => {
    const s = await api.helpSession().catch(() => ({ enabled: false as const, signedUrl: undefined }));
    if (!s.enabled || !s.signedUrl) {
      setAi("off");
      return false;
    }
    setAi("on");
    conversation.startSession({
      signedUrl: s.signedUrl,
      textOnly: !withVoice,
      overrides: withVoice ? undefined : { conversation: { textOnly: true } },
      dynamicVariables: { user_name: name.split(" ")[0] || "there", role, current_page: pathname },
    });
    return true;
  };

  const send = async (raw: string) => {
    const q = raw.trim();
    if (!q) return;
    setText("");
    say({ from: "me", text: q });

    if (ai !== "off") {
      if (status === "connected") {
        setThinking(true);
        conversation.sendUserMessage(q);
        return;
      }
      if (status !== "connecting") {
        setThinking(true);
        pending.current = q;
        if (await connect(false)) return;
        pending.current = null;
      }
    }
    // Built-in brain.
    setThinking(false);
    const a = answer(q, role);
    say(a);
    // A job described in words: open it straight away, the person still confirms.
    const first = a.actions?.[0];
    if (first?.href?.startsWith("/post-job?")) run(first);
  };

  const toggleVoice = async () => {
    if (voice) {
      conversation.endSession();
      setVoice(false);
      return;
    }
    if (status === "connected") conversation.endSession();
    try {
      await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      say({ from: "bot", text: "I need your microphone for voice. Allow it in your browser, or just type." });
      return;
    }
    if (await connect(true)) setVoice(true);
    else say({ from: "bot", text: "Voice isn't switched on yet. Type your question and I'll help." });
  };


  const tips = SUGGEST[role] ?? SUGGEST.customer;

  return (
    <>
      {/* The button */}
      <button
        type="button"
        data-tour="help"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={open ? "Close help" : "Open help"}
        className={`fixed right-4 z-[90] flex items-center gap-2 rounded-full bg-pj-blue-600 p-2.5 font-semibold text-white shadow-[0_14px_30px_-10px_rgba(37,99,235,.8)] transition hover:bg-pj-blue-700 active:scale-95 sm:right-5 sm:py-3 sm:pl-3 sm:pr-5 ${
          // The posting flow has a sticky Continue button along the bottom: sit above it.
          pathname.startsWith("/post-job") ? "bottom-28" : "bottom-5"
        }`}
      >
        <span className="relative grid h-8 w-8 place-items-center rounded-full bg-white/20">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {open ? <path d="M6 18 18 6M6 6l12 12" /> : <path d="M8 10h.01M12 10h.01M16 10h.01M21 12c0 4.4-4 8-9 8a9.9 9.9 0 0 1-4.3-1L3 20l1.3-3.9A7.6 7.6 0 0 1 3 12c0-4.4 4-8 9-8s9 3.6 9 8Z" />}
          </svg>
          {voice && <span className="absolute -right-0.5 -top-0.5 h-3 w-3 animate-ping rounded-full bg-emerald-400" />}
        </span>
        <span className="hidden sm:inline">{open ? "Close" : "Help"}</span>
      </button>

      {/* The chat */}
      {open && (
        <div
          role="dialog"
          aria-label="PocketJobs help"
          className="fixed inset-x-3 bottom-[5.5rem] z-[90] flex max-h-[min(620px,calc(100dvh-140px))] flex-col overflow-hidden rounded-[26px] bg-white shadow-[0_30px_80px_-20px_rgba(11,26,85,.55)] ring-1 ring-pj-slate-200 sm:inset-x-auto sm:right-5 sm:w-[380px]"
        >
          <div className="flex items-center gap-3 bg-gradient-to-br from-[#0B1A55] to-pj-blue-600 px-5 py-4 text-white">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-white/15 text-lg font-extrabold">P</span>
            <div className="min-w-0 flex-1">
              <p className="font-bold leading-tight">Pocket</p>
              <p className="text-xs text-blue-100">
                {voice ? (conversation.isSpeaking ? "Speaking…" : "Listening… talk to me") : ai === "on" ? "AI help, ask me anything" : "Your PocketJobs helper"}
              </p>
            </div>
          </div>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-pj-slate-50 px-4 py-4">
            {msgs.map((m, i) => (
              <div key={i} className={m.from === "me" ? "flex justify-end" : ""}>
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[15px] leading-relaxed ${
                    m.from === "me" ? "rounded-br-md bg-pj-blue-600 text-white" : "rounded-bl-md bg-white text-pj-slate-800 ring-1 ring-pj-slate-200"
                  }`}
                >
                  {m.text}
                </div>
                {m.actions && m.actions.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {m.actions.map((a) => (
                      <button
                        key={a.label}
                        type="button"
                        onClick={() => run(a)}
                        className="rounded-full bg-pj-blue-50 px-3.5 py-2 text-sm font-semibold text-pj-blue-700 ring-1 ring-pj-blue-100 hover:bg-pj-blue-100"
                      >
                        {a.label} →
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {thinking && (
              <div className="inline-flex gap-1 rounded-2xl rounded-bl-md bg-white px-4 py-3 ring-1 ring-pj-slate-200" aria-label="Thinking">
                {[0, 1, 2].map((n) => (
                  <span key={n} className="h-2 w-2 animate-bounce rounded-full bg-pj-slate-400" style={{ animationDelay: `${n * 120}ms` }} />
                ))}
              </div>
            )}
            {msgs.length <= 1 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {tips.map((s) => (
                  <button key={s} type="button" onClick={() => send(s)} className="rounded-full bg-white px-3.5 py-2 text-sm font-medium text-pj-slate-700 ring-1 ring-pj-slate-200 hover:ring-pj-blue-300">
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form
            className="flex items-center gap-2 border-t border-pj-slate-100 bg-white p-3"
            onSubmit={(e) => {
              e.preventDefault();
              void send(text);
            }}
          >
            {ai !== "off" && (
              <button
                type="button"
                onClick={toggleVoice}
                aria-label={voice ? "Stop talking" : "Talk to Pocket"}
                className={`grid h-11 w-11 flex-none place-items-center rounded-full ${voice ? "bg-red-500 text-white" : "bg-pj-slate-100 text-pj-slate-600 hover:bg-pj-slate-200"}`}
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  {voice ? <rect x="7" y="7" width="10" height="10" rx="2" /> : <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM19 11a7 7 0 0 1-14 0M12 18v3" />}
                </svg>
              </button>
            )}
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={role === "provider" ? "e.g. find plumbing jobs" : "e.g. I need my tap fixed"}
              aria-label="Ask Pocket"
              className="min-w-0 flex-1 rounded-full bg-pj-slate-100 px-4 py-3 text-[15px] text-pj-slate-900 outline-none focus:ring-2 focus:ring-pj-blue-200"
            />
            <button type="submit" aria-label="Send" className="grid h-11 w-11 flex-none place-items-center rounded-full bg-pj-blue-600 text-white hover:bg-pj-blue-700">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </button>
          </form>
        </div>
      )}
    </>
  );
}

export default function HelpBuddy({ role, name }: { role: string; name: string }) {
  if (role !== "customer" && role !== "provider") return null;
  return (
    <ConversationProvider>
      <Buddy role={role} name={name} />
    </ConversationProvider>
  );
}
