/**
 * Nissan newsroom RSS (BUILD_SHEET 6.1). Both feeds are RSS 2.0 but loose: text is padded with
 * newlines, dates end in " Z" instead of an offset, and description holds a raw <img>.
 * Shapes come from data/probes (2026-12-13). We keep title, link, date and category tags only.
 */
export const NISSAN_USA_RSS = "https://usa.nissannews.com/en-US/rss";
export const NISSAN_GLOBAL_RSS = "https://global.nissannews.com/en/rss";

export interface NewsItem {
  source: string;
  title: string;
  url: string;
  publishedAt: string | null;
  tags: string[];
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
export function decodeEntities(s: string): string {
  return s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, code: string) => {
    if (code[0] === "#") {
      const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[code.toLowerCase()] ?? m;
  });
}

const tag = (block: string, name: string): string | null => {
  const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"));
  if (!m) return null;
  const inner = m[1].replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, "$1");
  return decodeEntities(inner).replace(/\s+/g, " ").trim() || null;
};

/** "Fri, 11 Dec 2026 09:00:00 Z" and friends to ISO UTC, or null when unreadable. */
export function parseRssDate(text: string | null): string | null {
  if (!text) return null;
  let t = text.trim().replace(/\s+/g, " ");
  if (/ Z$/i.test(t)) t = t.replace(/ Z$/i, " +0000");
  const d = new Date(t);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function parseRss(xml: string, source: string): NewsItem[] {
  const items: NewsItem[] = [];
  for (const m of xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)) {
    const block = m[1];
    const title = tag(block, "title");
    const url = tag(block, "link") ?? tag(block, "guid");
    if (!title || !url) continue;
    const tags = [...block.matchAll(/<category\b[^>]*\bterm="([^"]*)"/gi)].map((c) => decodeEntities(c[1]).trim()).filter(Boolean);
    for (const c of block.matchAll(/<category(?:\s[^>]*)?>([^<]+)<\/category>/gi)) tags.push(decodeEntities(c[1]).trim());
    items.push({ source, title, url: url.replace(/^http:\/\//i, "https://"), publishedAt: parseRssDate(tag(block, "pubDate")), tags: [...new Set(tags)] });
  }
  return items;
}

/** Adds the catalog model names a headline mentions, so news can be filtered by model. */
export function tagModels(item: NewsItem, models: string[]): NewsItem {
  const hay = `${item.title} ${item.tags.join(" ")}`.toLowerCase();
  const hits = models.filter((m) => {
    const needle = m.toLowerCase();
    const i = hay.indexOf(needle);
    if (i < 0) return false;
    const before = hay[i - 1], after = hay[i + needle.length];
    return (!before || !/[a-z0-9]/.test(before)) && (!after || !/[a-z0-9]/.test(after));
  });
  return { ...item, tags: [...new Set([...item.tags, ...hits.map((h) => `model:${h}`)])] };
}

export async function fetchText(url: string, opts: { fetch?: typeof fetch; timeoutMs?: number } = {}): Promise<{ status: number; body: string }> {
  const f = opts.fetch ?? fetch;
  const res = await f(url, { headers: { "user-agent": "BuyerDesk/0.1 (personal research tool; polite feed reader)" }, signal: AbortSignal.timeout(opts.timeoutMs ?? 15000) });
  const body = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${new URL(url).host}`);
  return { status: res.status, body };
}
