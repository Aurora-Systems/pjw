"use client";

import type { AppTheme, SavedTheme } from "../components/festive/themeStore";
import type {
  AccountType,
  AdminAction,
  AdminJob,
  AdminMetrics,
  AdminUser,
  AdminUserPatched,
  AdminUserStatus,
  AdminWalletAction,
  AdminWalletTxn,
  AdminWalletView,
  Bid,
  Booking,
  BookingEvent,
  BookingStatus,
  Category,
  Conversation,
  CorporateDashboard,
  CorporateProfile,
  Dispute,
  Enquiry,
  EnquiryCounts,
  EnquiryDetail,
  EnquiryReply,
  EnquiryStatus,
  Message,
  Earnings,
  Wallet,
  Job,
  MyBid,
  OpenJob,
  Provider,
  ProviderDashboard,
  ProviderDetail,
  ProviderService,
  Review,
  SavedAddress,
  ProviderBlock,
  SafetyInbox,
  User,
  UserRole,
  VerificationItem,
  WorkforceRequest,
  AudienceCounts,
  Broadcast,
  BroadcastChunkOutcome,
  BroadcastDraft,
  BroadcastProgress,
} from "./types";

const TOKEN_KEY = "pj_token";
/** The device session's refresh token (sessions that renew themselves; see lib/auth.ts). */
const REFRESH_KEY = "pj_refresh";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}
/** Replace only the short sign-in token (e.g. after a role switch); the session stays. */
export function setToken(token: string) {
  window.localStorage.setItem(TOKEN_KEY, token);
}
export function getRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(REFRESH_KEY);
}
/** Store a whole sign-in answer: the token and, when the server gave one, the refresh token. */
export function setSession(s: { token: string; refresh_token?: string }) {
  window.localStorage.setItem(TOKEN_KEY, s.token);
  if (s.refresh_token) window.localStorage.setItem(REFRESH_KEY, s.refresh_token);
  else window.localStorage.removeItem(REFRESH_KEY);
}
export function clearToken() {
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(REFRESH_KEY);
}

/** Ends this device's session on the server too (best effort), then forgets it locally. */
export async function signOutThisDevice(): Promise<void> {
  const token = getToken();
  const refresh_token = getRefreshToken();
  clearToken();
  try {
    await fetch("/api/auth/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(refresh_token ? { refresh_token } : {}),
    });
  } catch {
    /* offline: the refresh token is gone from this browser anyway */
  }
}

/**
 * Swap the refresh token for a new pair. One at a time: parallel requests that all hit an
 * expired token share a single refresh (each refresh token works once).
 */
let refreshing: Promise<boolean> | null = null;
async function renewSession(): Promise<boolean> {
  const refresh_token = getRefreshToken();
  if (!refresh_token) return false;
  if (!refreshing) {
    refreshing = (async () => {
      for (let attempt = 0; attempt < 2; attempt++) {
        const res = await fetch("/api/auth/refresh", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh_token: getRefreshToken() }),
        }).catch(() => null);
        if (!res) return false;
        if (res.status === 409) continue; // another tab renewed it a moment ago: try again
        if (!res.ok) {
          if (res.status === 401) clearToken();
          return false;
        }
        setSession(await res.json());
        return true;
      }
      return false;
    })().finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}

export class ApiError extends Error {
  status: number;
  /** Machine-readable reason from the server, e.g. "admin_mfa_required". */
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(
  path: string,
  opts: { method?: string; body?: unknown; auth?: boolean; retried?: boolean; adminCode?: string } = {}
): Promise<T> {
  const { method = "GET", body, auth = false } = opts;
  // This website supports sessions that renew themselves (short tokens + refresh).
  const headers: Record<string, string> = { "X-PJ-Session": "refresh" };
  if (opts.adminCode) headers["X-Admin-Code"] = opts.adminCode;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (auth) {
    const token = getToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }
  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  // Sign-in token ran out: renew the session once and repeat the request.
  if (res.status === 401 && auth && !opts.retried && getRefreshToken() && (await renewSession())) {
    return request<T>(path, { ...opts, retried: true });
  }
  // Sensitive admin change (money, roles, bans): the server wants a fresh authenticator code.
  if (res.status === 403 && data?.code === "admin_code_required" && !opts.adminCode && typeof window !== "undefined") {
    const code = window.prompt(`${data.error}\n\nCode from your authenticator app (or a recovery code):`)?.trim();
    if (code) return request<T>(path, { ...opts, adminCode: code });
  }
  if (!res.ok) throw new ApiError(data?.error || `Request failed (${res.status})`, res.status, data?.code);
  return data as T;
}

interface AuthResponse {
  token: string;
  refresh_token?: string;
  user: User;
}

export const api = {
  requestOtp: (email: string) =>
    request<{ ok: boolean }>("/auth/otp/request", { method: "POST", body: { email } }),
  verifyOtp: (body: { email: string; otp: string; role?: UserRole; full_name?: string; account_type?: AccountType; signup?: boolean }) =>
    request<AuthResponse>("/auth/otp/verify", { method: "POST", body }),
  devLogin: (body: { email: string; role?: UserRole; full_name?: string; account_type?: AccountType }) =>
    request<AuthResponse>("/auth/dev-login", { method: "POST", body }),
  me: () => request<{ user: User }>("/auth/me", { auth: true }),
  // Admin two-step sign-in (authenticator app)
  mfaSetup: () => request<{ secret: string; otpauth_url: string; qr_svg: string }>("/auth/mfa/setup", { method: "POST", auth: true }),
  mfaEnable: (code: string) =>
    request<{ token: string; refresh_token?: string; recovery_codes: string[] }>("/auth/mfa/enable", { method: "POST", body: { code }, auth: true }),
  mfaVerify: (code: string) =>
    request<{ token: string; recovery_left?: number }>("/auth/mfa/verify", { method: "POST", body: { code }, auth: true }),
  resetAdminMfa: (id: string, reason?: string) =>
    request<{ ok: boolean }>(`/admin/users/${id}/mfa-reset`, { method: "POST", body: { reason }, auth: true }),
  becomeProvider: () => request<AuthResponse>("/account/become-provider", { method: "POST", auth: true }),
  becomeCustomer: () => request<AuthResponse>("/account/become-customer", { method: "POST", auth: true }),

  categories: () => request<{ categories: Category[] }>("/categories"),
  sos: (body: { lat?: number | null; lng?: number | null; accuracy?: number | null; booking_id?: string | null; note?: string | null; kind?: "alert" | "safe" }) =>
    request<{ ok: boolean }>("/sos", { method: "POST", body, auth: true }),
  providers: (params: { category?: string; q?: string; verified?: boolean; maxRate?: number; sort?: string } = {}) => {
    const qs = new URLSearchParams();
    if (params.category) qs.set("category", params.category);
    if (params.q) qs.set("q", params.q);
    if (params.verified) qs.set("verified", "true");
    if (params.maxRate != null) qs.set("maxRate", String(params.maxRate));
    if (params.sort) qs.set("sort", params.sort);
    const s = qs.toString();
    return request<{ providers: Provider[] }>(`/providers${s ? `?${s}` : ""}`);
  },
  provider: (id: string) =>
    request<{ provider: ProviderDetail; services: ProviderService[]; reviews: Review[]; portfolio: string[] }>(
      `/providers/${id}`
    ),

  myJobs: () => request<{ jobs: Job[] }>("/jobs", { auth: true }),
  postJob: (body: Record<string, unknown>) => request<{ job: Job; notified?: number }>("/jobs", { method: "POST", body, auth: true }),
  /** What people actually paid for this trade (null until there are enough hires). Public. */
  priceGuide: (category: string) =>
    request<{ guide: { low: number; typical: number; high: number; sample: number } | null }>(`/price-guide?category=${encodeURIComponent(category)}`),
  /** Marketplace activity for the home screen (jobs today, latest jobs, recently completed). Public. */
  activity: () =>
    request<{
      jobs_today: number;
      recent_jobs: { id: string; title: string; category: string | null; icon: string | null; area: string | null; budget_min: string | null; budget_max: string | null; created_at: string }[];
      recent_completed: { id: string; category: string | null; icon: string | null; area: string | null; rating: number | null; completed_at: string }[];
    }>("/activity"),
  job: (id: string) => request<{ job: Job; bids: Bid[] }>(`/jobs/${id}`, { auth: true }),
  cancelJob: (id: string) =>
    request<{ job: Job }>(`/jobs/${id}`, { method: "PATCH", body: { status: "cancelled" }, auth: true }),
  submitBid: (jobId: string, body: Record<string, unknown>) =>
    request<{ bid: Bid }>(`/jobs/${jobId}/bids`, { method: "POST", body, auth: true }),
  acceptBid: (bidId: string) =>
    request<{ booking: Booking; hired_count: number; workers_needed: number; fully_staffed: boolean }>(
      `/bids/${bidId}/accept`,
      { method: "POST", auth: true }
    ),

  bookings: () => request<{ bookings: Booking[] }>("/bookings", { auth: true }),
  /** The shared job page: booking + originating job details + status timeline + the viewer's role. */
  booking: (id: string) =>
    request<{ booking: Booking; timeline: BookingEvent[]; viewer_role: "customer" | "provider" }>(
      `/bookings/${id}`,
      { auth: true }
    ),
  /** Provider confirms they received the cash (they hold it, so only they can confirm). */
  confirmBookingPaid: (id: string) =>
    request<{ booking: Booking }>(`/bookings/${id}/payment`, {
      method: "PATCH",
      body: { paid: true },
      auth: true,
    }),

  // uploads / account / portfolio / verification
  // Mint a presigned URL for a direct-to-R2 upload; client PUTs bytes then stores `url`.
  signUpload: (body: { kind?: string; mime: string; size: number }) =>
    request<{ key: string; uploadUrl: string; url: string }>("/uploads", { method: "POST", body, auth: true }),
  updateAccount: (body: { full_name?: string; avatar_url?: string; city?: string; payout_number?: string }) =>
    request<{ user: User }>("/account", { method: "PATCH", body, auth: true }),
  deleteAccount: () => request<{ ok: boolean }>("/account", { method: "DELETE", auth: true }),
  /** Download a copy of your data (triggers a file save in the browser). */
  downloadMyData: async () => {
    const get = () => fetch("/api/account/export", { headers: { Authorization: `Bearer ${getToken() ?? ""}` } });
    let res = await get();
    if (res.status === 401 && (await renewSession())) res = await get();
    if (!res.ok) {
      const t = await res.text();
      throw new ApiError(JSON.parse(t || "{}")?.error || "Could not prepare your data", res.status);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "pocketjobs-my-data.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
  /** Ask us to email a copy of your data to your registered address. */
  requestMyData: () => request<{ ok: boolean; email: string }>("/account/data-request", { method: "POST", auth: true }),

  // saved addresses
  addresses: () => request<{ addresses: SavedAddress[] }>("/addresses", { auth: true }),
  addAddress: (body: { label?: string; address: string; lat?: number; lng?: number }) =>
    request<{ address: SavedAddress }>("/addresses", { method: "POST", body, auth: true }),
  deleteAddress: (id: string) =>
    request<{ ok: boolean }>(`/addresses/${id}`, { method: "DELETE", auth: true }),

  // provider availability blocks
  providerBlocks: (from?: string, to?: string) => {
    const qs = new URLSearchParams();
    if (from) qs.set("from", from);
    if (to) qs.set("to", to);
    const s = qs.toString();
    return request<{ blocks: ProviderBlock[] }>(`/provider/blocks${s ? `?${s}` : ""}`, { auth: true });
  },
  addBlock: (body: { start_at: string; end_at: string; reason?: string }) =>
    request<{ block: ProviderBlock }>("/provider/blocks", { method: "POST", body, auth: true }),
  deleteBlock: (id: string) =>
    request<{ ok: boolean }>(`/provider/blocks/${id}`, { method: "DELETE", auth: true }),

  // public testimonials (marketing)
  testimonials: () =>
    request<{ testimonials: { comment: string; reviewer_first_name: string; provider_name: string; primary_category: string | null }[] }>(
      "/testimonials"
    ),
  portfolio: () =>
    request<{ portfolio: { id: string; url: string }[] }>("/provider/portfolio", { auth: true }),
  addPortfolio: (url: string) =>
    request<{ item: { id: string; url: string } }>("/provider/portfolio", { method: "POST", body: { url }, auth: true }),
  deletePortfolio: (id: string) =>
    request<{ ok: boolean }>(`/provider/portfolio/${id}`, { method: "DELETE", auth: true }),
  startVerification: () =>
    request<{ url: string; session_id: string }>("/verification/start", { method: "POST", auth: true }),
  verificationStatus: () =>
    request<{
      verification_status: string;
      /** Permission-to-work gate (an admin can grant this) — NOT proof of KYC. */
      id_verified: boolean;
      didit_status: string | null;
      /** Completed Didit KYC and approved. The only thing that counts as "verified". */
      didit_verified: boolean;
    }>("/verification/status", { auth: true }),

  // payments (Pesepay)
  initiatePayment: (booking_id: string) =>
    request<{ redirectUrl: string; referenceNumber: string }>("/payments/initiate", {
      method: "POST",
      body: { booking_id },
      auth: true,
    }),
  paymentStatus: (reference: string) =>
    request<{ status: string; paid: boolean }>(`/payments/status?reference=${encodeURIComponent(reference)}`, {
      auth: true,
    }),
  createBooking: (body: Record<string, unknown>) =>
    request<{ booking: Booking }>("/bookings", { method: "POST", body, auth: true }),
  updateBooking: (id: string, status: BookingStatus) =>
    request<{ booking: Booking }>(`/bookings/${id}`, { method: "PATCH", body: { status }, auth: true }),

  postReview: (body: Record<string, unknown>) => request<{ review: Review }>("/reviews", { method: "POST", body, auth: true }),

  providerDashboard: () => request<ProviderDashboard>("/provider/dashboard", { auth: true }),
  /**
   * Open jobs to bid on. With no args the API defaults the feed to the provider's own trade;
   * pass `all: true` to genuinely show every trade (omitting the category alone does NOT).
   */
  providerOpenJobs: (opts?: { category?: string; q?: string; mine?: boolean }) => {
    const p = new URLSearchParams();
    if (opts?.category) p.set("category", opts.category);
    if (opts?.q) p.set("q", opts.q);
    // The feed shows every trade by default; ?mine=true narrows it to the provider's own trade.
    if (opts?.mine) p.set("mine", "true");
    const s = p.toString();
    return request<{ jobs: OpenJob[] }>(`/provider/jobs${s ? `?${s}` : ""}`, { auth: true });
  },
  providerBids: () => request<{ bids: MyBid[] }>("/provider/bids", { auth: true }),
  providerEarnings: () => request<Earnings>("/provider/earnings", { auth: true }),
  // Provider prepaid wallet (balance + top-ups + commission ledger).
  wallet: () => request<Wallet>("/provider/wallet", { auth: true }),
  topup: (amount: number) =>
    request<{ redirectUrl: string; referenceNumber: string }>("/provider/topup", {
      method: "POST",
      body: { amount },
      auth: true,
    }),
  boost: (plan: string) => request<{ ok: boolean }>("/provider/boost", { method: "POST", body: { plan }, auth: true }),

  providerProfile: () =>
    request<{ profile: Record<string, unknown>; services: ProviderService[] }>("/provider/profile", { auth: true }),
  updateProviderProfile: (body: Record<string, unknown>) =>
    request<{ profile: Record<string, unknown> }>("/provider/profile", { method: "PATCH", body, auth: true }),
  providerServices: () =>
    request<{ services: ProviderService[] }>("/provider/services", { auth: true }),
  addService: (body: { category?: string; title: string; rate: number; rate_type?: string }) =>
    request<{ service: ProviderService }>("/provider/services", { method: "POST", body, auth: true }),
  deleteService: (id: string) =>
    request<{ ok: boolean }>(`/provider/services/${id}`, { method: "DELETE", auth: true }),

  corporateProfile: () => request<{ profile: CorporateProfile }>("/corporate/profile", { auth: true }),
  updateCorporateProfile: (body: Record<string, unknown>) =>
    request<{ profile: CorporateProfile }>("/corporate/profile", { method: "PATCH", body, auth: true }),
  corporateDashboard: () => request<CorporateDashboard>("/corporate/dashboard", { auth: true }),
  workforceRequests: () => request<{ requests: WorkforceRequest[] }>("/workforce", { auth: true }),
  createWorkforceRequest: (body: Record<string, unknown>) =>
    request<{ request: WorkforceRequest }>("/workforce", { method: "POST", body, auth: true }),

  adminMetrics: () => request<AdminMetrics>("/admin/metrics", { auth: true }),
  adminVerifications: () => request<{ queue: VerificationItem[] }>("/admin/verifications", { auth: true }),
  reviewVerification: (user_id: string, action: "approve" | "reject") =>
    request<{ ok: boolean }>("/admin/verifications", { method: "PATCH", body: { user_id, action }, auth: true }),
  adminDisputes: () => request<{ disputes: Dispute[] }>("/admin/disputes", { auth: true }),
  resolveDispute: (id: string) =>
    request<{ dispute: Dispute }>("/admin/disputes", { method: "PATCH", body: { id, status: "resolved" }, auth: true }),

  // ── Admin operations console (/admin) ────────────────────────────────────────────────
  // Everything below is admin-only and every state-changing call is written to admin_actions
  // server-side, so the `reason` these take is not decoration — it is the audit trail.

  adminUsers: (params: { q?: string; role?: string; status?: AdminUserStatus; limit?: number; offset?: number } = {}) => {
    const p = new URLSearchParams();
    if (params.q) p.set("q", params.q);
    if (params.role) p.set("role", params.role);
    if (params.status) p.set("status", params.status);
    if (params.limit != null) p.set("limit", String(params.limit));
    if (params.offset) p.set("offset", String(params.offset));
    const s = p.toString();
    return request<{ users: AdminUser[]; total: number }>(`/admin/users${s ? `?${s}` : ""}`, { auth: true });
  },
  /**
   * Grant/revoke the permission-to-work gate, or change a role.
   * `id_verified` is NOT the public Verified badge — that comes from Didit KYC alone.
   */
  adminUpdateUser: (id: string, body: { id_verified?: boolean; role?: UserRole; reason?: string }) =>
    request<{ user: AdminUserPatched }>(`/admin/users/${id}`, { method: "PATCH", body, auth: true }),
  /** Contact one user: email (support template) and/or an in-app notification with a push. */
  adminMessageUser: (id: string, body: { subject?: string; message: string; email?: boolean; app?: boolean }) =>
    request<{ ok: boolean; emailed: boolean; in_app: boolean; email_on_file: boolean }>(`/admin/users/${id}/message`, { method: "POST", body, auth: true }),
  /** Ban (soft delete + revoke every session) or reinstate. */
  adminBanUser: (id: string, ban: boolean, reason?: string) =>
    request<{ ok: boolean; banned: boolean }>(`/admin/users/${id}/ban`, {
      method: "POST",
      body: { ban, reason },
      auth: true,
    }),

  adminJobs: (params: { status?: string; q?: string; limit?: number; offset?: number } = {}) => {
    const p = new URLSearchParams();
    if (params.status) p.set("status", params.status);
    if (params.q) p.set("q", params.q);
    if (params.limit != null) p.set("limit", String(params.limit));
    if (params.offset) p.set("offset", String(params.offset));
    const s = p.toString();
    return request<{ jobs: AdminJob[]; total: number }>(`/admin/jobs${s ? `?${s}` : ""}`, { auth: true });
  },
  /** Take a job down. Refused (409) once anyone is hired — cancel their booking instead. */
  adminCancelJob: (id: string, reason: string) =>
    request<{ job: Job; emailed: boolean; emailed_to: string | null; has_email: boolean }>(`/admin/jobs/${id}`, {
      method: "PATCH",
      body: { status: "cancelled", reason },
      auth: true,
    }),

  adminWallet: (userId: string, limit?: number) =>
    request<AdminWalletView>(`/admin/wallet/${userId}${limit ? `?limit=${limit}` : ""}`, { auth: true }),
  /**
   * A hand-made money movement. `reason` is required by the API for every action.
   * The returned `balance` is the balance AFTER the movement — a reversal is allowed to
   * push it negative, so check it and say so.
   */
  adminWalletAction: (
    userId: string,
    body: { action: AdminWalletAction; amount?: number; booking_id?: string; reason: string }
  ) =>
    request<{ balance: number; transaction: AdminWalletTxn }>(`/admin/wallet/${userId}`, {
      method: "POST",
      body,
      auth: true,
    }),

  adminEnquiries: (params: { status?: EnquiryStatus | ""; q?: string; limit?: number; offset?: number } = {}) => {
    const p = new URLSearchParams();
    if (params.status) p.set("status", params.status);
    if (params.q) p.set("q", params.q);
    if (params.limit != null) p.set("limit", String(params.limit));
    if (params.offset) p.set("offset", String(params.offset));
    const s = p.toString();
    return request<{ enquiries: Enquiry[]; total: number; counts: EnquiryCounts }>(
      `/admin/enquiries${s ? `?${s}` : ""}`,
      { auth: true }
    );
  },
  adminEnquiry: (id: string) =>
    request<{ enquiry: EnquiryDetail; replies: EnquiryReply[] }>(`/admin/enquiries/${id}`, { auth: true }),
  /**
   * Answer an enquiry. The reply is saved first and emailed best-effort, so `emailed:false`
   * means "stored but the person never got it" — the console must show that, not swallow it.
   */
  replyToEnquiry: (id: string, body: string) =>
    request<{ reply: EnquiryReply; emailed: boolean }>(`/admin/enquiries/${id}/reply`, {
      method: "POST",
      body: { body },
      auth: true,
    }),
  setEnquiryStatus: (id: string, status: EnquiryStatus) =>
    request<{ enquiry: EnquiryDetail }>(`/admin/enquiries/${id}`, { method: "PATCH", body: { status }, auth: true }),

  adminAudit: (limit = 100) => request<{ actions: AdminAction[] }>(`/admin/audit?limit=${limit}`, { auth: true }),

  // Mass email
  adminBroadcasts: () => request<{ broadcasts: Broadcast[] }>("/admin/broadcasts", { auth: true }),
  adminBroadcastAudiences: () => request<{ audiences: AudienceCounts }>("/admin/broadcasts/audience", { auth: true }),
  adminBroadcastPreview: (draft: BroadcastDraft) =>
    request<{ subject: string; html: string }>("/admin/broadcasts/preview", { method: "POST", body: draft, auth: true }),
  adminBroadcastTest: (draft: BroadcastDraft, to?: string | null) =>
    request<{ ok: true; sent_to: string }>("/admin/broadcasts/test", {
      method: "POST",
      body: { draft, to: to || null },
      auth: true,
    }),
  adminCreateBroadcast: (draft: BroadcastDraft) =>
    request<{ broadcast: Broadcast }>("/admin/broadcasts", { method: "POST", body: draft, auth: true }),
  adminBroadcastSend: (id: string) =>
    request<{ outcome: BroadcastChunkOutcome; progress: BroadcastProgress; error?: string | null }>(
      `/admin/broadcasts/${id}/send`,
      { method: "POST", auth: true }
    ),
  adminBroadcastCancel: (id: string) =>
    request<{ progress: BroadcastProgress }>(`/admin/broadcasts/${id}/cancel`, { method: "POST", auth: true }),

  /** A one-time signed link to the AI help agent, or enabled:false when it is not set up. */
  helpSession: () => request<{ enabled: boolean; signedUrl?: string }>("/help/session", { auth: true }),

  // Seasonal theme of the apps and the website
  adminAppTheme: () => request<{ setting: SavedTheme | null; live: SavedTheme }>("/admin/app-theme", { auth: true }),
  setAppTheme: (body: { theme: AppTheme; ends_at?: string }) =>
    request<{ setting: SavedTheme; live: SavedTheme }>("/admin/app-theme", { method: "PUT", body, auth: true }),

  // Mass notification (in-app + push)
  adminPushAudiences: () =>
    request<{ audiences: Record<"all" | "customers" | "providers" | "corporate", { people: number; push: number }> }>("/admin/push", { auth: true }),
  adminPushSend: (body: { audience: "all" | "customers" | "providers" | "corporate"; title: string; body: string; link: "none" | "post" | "jobs-feed" | "verify" | "wallet" | "update" }) =>
    request<{ people: number; in_app: number; push_requested: number; push_accepted: number; push_configured: boolean }>("/admin/push", {
      method: "POST",
      body,
      auth: true,
    }),

  // Safety inbox: reports, flagged chats, flagged reviews, open disputes
  adminSafety: () => request<SafetyInbox>("/admin/safety", { auth: true }),
  adminSafetyAct: (body: { kind: "report" | "chat" | "review"; id: string; action: "dismiss" | "actioned" | "cleared" | "keep" }) =>
    request<{ ok: true }>("/admin/safety", { method: "PATCH", body, auth: true }),

  conversations: () => request<{ conversations: Conversation[] }>("/conversations", { auth: true }),
  startConversation: (counterparty_id: string, job_id?: string) =>
    request<{ conversation: Conversation }>("/conversations", { method: "POST", body: { counterparty_id, job_id }, auth: true }),
  messages: (conversationId: string, after?: string) =>
    request<{ messages: Message[] }>(
      `/conversations/${conversationId}/messages${after ? `?after=${encodeURIComponent(after)}` : ""}`,
      { auth: true }
    ),
  /** Send a chat message. Either `body` or an attachment (or both) must be present. */
  sendMessage: (
    conversationId: string,
    body: string,
    attachment?: { attachment_url: string; attachment_type?: string; attachment_name?: string }
  ) =>
    request<{ message: Message }>(`/conversations/${conversationId}/messages`, {
      method: "POST",
      body: { body, ...(attachment ?? {}) },
      auth: true,
    }),
};
