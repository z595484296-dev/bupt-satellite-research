export const LANG_STORAGE_KEY = "satnet_lang";

export function getInitialLang() {
  if (typeof window === "undefined") return "zh";
  try {
    const param = new URLSearchParams(window.location.search).get("lang");
    if (param === "en" || param === "zh") return param;
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === "en" || saved === "zh") return saved;
  } catch {
    // ignore storage errors
  }
  return "zh";
}

export function applyDocumentLang(lang) {
  if (typeof document === "undefined") return;
  document.documentElement.lang = lang === "en" ? "en" : "zh-CN";
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // ignore storage errors
  }
}

export const EN_SETTINGS = {
  name: "Satellite Internet Research Center",
  affiliation: "School of Economics and Management, BUPT",
  heroTitle: "Satellite Internet Connecting Value",
  heroSubtitle:
    "Focusing on commercialization pathways, operator strategies, and industrial ecosystems",
  aboutTitle: "Connecting Technological Innovation\nwith Commercial Practice",
  aboutIntro:
    "Founded in December 2024 and hosted by the School of Economics and Management at Beijing University of Posts and Telecommunications (BUPT), the Center focuses on the commercialization and industrial ecosystem of satellite internet.",
  aboutBody:
    "Established in December 2024 with the strong support of the School of Economics and Management and approved by Beijing University of Posts and Telecommunications (BUPT), the Center builds on BUPT's strengths in information and communication engineering, cyberspace security, and industrial economics & management. By integrating research capabilities in satellite communications and space information across the university, we aim to advance the commercialization and ecosystem development of China's satellite internet industry.",
  footer: "Explore Without Boundaries, Connect the Future",
  directions: [
    {
      title: "Operator Strategy",
      description: "Strategic choices and development pathways",
    },
    {
      title: "Business Models & Platform Ecosystems",
      description: "Value creation and coordination mechanisms",
    },
    {
      title: "Industrial Policy",
      description: "Development environment and institutional frameworks",
    },
    {
      title: "Applications & Industry Cases",
      description: "Scenario exploration and empirical research",
    },
  ],
};

export const EN_PARTNERS = {
  中国卫通: {
    name: "China Satcom",
    role: "Satellite communications operations & space-ground integrated networks",
  },
  中信卫星: {
    name: "CITIC Satcom",
    role: "AsiaSat satellite resources & integrated communication services",
  },
  C114通信网: {
    name: "C114 Communication Network",
    role: "Authoritative telecom media & strategic salon partner",
  },
  微纳星空: {
    name: "MinoSpace",
    role: "Commercial satellite manufacturing & payload applications",
  },
  你好太空: {
    name: "Hello Space",
    role: "Commercial space think tank & Future Space Conference partner",
    note: "WeChat: 你好太空",
  },
  中国电信: {
    name: "China Telecom",
    role: "Integrated intelligent info services & Tiantong satellite communications",
  },
  中国移动: {
    name: "China Mobile",
    role: "Telecom network operations & space-ground integration",
  },
  中国联通: {
    name: "China Unicom",
    role: "Computing-network integration & space-air-ground communications",
  },
  中国广电: {
    name: "China Broadnet",
    role: "National 5G broadcasting network & converged media communications",
  },
  长光卫星: {
    name: "Chang Guang Satellite",
    role: "Commercial remote sensing constellations & data applications",
  },
  中科国信: {
    name: "CNTEC",
    role: "Satellite communication terminals & avionics technology",
  },
  蓝凌星通: {
    name: "BlueLink Satcom",
    role: "Ultra-low-power Bluetooth direct-to-satellite IoT",
  },
  北京邮电大学经济管理学院: {
    name: "School of Economics and Management, BUPT",
    role: "Host institution of the Research Center",
  },
  中国星网: {
    name: "China SatNet",
    role: "State-owned enterprise for national satellite internet design & operations",
    note: "No Public Website",
  },
  银河航天: {
    name: "GalaxySpace",
    role: "LEO broadband communication satellite R&D & mass manufacturing",
  },
  航天驭星: {
    name: "Emposat",
    role: "Commercial satellite TT&C and on-orbit operations",
  },
  程星通信: {
    name: "Starway Comm",
    role: "Full-link RF solutions for LEO constellations",
  },
  创智联恒: {
    name: "Inno-Gence",
    role: "5G/NTN wireless communications & satellite terminal systems",
  },
  中雷电科: {
    name: "Zhonglei Electric",
    role: "Microwave & millimeter-wave phased array chips and systems",
    note: "No Public Website",
  },
  睿创微纳: {
    name: "Raytron",
    role: "Micro-nano chips & spaceborne sensing and communications",
  },
  当虹科技: {
    name: "ArcVideo",
    role: "Intelligent video compression & transmission over satellite networks",
  },
  北科院战略所: {
    name: "BJAST Strategy Institute",
    role: "Institute of Innovation & Development Strategy, BJAST",
  },
  "《通信产业报》全媒体": {
    name: "Communications Weekly",
    role: "Authoritative ICT industry media under MIIT",
  },
  盛邦安全: {
    name: "Webray Security",
    role: "Satellite internet security & cyberspace mapping",
  },
  万物星联: {
    name: "VANSAT",
    role: "3GPP NTN space-ground integrated satellite IoT network",
  },
};

export function localizeSettings(s, lang) {
  if (lang !== "en" || !s) return s;
  return {
    ...s,
    name: EN_SETTINGS.name,
    affiliation: EN_SETTINGS.affiliation,
    heroTitle: EN_SETTINGS.heroTitle,
    heroSubtitle: EN_SETTINGS.heroSubtitle,
    aboutTitle: EN_SETTINGS.aboutTitle,
    aboutIntro: EN_SETTINGS.aboutIntro,
    aboutBody: EN_SETTINGS.aboutBody,
    footer: EN_SETTINGS.footer,
    directions: EN_SETTINGS.directions,
  };
}

export function localizePartners(partners, lang) {
  if (lang !== "en") return partners;
  return partners.map((p) => {
    const en = EN_PARTNERS[p.name];
    return en ? { ...p, ...en } : p;
  });
}

export function localizeEntry(entry, enMap, lang) {
  if (lang !== "en" || !entry || !enMap) return entry;
  const en = enMap[entry.id];
  if (!en) return entry;
  return {
    ...entry,
    title: en.title || entry.title,
    subtitle: en.subtitle || entry.subtitle,
    summary: en.summary || entry.summary,
    category: en.category || entry.category,
    format: en.format || entry.format,
    author: en.author || entry.author,
    body: en.body || entry.body,
  };
}

export const EN_NAV = {
  "/": "Home",
  "/about": "About",
  "/research": "Research",
  "/insights": "Insights",
  "/news": "News",
  "/ecosystem": "Ecosystem",
  "/contact": "Contact",
};
