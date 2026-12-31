import { z } from "zod";
import { sql } from "@/lib/db";

/**
 * The seasonal theme of the app and the website, switched by an admin (one row in app_theme).
 * Clients poll GET /api/app-theme; they keep the last answer and stop using it at `ends_at` even
 * when offline.
 */
export const THEMES = ["none", "fireworks", "christmas"] as const;
export type AppTheme = (typeof THEMES)[number];

export type ThemeSetting = { theme: AppTheme; starts_at: string; ends_at: string | null };
export type ActiveTheme = { theme: AppTheme; ends_at: string | null };
export const NO_THEME: ActiveTheme = { theme: "none", ends_at: null };

/** What is showing at `now`: the set theme inside its dates, otherwise nothing. */
export function activeTheme(s: ThemeSetting | null, now = new Date()): ActiveTheme {
  if (!s || s.theme === "none" || !s.ends_at) return NO_THEME;
  const t = now.getTime();
  if (t < new Date(s.starts_at).getTime() || t >= new Date(s.ends_at).getTime()) return NO_THEME;
  return { theme: s.theme, ends_at: s.ends_at };
}

/**
 * The stored setting. null when the table isn't there yet (code deployed before the migration), so
 * the plain app shows. Any other database error is thrown: clients then keep what they last had
 * instead of flickering to plain.
 */
export async function readTheme(): Promise<ThemeSetting | null> {
  let rows;
  try {
    rows = await sql`SELECT theme, starts_at, ends_at FROM app_theme WHERE id = 1`;
  } catch (e) {
    if ((e as { code?: string })?.code === "42P01") return null;
    throw e;
  }
  const r = rows[0];
  if (!r || !THEMES.includes(r.theme as AppTheme)) return null;
  return {
    theme: r.theme as AppTheme,
    starts_at: new Date(r.starts_at as string).toISOString(),
    ends_at: r.ends_at ? new Date(r.ends_at as string).toISOString() : null,
  };
}

const MAX_DAYS = 366;

/** What an admin may set. A theme always needs an end date, so none can be left on by accident. */
export const themeSchema = z
  .object({
    theme: z.enum(THEMES),
    starts_at: z.iso.datetime({ offset: true }).nullish(),
    ends_at: z.iso.datetime({ offset: true }).nullish(),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (v.theme === "none") return;
    const fail = (message: string) => ctx.addIssue({ code: "custom", message });
    if (!v.ends_at) return fail("Choose an end date for the theme.");
    const end = Date.parse(v.ends_at);
    const start = v.starts_at ? Date.parse(v.starts_at) : Date.now();
    if (end <= Date.now()) return fail("The end date has already passed.");
    if (end <= start) return fail("The end date must be after the start date.");
    if (end - Date.now() > MAX_DAYS * 86400_000) return fail("The end date can be at most a year away.");
  });

export async function saveTheme(v: z.infer<typeof themeSchema>, adminId: string): Promise<ThemeSetting> {
  const start = v.starts_at ?? new Date().toISOString();
  const end = v.theme === "none" ? null : (v.ends_at ?? null);
  const rows = await sql`
    INSERT INTO app_theme (id, theme, starts_at, ends_at, updated_at, updated_by)
    VALUES (1, ${v.theme}, ${start}, ${end}, now(), ${adminId})
    ON CONFLICT (id) DO UPDATE SET theme = EXCLUDED.theme, starts_at = EXCLUDED.starts_at,
      ends_at = EXCLUDED.ends_at, updated_at = now(), updated_by = EXCLUDED.updated_by
    RETURNING theme, starts_at, ends_at
  `;
  const r = rows[0];
  return {
    theme: r.theme as AppTheme,
    starts_at: new Date(r.starts_at as string).toISOString(),
    ends_at: r.ends_at ? new Date(r.ends_at as string).toISOString() : null,
  };
}
