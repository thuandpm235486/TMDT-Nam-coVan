import { apiRequest } from "@/shared/http";

const key = "mct_visit_v1";
type Visit = { id: string; channel: string; seen: number };

function channel() {
  const medium = new URLSearchParams(location.search).get("utm_medium")?.toLowerCase();
  if (medium === "email") return "email";
  if (medium?.includes("social")) return "social";
  if (medium === "organic" || medium === "cpc") return "search";
  if (medium) return "campaign";
  const host = document.referrer ? new URL(document.referrer).hostname : "";
  if (!host || host === location.hostname) return "direct";
  if (/(^|\.)(google\.[a-z.]+|bing\.com)$/.test(host)) return "search";
  if (/(^|\.)(facebook\.com|instagram\.com|tiktok\.com|zalo\.me)$/.test(host)) return "social";
  return "referral";
}

export async function recordVisit(): Promise<string | undefined> {
  try {
    const saved: Visit | null = JSON.parse(sessionStorage.getItem(key) || "null");
    const now = Date.now();
    const visit = saved && now - saved.seen < 30 * 60_000 ? saved :
      { id: crypto.randomUUID(), channel: channel(), seen: now };
    visit.seen = now;
    sessionStorage.setItem(key, JSON.stringify(visit));
    await apiRequest("POST", "/store/visit", { id: visit.id, channel: visit.channel });
    return visit.id;
  } catch { return undefined; }
}
