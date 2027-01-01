import { PARTNER_LINKS } from "./content-navigation.js";
import { EN_PARTNERS } from "./i18n.js";

export const ECOSYSTEM_ROLES = [
  {
    id: "operator",
    label: "运营与基础设施",
    labelEn: "Operators & Infra",
    shortLabel: "运营与\n基础设施",
    orgNames: [
      "中国星网",
      "中国卫通",
      "中信卫星",
      "中国电信",
      "中国移动",
      "中国联通",
      "中国广电",
    ],
  },
  {
    id: "manufacturing",
    label: "卫星制造与载荷",
    labelEn: "Manufacturing & TT&C",
    shortLabel: "制造载荷\n与测运控",
    orgNames: [
      "微纳星空",
      "银河航天",
      "长光卫星",
      "航天驭星",
      "程星通信",
      "中雷电科",
      "睿创微纳",
    ],
  },
  {
    id: "application",
    label: "终端与行业应用",
    labelEn: "Terminals & Applications",
    shortLabel: "终端与\n行业应用",
    orgNames: [
      "中科国信",
      "蓝凌星通",
      "万物星联",
      "创智联恒",
      "盛邦安全",
      "当虹科技",
    ],
  },
  {
    id: "media_thinktank",
    label: "智库与行业媒体",
    labelEn: "Think Tanks & Media",
    shortLabel: "智库与\n行业媒体",
    orgNames: ["北科院战略所", "C114通信网", "《通信产业报》全媒体", "你好太空"],
  },
];

export const HOST_ORG_NAME = "北京邮电大学经济管理学院";

export const COOP_TYPES = [
  { id: "all", label: "全部", labelEn: "All" },
  { id: "战略沙龙", label: "战略沙龙", labelEn: "Strategic Salon" },
  { id: "实地调研", label: "实地调研", labelEn: "Field Visit" },
  { id: "联合研究", label: "联合研究", labelEn: "Joint Research" },
  { id: "行业会议", label: "行业会议", labelEn: "Conference" },
];

export const RECRUIT_AUDIENCES = [
  { id: "all", label: "全部", labelEn: "All" },
  { id: "student", label: "高校学生", labelEn: "Students" },
  { id: "enterprise", label: "企业机构", labelEn: "Enterprises" },
  { id: "research_team", label: "高校与科研团队", labelEn: "Research Teams" },
];

export function buildOrgCatalog(lang = "zh") {
  const byName = new Map(PARTNER_LINKS.map((p) => [p.name, p]));
  const items = [];
  for (const role of ECOSYSTEM_ROLES) {
    for (const orgName of role.orgNames) {
      const base = byName.get(orgName);
      if (!base) continue;
      const en = EN_PARTNERS[orgName];
      items.push({
        id: orgName,
        roleId: role.id,
        roleLabel: lang === "en" ? role.labelEn : role.label,
        name: lang === "en" && en?.name ? en.name : base.name,
        rawName: base.name,
        role: lang === "en" && en?.role ? en.role : base.role,
        href: base.href,
        note: lang === "en" && en?.note ? en.note : base.note,
      });
    }
  }
  const hostBase = byName.get(HOST_ORG_NAME);
  const hostEn = EN_PARTNERS[HOST_ORG_NAME];
  const host = hostBase
    ? {
        id: HOST_ORG_NAME,
        roleId: "host",
        roleLabel: lang === "en" ? "Host Institution" : "依托单位",
        name: lang === "en" && hostEn?.name ? hostEn.name : hostBase.name,
        rawName: hostBase.name,
        role: lang === "en" && hostEn?.role ? hostEn.role : hostBase.role,
        href: hostBase.href,
      }
    : null;
  return { items, host };
}

export const communityEnabled = false;

export function normalizeEcosystemTab(hash = "") {
  const clean = hash.replace(/^#/, "").trim();
  if (clean === "recruit") return "recruit";
  if (communityEnabled && clean === "community") return "community";
  return "updates";
}

export function entryCoopTypes(entry) {
  if (Array.isArray(entry?.cooperationTypes) && entry.cooperationTypes.length) {
    return entry.cooperationTypes;
  }
  if (entry?.category && COOP_TYPES.some((t) => t.id === entry.category)) {
    return [entry.category];
  }
  return [];
}

export function entryRelatedOrgs(entry) {
  return Array.isArray(entry?.relatedOrgs) ? entry.relatedOrgs : [];
}

export function filterEcosystemUpdates(
  entries,
  { roleId = "", orgId = "", type = "all", query = "" } = {},
  catalog = [],
) {
  const roleOrgs = roleId
    ? new Set(catalog.filter((o) => o.roleId === roleId).map((o) => o.rawName))
    : null;
  const term = query.trim().toLocaleLowerCase();
  return entries
    .filter((entry) => entry.kind === "news" || entry.kind === "research")
    .filter((entry) => {
      const types = entryCoopTypes(entry);
      const orgs = entryRelatedOrgs(entry);
      if (type && type !== "all" && !types.includes(type)) return false;
      if (orgId && !orgs.includes(orgId)) return false;
      if (roleOrgs && orgs.length > 0 && !orgs.some((o) => roleOrgs.has(o))) {
        return false;
      }
      if (term) {
        const hay = [
          entry.title,
          entry.summary,
          entry.category,
          entry.format,
          ...orgs,
        ]
          .filter(Boolean)
          .join(" ")
          .toLocaleLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    })
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
}
