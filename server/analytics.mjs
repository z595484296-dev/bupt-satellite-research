import { readFile } from "node:fs/promises";
import { createHash, createHmac, randomBytes } from "node:crypto";
import path from "node:path";
import { atomicWriteJson } from "./atomic-file.mjs";

const DEFAULT_DISPLAY_BASE = {
  siteBase: 5126,
  entryBase: 300,
  seed: "satnet-base-v1",
};
const MAX_SITE_BASE = 10_000_000;
const MAX_ENTRY_BASE = 1_000_000;

const BOT_PATTERN =
  /(?:bot|spider|crawl|slurp|mediapartners|facebookexternalhit|bingpreview|ahrefs|semrush|mj12bot|dotbot|petalbot|bytespider|gptbot|claudebot|lighthouse|pagespeed|curl\/|wget\/|python-requests|go-http-client)/i;

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_DAILY_DAYS = 180;
const VISITOR_RETENTION_DAYS = 90;
const MAX_VISITORS_PER_DAY = 10000;
const MAX_PAGES = 500;
const MAX_REFERRERS = 200;
const MAX_DEDUP_KEYS = 5000;

const dateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Shanghai",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function shanghaiDate(date = new Date()) {
  const parts = dateFormatter.formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type)?.value || "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function isBotUserAgent(ua = "") {
  return BOT_PATTERN.test(String(ua || ""));
}

export function parseReferrer(referrer = "", host = "") {
  const raw = String(referrer || "").trim();
  if (!raw) return "direct";
  try {
    const parsed = new URL(raw);
    if (!["http:", "https:"].includes(parsed.protocol)) return "direct";
    const refHost = parsed.hostname.toLowerCase();
    const refHostWithPort = parsed.host.toLowerCase();
    const current = String(host || "").trim().toLowerCase();
    const currentHostname = current.replace(/:\d+$/, "");
    if (
      current &&
      (refHostWithPort === current ||
        (currentHostname && refHost === currentHostname))
    )
      return "direct";
    return refHost.slice(0, 120) || "direct";
  } catch {
    return "direct";
  }
}

export function parseUserAgent(ua = "") {
  const s = String(ua || "");
  const device = /ipad|tablet|playbook|silk/i.test(s)
    ? "tablet"
    : /mobile|iphone|ipod|android.*mobile|windows phone/i.test(s)
      ? "mobile"
      : "desktop";
  const browser = /MicroMessenger/i.test(s)
    ? "WeChat"
    : /Edg\//i.test(s)
      ? "Edge"
      : /Firefox\//i.test(s)
        ? "Firefox"
        : /Chrome\/|CriOS\//i.test(s)
          ? "Chrome"
          : /Safari\//i.test(s)
            ? "Safari"
            : "其他";
  const os = /iPhone|iPad|iPod/i.test(s)
    ? "iOS"
    : /Android/i.test(s)
      ? "Android"
      : /Mac OS X|Macintosh/i.test(s)
        ? "macOS"
        : /Windows/i.test(s)
          ? "Windows"
          : /Linux/i.test(s)
            ? "Linux"
            : "其他";
  return { device, browser, os };
}

export function extractEntryIdFromPath(pathname = "") {
  const match = /^\/(?:research|insights|news)\/([^/]+)$/.exec(
    String(pathname || ""),
  );
  if (!match) return "";
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return "";
  }
}

export function computeEntryBaseOffset(entryId, displayBase) {
  const entryBase = Number(displayBase?.entryBase) || 0;
  if (!entryId || entryBase <= 0) return 0;
  const seed = String(displayBase?.seed || DEFAULT_DISPLAY_BASE.seed);
  const hashInt = createHash("sha256")
    .update(`${seed}|${entryId}`)
    .digest()
    .readUInt32BE(0);
  const spread = Math.round(entryBase * 0.3);
  return Math.max(0, entryBase - spread + (hashInt % (spread * 2 + 1)));
}

function emptyState() {
  return {
    version: 1,
    salt: randomBytes(16).toString("hex"),
    displayBase: { ...DEFAULT_DISPLAY_BASE },
    totals: { views: 0, entryViews: 0, downloads: 0 },
    entries: {},
    pages: {},
    referrers: {},
    devices: {},
    browsers: {},
    os: {},
    daily: {},
  };
}

function normalizeDisplayBase(raw) {
  const rawSite = raw?.siteBase;
  const rawEntry = raw?.entryBase;
  const siteBase =
    typeof rawSite === "number" &&
    Number.isInteger(rawSite) &&
    rawSite >= 0 &&
    rawSite <= MAX_SITE_BASE
      ? rawSite
      : DEFAULT_DISPLAY_BASE.siteBase;
  const entryBase =
    typeof rawEntry === "number" &&
    Number.isInteger(rawEntry) &&
    rawEntry >= 0 &&
    rawEntry <= MAX_ENTRY_BASE
      ? rawEntry
      : DEFAULT_DISPLAY_BASE.entryBase;
  const seed =
    typeof raw?.seed === "string" && raw.seed.trim().length >= 4
      ? raw.seed.trim().slice(0, 64)
      : DEFAULT_DISPLAY_BASE.seed;
  return { siteBase, entryBase, seed };
}

function normalizeState(raw) {
  const base = emptyState();
  if (!raw || typeof raw !== "object") return base;
  return {
    version: 1,
    salt:
      typeof raw.salt === "string" && raw.salt.length >= 16
        ? raw.salt
        : base.salt,
    displayBase: normalizeDisplayBase(raw.displayBase),
    totals: {
      views: Number(raw.totals?.views) || 0,
      entryViews: Number(raw.totals?.entryViews) || 0,
      downloads: Number(raw.totals?.downloads) || 0,
    },
    entries:
      raw.entries && typeof raw.entries === "object" ? { ...raw.entries } : {},
    pages: raw.pages && typeof raw.pages === "object" ? { ...raw.pages } : {},
    referrers:
      raw.referrers && typeof raw.referrers === "object"
        ? { ...raw.referrers }
        : {},
    devices:
      raw.devices && typeof raw.devices === "object" ? { ...raw.devices } : {},
    browsers:
      raw.browsers && typeof raw.browsers === "object"
        ? { ...raw.browsers }
        : {},
    os: raw.os && typeof raw.os === "object" ? { ...raw.os } : {},
    daily: raw.daily && typeof raw.daily === "object" ? { ...raw.daily } : {},
  };
}

function normalizePath(rawPath) {
  if (typeof rawPath !== "string") return "";
  const clean = rawPath.split(/[?#]/, 1)[0].trim();
  if (!clean.startsWith("/") || clean.length > 200) return "";
  if (clean.length > 1 && clean.endsWith("/")) return clean.replace(/\/+$/, "");
  return clean;
}

function incrementCounter(map, key, maxKeys = Infinity) {
  if (!key) return;
  if (Object.prototype.hasOwnProperty.call(map, key)) {
    map[key] = (Number(map[key]) || 0) + 1;
    return;
  }
  if (Object.keys(map).length >= maxKeys) return;
  map[key] = 1;
}

function sortCounts(map, limit = Infinity, keyName = "name") {
  return Object.entries(map || {})
    .map(([k, v]) => ({ [keyName]: k, views: Number(v) || 0 }))
    .sort((a, b) => b.views - a.views || a[keyName].localeCompare(b[keyName]))
    .slice(0, limit);
}

function pruneDaily(daily, now) {
  const keys = Object.keys(daily).sort();
  if (keys.length > MAX_DAILY_DAYS) {
    for (const oldKey of keys.slice(0, keys.length - MAX_DAILY_DAYS))
      delete daily[oldKey];
  }
  const cutoff = shanghaiDate(
    new Date(now.getTime() - VISITOR_RETENTION_DAYS * DAY_MS),
  );
  for (const [day, record] of Object.entries(daily)) {
    if (day < cutoff && Array.isArray(record.visitors)) {
      record.uniqueVisitors = record.visitors.length;
      delete record.visitors;
    }
  }
}

export function createAnalytics({ dataDir, readData, dedupWindowMs = 5000 }) {
  const filePath = path.join(dataDir, "analytics.json");
  let state = emptyState();
  let queue = Promise.resolve();
  const dedup = new Map();

  function sweepDedup(nowMs) {
    for (const [key, expiresAt] of dedup) {
      if (expiresAt <= nowMs) dedup.delete(key);
    }
    if (dedup.size > MAX_DEDUP_KEYS) {
      const overflow = dedup.size - MAX_DEDUP_KEYS;
      let i = 0;
      for (const key of dedup.keys()) {
        dedup.delete(key);
        if (++i >= overflow) break;
      }
    }
  }

  function visitorHash(day, ip, userAgent) {
    return createHmac("sha256", state.salt)
      .update(`${day}|${ip || ""}|${userAgent || ""}`)
      .digest("hex")
      .slice(0, 16);
  }

  function ensureEntry(id) {
    if (!state.entries[id])
      state.entries[id] = { views: 0, downloads: 0, lastViewedAt: "" };
    return state.entries[id];
  }

  function ensureDay(day) {
    if (!state.daily[day])
      state.daily[day] = {
        views: 0,
        entryViews: 0,
        downloads: 0,
        visitors: [],
      };
    return state.daily[day];
  }

  function addVisitor(dayRecord, hash) {
    if (!Array.isArray(dayRecord.visitors)) return;
    if (
      dayRecord.visitors.length < MAX_VISITORS_PER_DAY &&
      !dayRecord.visitors.includes(hash)
    )
      dayRecord.visitors.push(hash);
  }

  function enqueue(fn) {
    const work = queue.then(fn);
    queue = work.catch(() => {});
    return work;
  }

  return {
    async init() {
      try {
        const raw = JSON.parse(await readFile(filePath, "utf8"));
        state = normalizeState(raw);
      } catch (err) {
        if (err.code !== "ENOENT") throw err;
        state = emptyState();
        await atomicWriteJson(filePath, state);
      }
    },

    async record({
      type,
      path: rawPath,
      entryId: rawEntryId,
      referrer = "",
      ip = "",
      userAgent = "",
      host = "",
      now = new Date(),
    } = {}) {
      if (!["pageview", "entry_click", "download"].includes(type))
        return { ok: true, counted: false };
      const cleanPath = normalizePath(rawPath);
      if (!cleanPath) return { ok: true, counted: false };
      if (/^\/(?:admin|api)(?:\/|$)/i.test(cleanPath))
        return { ok: true, counted: false };
      if (isBotUserAgent(userAgent)) return { ok: true, counted: false };

      let content;
      try {
        content = await readData("content.json");
      } catch {
        content = { entries: [] };
      }
      const candidateId =
        String(rawEntryId || "").trim() || extractEntryIdFromPath(cleanPath);
      const publishedEntry = candidateId
        ? (content.entries || []).find(
            (e) => e.id === candidateId && e.status !== "draft",
          )
        : null;

      if (type === "entry_click" && !publishedEntry)
        return { ok: true, counted: false };

      return enqueue(async () => {
        const nowDate = now instanceof Date ? now : new Date(now);
        const nowMs = nowDate.getTime();
        const day = shanghaiDate(nowDate);
        const hash = visitorHash(day, ip, userAgent);
        const dedupKey = `${hash}|${type}|${publishedEntry?.id || cleanPath}`;
        sweepDedup(nowMs);
        const existingExpiry = dedup.get(dedupKey);
        if (existingExpiry && existingExpiry > nowMs) {
          return {
            ok: true,
            counted: false,
            siteViews:
              state.displayBase.siteBase + (Number(state.totals.views) || 0),
            ...(publishedEntry
              ? {
                  entryId: publishedEntry.id,
                  views:
                    computeEntryBaseOffset(
                      publishedEntry.id,
                      state.displayBase,
                    ) + (Number(state.entries[publishedEntry.id]?.views) || 0),
                }
              : {}),
          };
        }
        dedup.set(dedupKey, nowMs + dedupWindowMs);

        const dayRecord = ensureDay(day);
        addVisitor(dayRecord, hash);
        const ref = parseReferrer(referrer, host);
        const ua = parseUserAgent(userAgent);

        if (type === "pageview") {
          state.totals.views += 1;
          dayRecord.views += 1;
          incrementCounter(state.pages, cleanPath, MAX_PAGES);
          incrementCounter(state.referrers, ref, MAX_REFERRERS);
          incrementCounter(state.devices, ua.device);
          incrementCounter(state.browsers, ua.browser);
          incrementCounter(state.os, ua.os);
          if (publishedEntry) {
            state.totals.entryViews += 1;
            dayRecord.entryViews += 1;
            const entry = ensureEntry(publishedEntry.id);
            entry.views += 1;
            entry.lastViewedAt = nowDate.toISOString();
          }
        } else if (type === "entry_click") {
          state.totals.views += 1;
          dayRecord.views += 1;
          state.totals.entryViews += 1;
          dayRecord.entryViews += 1;
          incrementCounter(state.referrers, ref, MAX_REFERRERS);
          incrementCounter(state.devices, ua.device);
          incrementCounter(state.browsers, ua.browser);
          incrementCounter(state.os, ua.os);
          const entry = ensureEntry(publishedEntry.id);
          entry.views += 1;
          entry.lastViewedAt = nowDate.toISOString();
        } else if (type === "download") {
          state.totals.downloads += 1;
          dayRecord.downloads += 1;
          if (publishedEntry) {
            const entry = ensureEntry(publishedEntry.id);
            entry.downloads += 1;
          }
        }

        pruneDaily(state.daily, nowDate);
        await atomicWriteJson(filePath, state);

        return {
          ok: true,
          counted: true,
          siteViews:
            state.displayBase.siteBase + (Number(state.totals.views) || 0),
          ...(publishedEntry
            ? {
                entryId: publishedEntry.id,
                views:
                  computeEntryBaseOffset(publishedEntry.id, state.displayBase) +
                  (Number(state.entries[publishedEntry.id]?.views) || 0),
              }
            : {}),
        };
      });
    },

    publicSiteViews() {
      return state.displayBase.siteBase + (Number(state.totals.views) || 0);
    },

    publicEntryView(entryId) {
      return (
        computeEntryBaseOffset(entryId, state.displayBase) +
        (Number(state.entries[entryId]?.views) || 0)
      );
    },

    publicEntryViews() {
      const counts = {};
      for (const [id, info] of Object.entries(state.entries)) {
        counts[id] = Number(info?.views) || 0;
      }
      return counts;
    },

    async updateDisplayBase({ siteBase, entryBase, reseed = false } = {}) {
      const sBase = Number(siteBase);
      const eBase = Number(entryBase);
      if (
        !Number.isInteger(sBase) ||
        sBase < 0 ||
        sBase > MAX_SITE_BASE ||
        !Number.isInteger(eBase) ||
        eBase < 0 ||
        eBase > MAX_ENTRY_BASE
      ) {
        throw Object.assign(
          new Error(
            `基数须为合法整数：首页 0–${MAX_SITE_BASE}，文章 0–${MAX_ENTRY_BASE}。`,
          ),
          { status: 400 },
        );
      }
      return enqueue(async () => {
        state.displayBase = {
          siteBase: sBase,
          entryBase: eBase,
          seed: reseed
            ? randomBytes(6).toString("hex")
            : state.displayBase.seed,
        };
        await atomicWriteJson(filePath, state);
        return {
          siteBase: state.displayBase.siteBase,
          entryBase: state.displayBase.entryBase,
        };
      });
    },

    summary(content, now = new Date()) {
      const nowDate = now instanceof Date ? now : new Date(now);
      const today = shanghaiDate(nowDate);
      const daily = [];
      let last7DaysViews = 0;
      let last30DaysViews = 0;
      const visitors7 = new Set();
      const visitors30 = new Set();
      let extraVisitors7 = 0;
      let extraVisitors30 = 0;

      for (let offset = 29; offset >= 0; offset--) {
        const dayKey = shanghaiDate(new Date(nowDate.getTime() - offset * DAY_MS));
        const record = state.daily[dayKey];
        const views = Number(record?.views) || 0;
        const entryViews = Number(record?.entryViews) || 0;
        const downloads = Number(record?.downloads) || 0;
        const visitorsList = Array.isArray(record?.visitors)
          ? record.visitors
          : null;
        const visitors = visitorsList
          ? visitorsList.length
          : Number(record?.uniqueVisitors) || 0;
        daily.push({ date: dayKey, views, visitors, entryViews, downloads });
        last30DaysViews += views;
        if (visitorsList) visitorsList.forEach((h) => visitors30.add(h));
        else extraVisitors30 += visitors;
        if (offset < 7) {
          last7DaysViews += views;
          if (visitorsList) visitorsList.forEach((h) => visitors7.add(h));
          else extraVisitors7 += visitors;
        }
      }

      const todayRecord = state.daily[today];
      const todayViews = Number(todayRecord?.views) || 0;
      const todayVisitors = Array.isArray(todayRecord?.visitors)
        ? todayRecord.visitors.length
        : Number(todayRecord?.uniqueVisitors) || 0;

      const byId = new Map();
      for (const entry of content?.entries || []) {
        const stats = state.entries[entry.id];
        const realViews = Number(stats?.views) || 0;
        byId.set(entry.id, {
          id: entry.id,
          title: entry.title || entry.id,
          kind: entry.kind || "",
          status: entry.status || "published",
          views: realViews,
          displayViews:
            computeEntryBaseOffset(entry.id, state.displayBase) + realViews,
          downloads: Number(stats?.downloads) || 0,
          lastViewedAt: stats?.lastViewedAt || "",
        });
      }
      for (const [id, stats] of Object.entries(state.entries)) {
        if (!byId.has(id)) {
          const realViews = Number(stats?.views) || 0;
          byId.set(id, {
            id,
            title: id,
            kind: "",
            status: "removed",
            views: realViews,
            displayViews:
              computeEntryBaseOffset(id, state.displayBase) + realViews,
            downloads: Number(stats?.downloads) || 0,
            lastViewedAt: stats?.lastViewedAt || "",
          });
        }
      }
      const topEntries = [...byId.values()].sort(
        (a, b) =>
          b.views - a.views ||
          b.downloads - a.downloads ||
          a.title.localeCompare(b.title),
      );

      return {
        totals: {
          views: Number(state.totals.views) || 0,
          todayViews,
          todayVisitors,
          last7DaysViews,
          last7DaysVisitors: visitors7.size + extraVisitors7,
          last30DaysViews,
          last30DaysVisitors: visitors30.size + extraVisitors30,
          entryViews: Number(state.totals.entryViews) || 0,
          downloads: Number(state.totals.downloads) || 0,
        },
        displayBase: {
          siteBase: state.displayBase.siteBase,
          entryBase: state.displayBase.entryBase,
        },
        publicSiteViews:
          state.displayBase.siteBase + (Number(state.totals.views) || 0),
        daily,
        topEntries,
        topPages: sortCounts(state.pages, 20, "path"),
        referrers: sortCounts(state.referrers, 15, "source"),
        devices: sortCounts(state.devices),
        browsers: sortCounts(state.browsers),
        os: sortCounts(state.os),
        generatedAt: nowDate.toISOString(),
      };
    },
  };
}
