import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ECOSYSTEM_ROLES,
  buildOrgCatalog,
  normalizeEcosystemTab,
  filterEcosystemUpdates,
} from "../src/ecosystem-data.js";

test("buildOrgCatalog covers all 24 outer organizations plus host institution", () => {
  const zh = buildOrgCatalog("zh");
  const en = buildOrgCatalog("en");
  assert.equal(zh.items.length, 24);
  assert.equal(en.items.length, 24);
  assert.ok(zh.host && zh.host.rawName === "北京邮电大学经济管理学院");
  assert.equal(ECOSYSTEM_ROLES.length, 4);
  for (const item of en.items) {
    assert.ok(item.name && item.roleLabel);
  }
});

test("normalizeEcosystemTab handles #updates, #network alias, #recruit, and disabled #community", () => {
  assert.equal(normalizeEcosystemTab(""), "updates");
  assert.equal(normalizeEcosystemTab("#network"), "updates");
  assert.equal(normalizeEcosystemTab("#updates"), "updates");
  assert.equal(normalizeEcosystemTab("#recruit"), "recruit");
  assert.equal(normalizeEcosystemTab("#community"), "updates");
  assert.equal(normalizeEcosystemTab("#unknown"), "updates");
});

test("filterEcosystemUpdates respects explicit relatedOrgs, cooperationTypes, and query", () => {
  const catalog = buildOrgCatalog("zh").items;
  const entries = [
    {
      id: "n1",
      kind: "news",
      category: "战略沙龙",
      date: "2026-11-21",
      title: "卫星数据应用与安全战略沙龙",
      relatedOrgs: ["微纳星空", "盛邦安全"],
    },
    {
      id: "n2",
      kind: "news",
      category: "实地调研",
      date: "2026-10-29",
      title: "赴微纳星空调研",
    },
    {
      id: "i1",
      kind: "insight",
      category: "新闻时评",
      date: "2026-12-01",
      title: "不应出现的观点文章",
    },
  ];
  assert.deepEqual(
    filterEcosystemUpdates(entries, {}, catalog).map((e) => e.id),
    ["n1", "n2"],
  );
  assert.deepEqual(
    filterEcosystemUpdates(entries, { orgId: "微纳星空" }, catalog).map((e) => e.id),
    ["n1"],
  );
  assert.deepEqual(
    filterEcosystemUpdates(entries, { type: "实地调研" }, catalog).map((e) => e.id),
    ["n2"],
  );
  assert.deepEqual(
    filterEcosystemUpdates(entries, { query: "盛邦安全" }, catalog).map((e) => e.id),
    ["n1"],
  );
});
