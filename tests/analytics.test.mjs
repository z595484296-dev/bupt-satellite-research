import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  shanghaiDate,
  isBotUserAgent,
  parseReferrer,
  parseUserAgent,
  extractEntryIdFromPath,
  createAnalytics,
} from "../server/analytics.mjs";

test("analytics helpers parse UA, referrer, bots, dates, and entry IDs", () => {
  assert.equal(shanghaiDate(new Date("2026-12-23T17:00:00Z")), "2026-12-24");

  assert.equal(isBotUserAgent("Googlebot/2.1"), true);
  assert.equal(isBotUserAgent("curl/8.4.0"), true);
  assert.equal(isBotUserAgent("Mozilla/5.0 Chrome/120.0"), false);

  assert.equal(parseReferrer("", "www.satnetresearch.cn"), "direct");
  assert.equal(
    parseReferrer("https://www.satnetresearch.cn/research", "www.satnetresearch.cn"),
    "direct",
  );
  assert.equal(
    parseReferrer("http://127.0.0.1:4174/research", "127.0.0.1:4174"),
    "direct",
  );
  assert.equal(
    parseReferrer("https://mp.weixin.qq.com/s/abc", "www.satnetresearch.cn"),
    "mp.weixin.qq.com",
  );
  assert.equal(parseReferrer("javascript:alert(1)", "www.satnetresearch.cn"), "direct");

  assert.deepEqual(
    parseUserAgent(
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 MicroMessenger/8.0.42",
    ),
    { device: "mobile", browser: "WeChat", os: "iOS" },
  );
  assert.deepEqual(
    parseUserAgent(
      "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Safari/604.1",
    ),
    { device: "tablet", browser: "Safari", os: "iOS" },
  );
  assert.deepEqual(
    parseUserAgent(
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0",
    ),
    { device: "desktop", browser: "Edge", os: "macOS" },
  );

  assert.equal(extractEntryIdFromPath("/research/demo-1"), "demo-1");
  assert.equal(extractEntryIdFromPath("/insights/my%20post"), "my post");
  assert.equal(extractEntryIdFromPath("/news/2026-launch"), "2026-launch");
  assert.equal(extractEntryIdFromPath("/research"), "");
  assert.equal(extractEntryIdFromPath("/admin/login"), "");
});

test("createAnalytics records views, dedups, filters bots/drafts, persists privately, and summarizes cleanly", async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), "satellite-analytics-"));
  t.after(() => rm(dir, { recursive: true, force: true }));

  const content = {
    entries: [
      { id: "r1", kind: "research", status: "published", title: "研究一" },
      { id: "i1", kind: "insight", status: "published", title: "观点一" },
      { id: "draft1", kind: "research", status: "draft", title: "草稿一" },
    ],
  };
  const readData = async () => content;
  const now = new Date("2026-12-23T08:00:00Z");

  const analytics = createAnalytics({
    dataDir: dir,
    readData,
    dedupWindowMs: 5000,
  });
  await analytics.init();

  // Bot and admin paths ignored
  assert.equal(
    (
      await analytics.record({
        type: "pageview",
        path: "/research/r1",
        userAgent: "Googlebot/2.1",
        ip: "203.0.113.10",
        now,
      })
    ).counted,
    false,
  );
  assert.equal(
    (
      await analytics.record({
        type: "pageview",
        path: "/admin",
        userAgent: "Mozilla/5.0 Chrome/126.0",
        ip: "203.0.113.10",
        now,
      })
    ).counted,
    false,
  );

  // Pageview on published entry increments PV, UV, and entry views
  const first = await analytics.record({
    type: "pageview",
    path: "/research/r1",
    referrer: "https://mp.weixin.qq.com/s/test",
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) MicroMessenger/8.0 Mobile/15E148",
    ip: "203.0.113.10",
    host: "www.satnetresearch.cn",
    now,
  });
  assert.deepEqual(first, {
    ok: true,
    counted: true,
    siteViews: 1,
    entryId: "r1",
    views: 1,
  });

  // Duplicate within dedup window is ignored
  const dup = await analytics.record({
    type: "pageview",
    path: "/research/r1",
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) MicroMessenger/8.0 Mobile/15E148",
    ip: "203.0.113.10",
    host: "www.satnetresearch.cn",
    now: new Date(now.getTime() + 1000),
  });
  assert.deepEqual(dup, {
    ok: true,
    counted: false,
    siteViews: 1,
    entryId: "r1",
    views: 1,
  });

  // Second visitor counts UV + entry view
  const second = await analytics.record({
    type: "pageview",
    path: "/research/r1",
    userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/126.0 Safari/537.36",
    ip: "198.51.100.22",
    host: "www.satnetresearch.cn",
    now: new Date(now.getTime() + 2000),
  });
  assert.equal(second.views, 2);

  // External entry click for published insight
  const click = await analytics.record({
    type: "entry_click",
    path: "/insights/i1",
    entryId: "i1",
    userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/126.0 Safari/537.36",
    ip: "198.51.100.22",
    host: "www.satnetresearch.cn",
    now: new Date(now.getTime() + 3000),
  });
  assert.deepEqual(click, {
    ok: true,
    counted: true,
    siteViews: 3,
    entryId: "i1",
    views: 1,
  });

  // Draft / unknown entry_click rejected
  assert.equal(
    (
      await analytics.record({
        type: "entry_click",
        path: "/research/draft1",
        entryId: "draft1",
        userAgent: "Mozilla/5.0 Chrome/126.0",
        ip: "198.51.100.22",
        now: new Date(now.getTime() + 4000),
      })
    ).counted,
    false,
  );

  // Download increments downloads without incrementing views
  assert.equal(
    (
      await analytics.record({
        type: "download",
        path: "/research/r1",
        entryId: "r1",
        userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/126.0 Safari/537.36",
        ip: "198.51.100.22",
        now: new Date(now.getTime() + 4000),
      })
    ).counted,
    true,
  );

  // Raw IP must never be written to disk
  const rawJson = await readFile(path.join(dir, "analytics.json"), "utf8");
  assert.ok(!rawJson.includes("203.0.113.10"));
  assert.ok(!rawJson.includes("198.51.100.22"));

  // Reload from disk preserves counts
  const reloaded = createAnalytics({ dataDir: dir, readData });
  await reloaded.init();
  assert.equal(reloaded.publicSiteViews(), 3);
  assert.deepEqual(reloaded.publicEntryViews(), { r1: 2, i1: 1 });

  const summary = reloaded.summary(content, now);
  const summaryText = JSON.stringify(summary);
  assert.ok(!summaryText.includes("salt"));
  assert.ok(!summaryText.includes("203.0.113.10"));
  assert.equal(summary.totals.views, 3);
  assert.equal(summary.totals.todayViews, 3);
  assert.equal(summary.totals.todayVisitors, 2);
  assert.equal(summary.totals.entryViews, 3);
  assert.equal(summary.totals.downloads, 1);
  assert.equal(summary.daily.length, 30);
  assert.equal(summary.topEntries[0].id, "r1");
  assert.equal(summary.topEntries[0].views, 2);
  assert.equal(summary.topEntries[0].downloads, 1);
  assert.equal(summary.referrers[0].source, "direct");
  assert.ok(summary.referrers.some((r) => r.source === "mp.weixin.qq.com"));
});
