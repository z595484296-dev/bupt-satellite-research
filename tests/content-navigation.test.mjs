import { test } from "node:test";
import assert from "node:assert/strict";
import { initialContent } from "../server/seed.mjs";
import {
  readingTarget,
  relatedEntries,
  contactPath,
  contactContext,
  groupNews,
  newestEntries,
  filterEntries,
  archiveReturnPath,
  directionContactPath,
  imageCaption,
  entryType,
  entryYear,
  stripHeadingPeriod,
  formatHeroTitle,
  PARTNER_LINKS,
} from "../src/content-navigation.js";

test("articles use their direct source, but uploaded text takes precedence", () => {
  const e = initialContent.entries.find(
    (item) => item.id === "spacex-commercialization",
  );
  const result = readingTarget(e, initialContent.settings.sourceUrl);
  assert.equal(result.external, true);
  assert.equal(result.isSpace, false);
  assert.match(result.href, /8f3f1d4a/);
  assert.equal(
    readingTarget({ ...e, body: "正文" }).href,
    "/insights/spacex-commercialization",
  );
  assert.equal(
    readingTarget(
      { ...e, sourceUrl: initialContent.settings.sourceUrl + "?embed=true" },
      initialContent.settings.sourceUrl,
    ).label,
    "前往公开空间",
  );
  assert.equal(
    readingTarget({ ...e, sourceUrl: "javascript:alert(1)" }).external,
    false,
  );
});

test("archive searching matches body and combined filters; chronology ignores import order", () => {
  const entries = [
    {
      id: "a",
      kind: "news",
      date: "2025-01-01",
      category: "访谈",
      body: "卫星通信 合作",
    },
    {
      id: "b",
      kind: "news",
      date: "2026-10-21",
      category: "访谈",
      body: "卫星通信 合作",
    },
    { id: "draft", kind: "news", status: "draft", date: "2027-01-01" },
  ];
  const sorted = newestEntries(entries, "news");
  assert.deepEqual(
    sorted.map((e) => e.id),
    ["b", "a"],
  );
  assert.deepEqual(
    filterEntries(sorted, {
      query: " 卫星 合作 ",
      category: "访谈",
      year: "2026",
    }).map((e) => e.id),
    ["b"],
  );
  assert.equal(entries[0].id, "a");
});

test("return links retain the selected scope without allowing external navigation", () => {
  assert.equal(
    archiveReturnPath(
      "?return=" + encodeURIComponent("/news?category=访谈&year=2026"),
      "news",
    ),
    "/news?category=%E8%AE%BF%E8%B0%88&year=2026",
  );
  assert.equal(
    archiveReturnPath("?return=https://external.example/news", "news"),
    "/news",
  );
  assert.equal(archiveReturnPath("?return=/admin", "news"), "/news");
  const direction = initialContent.settings.directions[2];
  const link = new URL(
    directionContactPath(direction, "about"),
    "https://example.org",
  );
  assert.equal(
    contactContext(link.search, [], [direction]).back,
    `/about?direction=${encodeURIComponent(direction.title)}#about-research`,
  );
  assert.equal(imageCaption("image.png"), "");
  assert.equal(imageCaption("与企业开展研究交流"), "与企业开展研究交流");
});
test("directions filter actual content, including newly published matching entries", () => {
  const { entries, settings } = initialContent;
  assert.equal(
    relatedEntries(settings.directions[2], entries)[0].id,
    "beijing-industry",
  );
  assert.ok(
    relatedEntries(settings.directions[2], entries).some(
      (e) => e.id === "satellite-resources",
    ),
  );
  assert.equal(
    relatedEntries(settings.directions[0], entries)[0].id,
    "operator-ai-strategy",
  );
  assert.equal(relatedEntries(settings.directions[3], entries).length, 0);
  const added = {
    id: "new-case",
    title: "航空应用案例",
    kind: "research",
    status: "published",
  };
  assert.equal(
    relatedEntries(settings.directions[3], [...entries, added])[0].id,
    "new-case",
  );
  assert.equal(
    relatedEntries(settings.directions[3], [
      ...entries,
      { ...added, status: "draft" },
    ]).length,
    0,
  );
});
test("cooperation context accepts published entries and configured directions only", () => {
  const { entries, settings } = initialContent;
  const entry = entries[0];
  const search = new URL(contactPath(entry), "https://example.org").search;
  assert.equal(
    contactContext(search, entries, settings.directions).title,
    entry.title,
  );
  assert.equal(
    contactContext(
      "?topic=missing&direction=arbitrary",
      entries,
      settings.directions,
    ),
    null,
  );
  assert.equal(
    contactContext(
      "?topic=satellite-business-model",
      [{ ...entry, status: "draft" }],
      [],
    ),
    null,
  );
  assert.equal(
    contactContext(
      "?direction=" + encodeURIComponent(settings.directions[3].title),
      entries,
      settings.directions,
    ).title,
    settings.directions[3].title,
  );
});
test("news archive groups recent years first without mutating CMS order", () => {
  const entries = [
    { id: "a", kind: "news", date: "2024-12" },
    { id: "b", kind: "news", date: "2026-01-04" },
    { id: "c", kind: "news", date: "" },
  ];
  assert.deepEqual(
    groupNews(entries).map(([year]) => year),
    ["2026", "2024", "未注明日期"],
  );
  assert.equal(entries[0].id, "a");
});

test("research uses descending numeric sequence, then date, missing numbers last", () => {
  const entries = [undefined, 9, 14, 14, 15].map((sequence, id) => ({
    kind: "research", sequence, id, date: ["2030", "2029", "2024", "2025", "2020"][id],
  }));
  assert.deepEqual(newestEntries(entries, "research").map(e => e.id), [4, 3, 2, 1, 0]);
});

test("research filter matches format/category fallback, date/period year, and metadata keywords", () => {
  const entries = [
    {
      id: "r1",
      kind: "research",
      format: "企业项目",
      category: "",
      title: "卫星互联网二代系统商业模式研究",
      author: "张斌、徐俊杰",
      date: "2025-12",
      period: "2024.9-2025.12",
    },
    {
      id: "r2",
      kind: "research",
      format: "获奖论文",
      category: "",
      title: "AOM最佳论文",
      author: "Bin Zhang",
      date: "",
      period: "2020",
    },
    {
      id: "r3",
      kind: "research",
      format: "",
      category: "产业政策",
      title: "政策研究专题",
      author: "中心团队",
      date: "",
      period: "2021.1-2023.6",
    },
  ];
  assert.equal(entryType(entries[0]), "企业项目");
  assert.equal(entryType(entries[2]), "产业政策");
  assert.equal(entryYear(entries[0]), "2025");
  assert.equal(entryYear(entries[1]), "2020");
  assert.equal(entryYear(entries[2]), "2023");
  assert.deepEqual(
    filterEntries(entries, { category: "企业项目" }).map((e) => e.id),
    ["r1"],
  );
  assert.deepEqual(
    filterEntries(entries, { category: "产业政策" }).map((e) => e.id),
    ["r3"],
  );
  assert.deepEqual(
    filterEntries(entries, { year: "2020" }).map((e) => e.id),
    ["r2"],
  );
  assert.deepEqual(
    filterEntries(entries, { year: "2023" }).map((e) => e.id),
    ["r3"],
  );
  assert.deepEqual(
    filterEntries(entries, { query: "获奖论文 2020" }).map((e) => e.id),
    ["r2"],
  );
  assert.deepEqual(
    filterEntries(entries, { query: "徐俊杰 企业项目" }).map((e) => e.id),
    ["r1"],
  );
  assert.equal(
    archiveReturnPath(
      "?return=" +
        encodeURIComponent("/research?q=卫星&category=企业项目&year=2025"),
      "research",
    ),
    "/research?q=%E5%8D%AB%E6%98%9F&category=%E4%BC%81%E4%B8%9A%E9%A1%B9%E7%9B%AE&year=2025",
  );
});

test("stripHeadingPeriod removes trailing periods per line without touching commas", () => {
  assert.equal(stripHeadingPeriod("理解产业。\n连接未来。"), "理解产业\n连接未来");
  assert.equal(
    stripHeadingPeriod("卫星互联网，\n从连接到价值。"),
    "卫星互联网，\n从连接到价值",
  );
  assert.equal(stripHeadingPeriod("从关键问题出发。"), "从关键问题出发");
  assert.equal(stripHeadingPeriod("没有句号"), "没有句号");
  assert.equal(stripHeadingPeriod(""), "");
  assert.equal(stripHeadingPeriod(undefined), "");
});

test("formatHeroTitle joins lines and replaces commas with single spaces", () => {
  assert.equal(
    formatHeroTitle("卫星互联网，\n从连接到价值。"),
    "卫星互联网 从连接到价值",
  );
  assert.equal(formatHeroTitle("理解产业\n连接未来"), "理解产业 连接未来");
  assert.equal(
    formatHeroTitle("卫星互联网，从连接到价值"),
    "卫星互联网 从连接到价值",
  );
  assert.equal(formatHeroTitle(""), "");
  assert.equal(formatHeroTitle(undefined), "");
});

test("PARTNER_LINKS includes requested partners and four telecom operators with valid unique URLs or notes", () => {
  const names = PARTNER_LINKS.map((item) => item.name);
  for (const required of [
    "中国卫通",
    "中信卫星",
    "C114通信网",
    "微纳星空",
    "你好太空",
    "中国电信",
    "中国移动",
    "中国联通",
    "中国广电",
    "中国星网",
    "银河航天",
    "航天驭星",
    "程星通信",
    "创智联恒",
    "中雷电科",
    "睿创微纳",
    "当虹科技",
    "北科院战略所",
    "《通信产业报》全媒体",
    "盛邦安全",
    "万物星联",
  ]) {
    assert.ok(names.includes(required), `missing partner: ${required}`);
  }
  const byName = Object.fromEntries(PARTNER_LINKS.map((item) => [item.name, item]));
  assert.equal(byName["中国电信"].href, "https://www.chinatelecom.com.cn/");
  assert.equal(byName["中国移动"].href, "https://www.10086.cn/");
  assert.equal(byName["中国联通"].href, "http://www.chinaunicom.com.cn/");
  assert.equal(byName["中国广电"].href, "https://www.cbn.cn/");
  assert.equal(byName["银河航天"].href, "https://www.yinhehangtian.cn/");
  assert.equal(byName["航天驭星"].href, "https://www.emposat.com/");
  assert.equal(byName["程星通信"].href, "https://www.starwaycomm.com/");
  assert.equal(byName["创智联恒"].href, "https://www.inno-gence.com/");
  assert.equal(byName["睿创微纳"].href, "https://www.raytrontek.com/");
  assert.equal(byName["当虹科技"].href, "https://www.arcvideo.cn/");
  assert.equal(byName["北科院战略所"].href, "https://www.bjast.ac.cn/");
  assert.equal(byName["《通信产业报》全媒体"].href, "https://www.ccidcom.com/");
  assert.equal(byName["盛邦安全"].href, "https://www.webray.com.cn/");
  assert.equal(byName["万物星联"].href, "https://www.vansat.tech/");
  assert.equal(byName["中国星网"].href, undefined);
  assert.ok(byName["中国星网"].note);
  assert.equal(byName["中雷电科"].href, undefined);
  assert.ok(byName["中雷电科"].note);
  const seenHrefs = new Set();
  for (const item of PARTNER_LINKS) {
    assert.ok(item.name && item.role, `incomplete partner: ${item.name}`);
    if (item.href) {
      const parsed = new URL(item.href);
      assert.ok(
        parsed.protocol === "http:" || parsed.protocol === "https:",
        `invalid protocol for ${item.name}: ${item.href}`,
      );
      assert.ok(
        !parsed.hostname.includes("hellospace.cn") &&
          !parsed.hostname.includes("hellospace.ist"),
        `unexpected domain for ${item.name}: ${item.href}`,
      );
      assert.ok(!seenHrefs.has(item.href), `duplicate href: ${item.href}`);
      seenHrefs.add(item.href);
    } else {
      assert.ok(
        typeof item.note === "string" && item.note.trim().length > 0,
        `missing note for linkless partner: ${item.name}`,
      );
    }
  }
});
