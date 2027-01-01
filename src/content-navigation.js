export const entryPath = (entry) =>
  `/${entry.kind === "insight" ? "insights" : entry.kind}/${entry.id}`;

function normalizedUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return "";
    // Query strings on share-home URLs do not turn them into article links.
    return url.origin + url.pathname.replace(/\/$/, "");
  } catch {
    return "";
  }
}

export function readingTarget(entry, spaceUrl = "") {
  if (
    entry.kind === "insight" &&
    !entry.body?.trim() &&
    !entry.attachments?.length
  ) {
    const source = normalizedUrl(entry.sourceUrl);
    if (source) {
      const isSpace = source === normalizedUrl(spaceUrl);
      return {
        href: entry.sourceUrl,
        external: true,
        label: isSpace ? "前往公开空间" : "阅读原文",
        isSpace,
      };
    }
    if (entry.attachment) {
      return { href: entry.attachment, external: true, label: "阅读 PDF" };
    }
  }
  return {
    href: entryPath(entry),
    external: false,
    label: entry.kind === "research" ? "查看研究介绍" : "阅读全文",
  };
}

const directionAliases = {
  运营商战略: ["运营商", "运营战略"],
  商业模式与平台生态: ["商业模式", "平台生态", "商业化"],
  产业政策: ["产业政策", "政策分析", "政策研究"],
  应用与产业案例: ["应用", "产业案例", "案例研究"],
};
function researchOrder(a, b) {
  return a.kind === "research" && b.kind === "research"
    ? (b.sequence ?? -1) - (a.sequence ?? -1)
    : 0;
}

export function relatedEntries(direction, entries) {
  const terms =
    directionAliases[direction.title] ||
    direction.title.split(/[与和、及]/).filter((term) => term.length >= 2);
  return entries
    .filter(
      (entry) =>
        entry.kind !== "news" &&
        entry.status !== "draft" &&
        terms.some((term) =>
          [entry.title, entry.category, entry.subtitle, entry.summary]
            .join(" ")
            .includes(term),
        ),
    )
    .sort(
      (a, b) =>
        Number(b.kind === "research") - Number(a.kind === "research") ||
        researchOrder(a, b) ||
        Number(Boolean(b.featured)) - Number(Boolean(a.featured)) ||
        (b.date || "").localeCompare(a.date || ""),
    );
}

export const contactPath = (entry) =>
  `/contact?topic=${encodeURIComponent(entry.id)}`;
export const directionContactPath = (direction, origin = "home") =>
  `/contact?direction=${encodeURIComponent(direction.title)}${origin === "about" ? "&from=about" : ""}`;

export function contactContext(search, entries, directions) {
  const params = new URLSearchParams(search);
  const entry = entries.find(
    (item) => item.id === params.get("topic") && item.status !== "draft",
  );
  const direction = directions.find(
    (item) => item.title === params.get("direction"),
  );
  if (entry)
    return {
      title: entry.title,
      back: entryPath(entry),
      type: entry.kind === "insight" ? "学术研讨" : "联合研究",
    };
  if (direction)
    return {
      title: direction.title,
      back: `${params.get("from") === "about" ? "/about" : "/"}?direction=${encodeURIComponent(direction.title)}#${params.get("from") === "about" ? "about-research" : "research-directions"}`,
      type: "联合研究",
    };
  return null;
}

export function groupNews(entries) {
  const groups = new Map();
  const items = entries
    .filter((entry) => entry.kind === "news" && entry.status !== "draft")
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  for (const entry of items) {
    const year = /^\d{4}/.test(entry.date || "")
      ? entry.date.slice(0, 4)
      : "未注明日期";
    if (!groups.has(year)) groups.set(year, []);
    groups.get(year).push(entry);
  }
  return [...groups];
}

export function newestEntries(entries, kind) {
  return entries
    .filter((e) => e.kind === kind && e.status !== "draft")
    .sort(
      (a, b) =>
        researchOrder(a, b) ||
        (b.date || "").localeCompare(a.date || ""),
    );
}

export function stripHeadingPeriod(text = "") {
  return String(text || "").replace(/。+(?=\s*(?:\n|$))/g, "");
}

export function formatHeroTitle(text = "") {
  return stripHeadingPeriod(text)
    .replace(/[，,]\s*\n\s*|\s*\n\s*|[，,]\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function entryType(entry) {
  return entry.kind === "research"
    ? entry.format || entry.category || ""
    : entry.category || "";
}

export function entryYear(entry) {
  if (/^\d{4}/.test(entry.date || "")) return entry.date.slice(0, 4);
  const years = (entry.period || "").match(/\d{4}/g);
  return years ? years[years.length - 1] : "";
}

export function filterEntries(
  entries,
  { query = "", category = "", year = "" } = {},
) {
  const terms = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return entries.filter(
    (e) =>
      (!category || entryType(e) === category) &&
      (!year || entryYear(e) === year) &&
      terms.every((term) =>
        [
          e.title,
          e.subtitle,
          e.summary,
          e.category,
          e.format,
          e.period,
          e.author,
          e.channel,
          e.body,
        ]
          .join(" ")
          .toLocaleLowerCase()
          .includes(term),
      ),
  );
}

export function archiveReturnPath(search, kind) {
  const base = kind === "insight" ? "/insights" : `/${kind}`;
  const value = new URLSearchParams(search).get("return");
  if (!value) return base;
  try {
    const url = new URL(value, "https://archive.invalid");
    if (url.origin !== "https://archive.invalid" || url.pathname !== base)
      return base;
    const clean = new URLSearchParams();
    for (const key of ["q", "category", "year"])
      if (url.searchParams.get(key)) clean.set(key, url.searchParams.get(key));
    return base + (clean.size ? `?${clean}` : "");
  } catch {
    return base;
  }
}

export function imageCaption(alt = "") {
  const value = alt.trim();
  return !value ||
    /^(?:https?:\/\/|data:)/i.test(value) ||
    /\.(?:png|jpe?g|webp|gif|avif)(?:\?.*)?$/i.test(value) ||
    /^(?:image|图片|截图|未命名)(?:[\s_-]*\d+)?$/i.test(value)
    ? ""
    : value;
}

export const PARTNER_LINKS = [
  {
    name: "中国卫通",
    role: "卫星通信运营与天地一体网络",
    href: "http://www.chinasatcom.com/",
  },
  {
    name: "中信卫星",
    role: "亚洲系列卫星资源与综合通信服务",
    href: "https://www.citicsat.com/",
  },
  {
    name: "C114通信网",
    role: "通信行业权威媒体与战略沙龙伙伴",
    href: "https://www.c114.com.cn/",
  },
  {
    name: "微纳星空",
    role: "商业卫星整星制造与载荷应用",
    href: "https://www.minospace.cn/",
  },
  {
    name: "你好太空",
    role: "商业航天产业智库与未来太空大会伙伴",
    note: "微信公众号：你好太空",
  },
  {
    name: "中国电信",
    role: "综合智能信息服务与天通卫星通信",
    href: "https://www.chinatelecom.com.cn/",
  },
  {
    name: "中国移动",
    role: "信息通信网络运营与天地一体融合",
    href: "https://www.10086.cn/",
  },
  {
    name: "中国联通",
    role: "算网融合运营与空天地通信服务",
    href: "http://www.chinaunicom.com.cn/",
  },
  {
    name: "中国广电",
    role: "全国广电5G网络与融合媒体通信",
    href: "https://www.cbn.cn/",
  },
  {
    name: "长光卫星",
    role: "商业遥感卫星星座与数据应用",
    href: "https://www.jl1.cn/",
  },
  {
    name: "中科国信",
    role: "卫星通信终端与航空电子技术",
    href: "https://www.cntec.net.cn/",
  },
  {
    name: "蓝凌星通",
    role: "低功耗蓝牙直连卫星物联网",
    href: "https://www.bluelinksatcom.com/",
  },
  {
    name: "北京邮电大学经济管理学院",
    role: "研究中心依托建设单位",
    href: "https://sem.bupt.edu.cn/",
  },
  {
    name: "中国星网",
    role: "国家卫星互联网设计建设运营央企",
    note: "暂无公开官网",
  },
  {
    name: "银河航天",
    role: "低轨宽带通信卫星研发与批量制造",
    href: "https://www.yinhehangtian.cn/",
  },
  {
    name: "航天驭星",
    role: "商业卫星测运控与在轨运营服务",
    href: "https://www.emposat.com/",
  },
  {
    name: "程星通信",
    role: "低轨星座全链路射频解决方案",
    href: "https://www.starwaycomm.com/",
  },
  {
    name: "创智联恒",
    role: "5G/NTN无线通信与卫星终端系统",
    href: "https://www.inno-gence.com/",
  },
  {
    name: "中雷电科",
    role: "微波毫米波相控阵芯片与系统",
    note: "暂无公开官网",
  },
  {
    name: "睿创微纳",
    role: "微纳芯片与星载感知通信技术",
    href: "https://www.raytrontek.com/",
  },
  {
    name: "当虹科技",
    role: "卫星网络智能视频压缩与传输方案",
    href: "https://www.arcvideo.cn/",
  },
  {
    name: "北科院战略所",
    role: "北京市科学技术研究院创新发展战略研究所",
    href: "https://www.bjast.ac.cn/",
  },
  {
    name: "《通信产业报》全媒体",
    role: "工信部主管信息通信行业权威媒体",
    href: "https://www.ccidcom.com/",
  },
  {
    name: "盛邦安全",
    role: "卫星互联网安全与网络空间地图",
    href: "https://www.webray.com.cn/",
  },
  {
    name: "万物星联",
    role: "3GPP NTN天地融合卫星物联网络",
    href: "https://www.vansat.tech/",
  },
];
