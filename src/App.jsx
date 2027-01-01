import { Body, Attachments } from "./ArticleBody.jsx";
import { SatelliteHero } from "./SatelliteHero.jsx";
export { Body } from "./ArticleBody.jsx";
import React, { useState, useEffect, useRef, useMemo, useContext, createContext, lazy, Suspense } from "react";
import {
  getInitialLang,
  applyDocumentLang,
  localizeSettings,
  localizePartners,
  localizeEntry,
  EN_NAV,
} from "./i18n.js";
import {
  entryPath,
  readingTarget,
  relatedEntries,
  contactPath,
  directionContactPath,
  contactContext,
  groupNews,
  newestEntries,
  filterEntries,
  archiveReturnPath,
  stripHeadingPeriod,
  formatHeroTitle,
  entryType,
  entryYear,
  PARTNER_LINKS,
} from "./content-navigation.js";
import {
  ArrowRight,
  ArrowLeft,
  List,
  X,
  MagnifyingGlass,
  Download,
  CheckCircle,
  ChartBar,
  Broadcast,
  ShieldCheck,
  Circle,
  ArrowUpRight,
  Eye,
  Globe,
} from "@phosphor-icons/react";
import {
  usePageMotion,
  useListMotion,
  useTabMotion,
  useReadingProgress,
  pop,
  nudge,
  settle,
  reduceMotion,
  useReducedMotion,
} from "./motion.js";
const Admin = lazy(() => import("./Admin.jsx"));
const Ecosystem = lazy(() => import("./Ecosystem.jsx"));
const hostedMirror = import.meta.env.VITE_SITES_MIRROR === "true";
export async function request(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers:
      options.body instanceof FormData
        ? {}
        : { "Content-Type": "application/json", ...options.headers },
  });
  const data = await res.json();
  if (!res.ok)
    throw Object.assign(new Error(data.error || "请求失败，请稍后重试。"), {
      status: res.status,
    });
  return data;
}
export function Link({ href, children, onClick, ...props }) {
  return (
    <a
      href={href}
      {...props}
      onClick={(e) => {
        onClick?.(e);
        if (
          e.defaultPrevented ||
          e.button !== 0 ||
          e.metaKey ||
          e.ctrlKey ||
          e.shiftKey ||
          props.target ||
          props.download
        )
          return;
        if (
          href.startsWith("/") &&
          !href.startsWith("/media/") &&
          !href.startsWith("/api/")
        ) {
          e.preventDefault();
          history.pushState({}, "", href);
          dispatchEvent(new PopStateEvent("popstate"));
        }
      }}
    >
      {children}
    </a>
  );
}
const LangContext = createContext({ lang: "zh", toggleLang: () => {} });
const nav = [
  ["/", "首页"],
  ["/about", "关于中心"],
  ["/research", "研究成果"],
  ["/insights", "观点洞察"],
  ["/news", "中心动态"],
  ["/ecosystem", "生态合作"],
  ["/contact", "合作交流"],
];
const headerNav = nav.slice(1).filter(([url]) => url !== "/contact");
const footerNav = nav.slice(1);
const href = entryPath;
const date = (d) => d?.replaceAll("-", ".");
function TextLink({ to, children, ...props }) {
  return (
    <Link className="text-link" href={to} {...props}>
      {children}
      <ArrowRight size={20} />
    </Link>
  );
}
function Label({ children }) {
  return <h2 className="section-label">{children}</h2>;
}
let metricReporter = null;
function ViewCount({ views }) {
  const { lang } = useContext(LangContext);
  if (typeof views !== "number") return null;
  return (
    <span className="view-count" aria-label={lang === "en" ? `Views ${views}` : `阅读量 ${views}`}>
      <Eye size={14} aria-hidden="true" />
      <span>{lang === "en" ? `Views ${views}` : `阅读 ${views}`}</span>
    </span>
  );
}
function ReadingLink({ entry, spaceUrl, children, onClick, ...props }) {
  const { lang } = useContext(LangContext);
  const target = readingTarget(entry, spaceUrl);
  const label =
    lang === "en"
      ? target.external
        ? target.isSpace
          ? "Visit Space"
          : target.label === "阅读 PDF"
            ? "Read PDF"
            : "Read Original"
        : entry.kind === "research"
          ? "View Research"
          : "Read Full Text"
      : target.label;
  return (
    <Link
      href={target.href}
      onClick={(e) => {
        onClick?.(e);
        if (target.external && !e.defaultPrevented && e.button === 0) {
          metricReporter?.({
            type: "entry_click",
            path: entryPath(entry),
            entryId: entry.id,
            referrer: document.referrer || "",
          });
        }
      }}
      {...props}
      {...(target.external
        ? {
            target: "_blank",
            rel: "noreferrer",
            title: lang === "en" ? "Open in new tab" : "在新窗口打开",
          }
        : {})}
    >
      {children || (
        <>
          {label}
          {target.external ? (
            <ArrowUpRight size={18} />
          ) : (
            <ArrowRight size={18} />
          )}
        </>
      )}
    </Link>
  );
}
function Header({ path, settings }) {
  const { lang, toggleLang } = useContext(LangContext);
  const [open, setOpen] = useState(false);
  const menuButton = useRef(null);
  const [scrolled, setScrolled] = useState(() => window.scrollY > 20);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 20);
    const escape = (event) => {
      if (
        event.key === "Escape" &&
        !event.isComposing &&
        document.querySelector("#main-nav.open")
      ) {
        setOpen(false);
        menuButton.current?.focus();
      }
    };
    addEventListener("scroll", update, { passive: true });
    addEventListener("keydown", escape);
    return () => {
      removeEventListener("scroll", update);
      removeEventListener("keydown", escape);
    };
  }, []);
  return (
    <header
      className={`site-header ${scrolled ? "is-scrolled" : ""} ${open ? "menu-open" : ""}`}
    >
      <div className="header-inner">
        <Link
          href="/"
          className="wordmark"
          aria-label={settings.affiliation + settings.name}
        >
          {settings.name}
          <span>{settings.affiliation}</span>
        </Link>
        <button
          className="menu-toggle"
          ref={menuButton}
          aria-label={open ? "关闭导航" : "打开导航"}
          aria-expanded={open}
          aria-controls="main-nav"
          onClick={() => setOpen(!open)}
        >
          {open ? <X size={24} /> : <List size={24} />}
        </button>
        <nav id="main-nav" className={open ? "open" : ""} aria-label={lang === "en" ? "Main Navigation" : "主导航"}>
          {headerNav.map(([url, title]) => (
            <Link
              key={url}
              href={url}
              aria-current={path.startsWith(url) ? "page" : undefined}
            >
              {lang === "en" ? EN_NAV[url] : title}
            </Link>
          ))}
          <button
            type="button"
            className="lang-switch"
            onClick={toggleLang}
            aria-label={lang === "en" ? "Switch to Chinese" : "Switch to English"}
          >
            <Globe size={15} weight="regular" aria-hidden="true" />
            <span>{lang === "en" ? "中文" : "EN"}</span>
          </button>
        </nav>
      </div>
    </header>
  );
}
function Footer({ s }) {
  const { lang } = useContext(LangContext);
  const configuredIcp =
    typeof s.icpNumber === "string" ? s.icpNumber.trim() : "";
  const icpNumber = configuredIcp || "京ICP备2025123866号-2";
  return (
    <footer>
      <div className="container footer-inner">
        <Link
          className="footer-brand"
          href="/"
          aria-label={s.affiliation + " " + s.name}
        >
          <strong>{s.name}</strong>
          <span>{s.affiliation}</span>
        </Link>
        <nav aria-label={lang === "en" ? "Footer Navigation" : "页脚导航"}>
          {footerNav.map(([url, title]) => (
            <Link key={url} href={url}>
              {lang === "en" ? EN_NAV[url] : title}
            </Link>
          ))}
        </nav>
        <div className="footer-bottom">
          <span>{s.footer}</span>
          {!hostedMirror && (
            <Link className="footer-admin-link" href="/admin">
              {lang === "en" ? "Admin" : "内容管理"}
            </Link>
          )}
          <a
            className="footer-icp"
            href="https://beian.miit.gov.cn/"
            target="_blank"
            rel="noopener noreferrer"
          >
            {icpNumber}
          </a>
        </div>
      </div>
    </footer>
  );
}
function DirectionExplorer({ s, entries, initialDirection, layout = "cards" }) {
  const { lang } = useContext(LangContext);
  const vertical = layout === "editorial";
  const [selected, setSelected] = useState(() => {
    const index = s.directions.findIndex(
      (direction) => direction.title === initialDirection,
    );
    return index >= 0
      ? index
      : Math.min(1, Math.max(0, s.directions.length - 1));
  });
  const listRef = useRef(null),
    indicatorRef = useRef(null),
    panelRef = useRef(null),
    heightBefore = useRef(0);
  useTabMotion({ listRef, indicatorRef, panelRef, selected, heightBefore });
  const current = s.directions[selected] || s.directions[0];
  if (!current) return null;
  const related = relatedEntries(current, entries).slice(0, 2);
  function choose(index) {
    if (index === selected) return;
    heightBefore.current = panelRef.current?.offsetHeight || 0;
    setSelected(index);
  }
  function move(event, index) {
    const count = s.directions.length;
    const next =
      event.key === (vertical ? "ArrowDown" : "ArrowRight")
        ? (index + 1) % count
        : event.key === (vertical ? "ArrowUp" : "ArrowLeft")
          ? (index - 1 + count) % count
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? count - 1
              : undefined;
    if (next === undefined) return;
    event.preventDefault();
    choose(next);
    event.currentTarget.parentElement
      .querySelectorAll('[role="tab"]')
      [next].focus();
  }
  return (
    <div
      className={`direction-explorer ${vertical ? "direction-editorial" : ""}`}
    >
      <div
        className="direction-tabs"
        role="tablist"
        aria-label="研究方向"
        aria-orientation={vertical ? "vertical" : "horizontal"}
        ref={listRef}
      >
        <span className="tab-indicator" ref={indicatorRef} aria-hidden="true" />
        {s.directions.map((direction, index) => (
          <button
            key={index}
            role="tab"
            id={`direction-tab-${index}`}
            aria-controls="direction-panel"
            aria-selected={selected === index}
            tabIndex={selected === index ? 0 : -1}
            onClick={() => choose(index)}
            onKeyDown={(event) => move(event, index)}
          >
            {direction.title}
            {vertical && <ArrowRight size={18} aria-hidden="true" />}
          </button>
        ))}
      </div>
      <div
        className="direction-results"
        id="direction-panel"
        role="tabpanel"
        aria-labelledby={`direction-tab-${selected}`}
        tabIndex={0}
        ref={panelRef}
      >
        <div className="direction-panel">
          <h3>{current.description}</h3>
          <TextLink
            to={directionContactPath(current, vertical ? "about" : "home")}
          >
            {lang === "en" ? "Explore This Direction" : "探讨这一方向"}
          </TextLink>
        </div>
        {related.length > 0 ? (
          <div
            key={current.title}
            className={`direction-cards ${related.length === 1 ? "single" : ""}`}
          >
            {related.map((entry) => (
              <article
                key={entry.id}
                className={`direction-card ${entry.kind === "research" ? "research-card" : "opinion-card"} ${entry.cover ? "has-cover" : ""}`}
              >
                {!vertical && (entry.cover || entry.kind === "research") && (
                  <img
                    className="direction-art"
                    src={entry.cover || "/assets/apple-research-day.webp"}
                    alt=""
                    loading="lazy"
                  />
                )}
                <div className="direction-card-copy cg">
                  <div className="direction-meta cg-meta">
                    <p className="result-kind">
                      {entry.kind === "research"
                        ? entry.format || (lang === "en" ? "Research" : "研究介绍")
                        : lang === "en"
                          ? "Insight"
                          : "相关观点"}
                    </p>
                    <ViewCount views={entry.views} />
                  </div>
                  <h4 className="cg-title">
                    <ReadingLink entry={entry} spaceUrl={s.sourceUrl}>
                      <SemanticTitle text={entry.title} />
                    </ReadingLink>
                  </h4>
                  {(entry.subtitle || entry.summary) && (
                    <p className="cg-sum">{entry.subtitle || entry.summary}</p>
                  )}
                  <ReadingLink
                    className="text-link cg-link"
                    entry={entry}
                    spaceUrl={s.sourceUrl}
                  />
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="direction-empty">
            <p>
              {lang === "en"
                ? "Public research for this direction will be updated soon."
                : "这一方向的公开研究内容将陆续更新。"}
            </p>
            <span>
              {lang === "en"
                ? "Feel free to reach out with specific questions."
                : "欢迎带着具体问题，与我们展开交流。"}
            </span>
            <TextLink to="/research">
              {lang === "en" ? "Browse All Research" : "浏览全部研究"}
            </TextLink>
          </div>
        )}
      </div>
    </div>
  );
}
function CollaborationCTA({ title }) {
  const { lang } = useContext(LangContext);
  const heading = title || (lang === "en" ? "What's Next" : "下一步，一起探索");
  return (
    <section className="collaboration-cta container" data-reveal-group>
      <h2 data-reveal="title">{heading}</h2>
      <p data-reveal="fade">
        {lang === "en"
          ? "Joint research, industry exchange, and academic seminars."
          : "联合研究、产业交流、学术研讨。"}
      </p>
      <Link className="button" href="/contact" data-reveal="fade">
        {lang === "en" ? "Contact Us" : "合作交流"}
        <ArrowRight size={18} />
      </Link>
    </section>
  );
}
/* 首屏标题按字拆分，供开场逐字浮现；读屏仍读取完整标题 */
function HeroTitle({ text }) {
  return (
    <h1 aria-label={text.replace(/\n/g, " ")}>
      {text.split("\n").map((line, i) => (
        <span className="hero-line" key={i} aria-hidden="true">
          {[...line].map((char, j) =>
            char === " " ? (
              <span className="hero-char hero-space" key={j}>
                &nbsp;
              </span>
            ) : (
              <span className="hero-char" key={j}>
                {char}
              </span>
            ),
          )}
        </span>
      ))}
    </h1>
  );
}
/* 标题语义断行：中文标点后断句，“卫星互联网”保持完整 */
function SemanticTitle({ text }) {
  return text.split(/(?<=[，；：？])/u).map((clause, index) => (
    <span className="insight-title-clause" key={index}>
      {clause.split(/(卫星互联网)/u).map((part, partIndex) =>
        part === "卫星互联网" ? (
          <span className="insight-title-term" key={partIndex}>
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </span>
  ));
}
function Home({ s, entries, search, siteViews }) {
  const { lang } = useContext(LangContext);
  const insights = entries
    .filter((entry) => entry.kind === "insight")
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
    .slice(0, 2);
  const news = newestEntries(entries, "news").slice(0, 3);
  return (
    <div className="home-satellite">
      <section className="apple-hero" data-intro>
        <div className="hero-copy container">
          <HeroTitle text={formatHeroTitle(s.heroTitle)} />
          <p data-intro-item>{s.heroSubtitle}</p>
          <div className="actions">
            <Link className="button" href="/research" data-intro-item>
              {lang === "en" ? "Explore Research" : "探索研究"}
              <ArrowRight size={18} />
            </Link>
            <Link className="button secondary" href="/about" data-intro-item>
              {lang === "en" ? "About Us" : "认识中心"}
            </Link>
          </div>
        </div>
        <SatelliteHero />
      </section>
      <section className="home-intro container" data-reveal-group>
        <div>
          <h2 data-reveal="title">{stripHeadingPeriod(s.aboutTitle)}</h2>
          <Link className="button secondary" href="/about" data-reveal="fade">
            {lang === "en" ? "Learn More" : "了解中心"}
            <ArrowRight size={18} />
          </Link>
        </div>
        <p data-reveal="fade" data-rule="y">
          {s.aboutIntro}
        </p>
      </section>
      <section className="home-research" id="research-directions">
        <div className="container">
          <h2 data-reveal="title">
            {lang === "en" ? "From Key Questions" : "从关键问题出发"}
          </h2>
          <div data-reveal="fade">
            <DirectionExplorer
              s={s}
              entries={entries}
              initialDirection={new URLSearchParams(search).get("direction")}
            />
          </div>
        </div>
      </section>
      {insights.length > 0 && (
        <section className="container home-editorial">
          <div className="section-heading" data-reveal-group>
            <h2 data-reveal="title">
              {lang === "en" ? "New Thinking Continuous" : "新的思考 持续发生"}
            </h2>
            <TextLink to="/insights" data-reveal="fade">
              {lang === "en" ? "All Insights" : "全部观点"}
            </TextLink>
          </div>
          <div className="insight-pair">
            {insights.map((entry, index) => (
              <article
                key={entry.id}
                className="cg"
                data-reveal="fade"
                data-rule={index ? "y" : undefined}
              >
                <div className="metadata cg-meta">
                  {entry.category && (
                    <span className="tag">{entry.category}</span>
                  )}
                  {entry.date && (
                    <time dateTime={entry.date}>{date(entry.date)}</time>
                  )}
                  <ViewCount views={entry.views} />
                </div>
                <h3 className="cg-title">
                  <ReadingLink entry={entry} spaceUrl={s.sourceUrl}>
                    <SemanticTitle text={entry.title} />
                  </ReadingLink>
                </h3>
                {entry.summary && <p className="cg-sum">{entry.summary}</p>}
                <ReadingLink
                  className="text-link cg-link"
                  entry={entry}
                  spaceUrl={s.sourceUrl}
                />
              </article>
            ))}
          </div>
        </section>
      )}
      {news.length > 0 && (
        <section className="container home-news">
          <div className="section-heading" data-reveal-group>
            <h2 data-reveal="title">
              {lang === "en" ? "In the Industry" : "走进产业现场"}
            </h2>
            <TextLink to="/news" data-reveal="fade">
              {lang === "en" ? "All News" : "全部动态"}
            </TextLink>
          </div>
          <div className="home-news-list">
            {news.map((entry) => (
              <Link
                key={entry.id}
                className="news-row"
                href={href(entry)}
                data-reveal="fade"
              >
                <span className="news-kind">
                  {entry.category || "中心动态"}
                </span>
                <time dateTime={entry.date}>{date(entry.date)}</time>
                <h3>
                  <SemanticTitle text={entry.title} />
                </h3>
                <ArrowRight size={20} />
              </Link>
            ))}
          </div>
        </section>
      )}
      <CollaborationCTA />
      {typeof siteViews === "number" && (
        <div className="container home-visit-footer">
          <div
            className="home-visit-stat"
            aria-label={lang === "en" ? `Visits: ${siteViews}` : `访问统计：${siteViews}`}
          >
            <Eye size={14} aria-hidden="true" />
            <span>
              {lang === "en" ? `Visits: ${siteViews}` : `访问统计：${siteViews}`}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
function About({ s, entries, search }) {
  const { lang } = useContext(LangContext);
  const partners = localizePartners(PARTNER_LINKS, lang);
  const founding = entries.find((entry) => entry.id === "center-established");
  const latest = entries
    .filter((entry) => entry.kind === "news" && entry.id !== founding?.id)
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
    .slice(0, 3);
  return (
    <div className="about-rich">
      <section className="about-masthead" aria-labelledby="about-title">
        <div className="container about-masthead-inner">
          <p className="page-kicker" data-reveal="fade">
            {lang === "en" ? "ABOUT US" : "关于中心"}
          </p>
          <h1 id="about-title" data-reveal="title">
            {stripHeadingPeriod(s.aboutTitle)}
          </h1>
          <p className="about-lead" data-reveal="fade">
            {s.aboutIntro}
          </p>
          <div className="actions" data-reveal="fade">
            <a className="button" href="#center-story">
              {lang === "en" ? "Center Profile" : "认识中心"}
            </a>
            <a className="button secondary" href="#about-research">
              {lang === "en" ? "Research Areas" : "研究方向"}{" "}
              <ArrowRight size={18} aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      <section
        className="about-foundation container"
        data-reveal-group
        id="center-story"
        aria-labelledby="center-story-title"
      >
        <div className="about-origin" data-reveal="fade">
          <h2 id="center-story-title">
            {lang === "en" ? "Center Profile" : "中心简介"}
          </h2>
          {founding?.date && (
            <div className="about-founded">
              <time dateTime={founding.date}>{date(founding.date)}</time>
              <span>{lang === "en" ? "Established" : "研究中心成立"}</span>
            </div>
          )}
        </div>
        <div className="about-story" data-reveal="fade" data-rule="y">
          <p className="about-institution">
            {s.affiliation}
            <span>{s.name}</span>
          </p>
          {(s.aboutBody || s.aboutIntro)
            .split(/\n\s*\n/)
            .map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
        </div>
      </section>

      <section
        className="about-foundations container"
        aria-labelledby="about-disciplines-title"
      >
        <h2 id="about-disciplines-title" data-reveal="fade">
          {lang === "en" ? "Academic Foundations" : "研究的学科基础"}
        </h2>
        <div className="about-discipline-list">
          {[
            [
              Broadcast,
              lang === "en"
                ? "Information & Communication Engineering"
                : "信息通信工程",
            ],
            [
              ShieldCheck,
              lang === "en" ? "Cyberspace Security" : "网络空间安全",
            ],
            [
              ChartBar,
              lang === "en"
                ? "Industrial Economics & Management"
                : "产业经济管理",
            ],
          ].map(([Icon, title]) => (
            <div className="about-discipline" key={title} data-reveal="fade">
              <Icon size={29} weight="light" aria-hidden="true" />
              <h3>{title}</h3>
            </div>
          ))}
        </div>
      </section>

      {latest.length > 0 && (
        <section
          className="about-practice container"
          aria-labelledby="about-practice-title"
        >
          <div className="about-section-heading" data-reveal-group>
            <div>
              <h2 id="about-practice-title" data-reveal="title">
                {lang === "en" ? "Latest News" : "最新动态"}
              </h2>
              <p data-reveal="fade">
                {lang === "en"
                  ? "Engaging directly with industry practice and real-world challenges."
                  : "走进产业现场，围绕真实问题展开交流。"}
              </p>
            </div>
            <TextLink to="/news" data-reveal="fade">
              {lang === "en" ? "All News" : "全部中心动态"}
            </TextLink>
          </div>
          <ol className="about-journal">
            {latest.map((entry) => (
              <li key={entry.id} data-reveal="fade">
                <Link href={href(entry)} className="about-journal-link">
                  <time dateTime={entry.date}>
                    {date(entry.date) || "最新动态"}
                  </time>
                  <span className="about-journal-content cg">
                    {entry.category && (
                      <span className="about-journal-category cg-meta">
                        {entry.category}
                      </span>
                    )}
                    <h3 className="cg-title">
                      <SemanticTitle text={entry.title} />
                    </h3>
                    {entry.summary && <p className="cg-sum">{entry.summary}</p>}
                  </span>
                  <ArrowUpRight size={22} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section
        className="about-research"
        id="about-research"
        aria-labelledby="about-research-title"
      >
        <div className="container">
          <div className="about-section-heading" data-reveal-group>
            <h2 id="about-research-title" data-reveal="title">
              {lang === "en" ? "Key Research Questions" : "我们关注的问题"}
            </h2>
            <TextLink to="/research" data-reveal="fade">
              {lang === "en" ? "All Research" : "全部研究成果"}
            </TextLink>
          </div>
          <div data-reveal="fade">
            <DirectionExplorer
              s={s}
              entries={entries}
              layout="editorial"
              initialDirection={new URLSearchParams(search).get("direction")}
            />
          </div>
        </div>
      </section>

      <section
        className="about-partners"
        aria-labelledby="about-partners-title"
      >
        <div className="container">
          <div className="about-section-heading" data-reveal-group>
            <div>
              <h2 id="about-partners-title" data-reveal="title">
                {lang === "en" ? "Friendly Links" : "友情链接"}
              </h2>
              <p data-reveal="fade">
                {lang === "en"
                  ? "Collaborating with industry leaders, media, and academic institutions to build the satellite internet ecosystem"
                  : "与产业领军机构、垂直媒体及学术单位协同共建卫星互联网研究生态"}
              </p>
            </div>
            <TextLink to="/contact" data-reveal="fade">
              {lang === "en" ? "Contact Us" : "合作交流"}
            </TextLink>
          </div>
          <ul className="about-partners-grid">
            {partners.map((partner) => (
              <li key={partner.name} data-reveal="fade">
                {partner.href ? (
                  <a
                    className="partner-card"
                    href={partner.href}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <span className="partner-card-top">
                      <span className="partner-name">{partner.name}</span>
                      <ArrowUpRight size={17} aria-hidden="true" />
                    </span>
                    <span className="partner-role">{partner.role}</span>
                  </a>
                ) : (
                  <div className="partner-card partner-card-static">
                    <span className="partner-card-top">
                      <span className="partner-name">{partner.name}</span>
                      {partner.note && (
                        <span className="partner-badge">{partner.note}</span>
                      )}
                    </span>
                    <span className="partner-role">{partner.role}</span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}

function PageTitle({ en, label, title, description }) {
  return (
    <div className="page-title">
      <p className="page-kicker" data-reveal="fade">
        {label || en}
      </p>
      <h1 data-reveal="title">{title}</h1>
      {description && <p data-reveal="fade">{description}</p>}
    </div>
  );
}
function SearchField({ label, placeholder = label, value, onChange }) {
  const inputRef = useRef(null);
  function clear() {
    onChange("");
    inputRef.current?.focus({ preventScroll: true });
  }
  return (
    <div className="search">
      <label className="search-field">
        <MagnifyingGlass size={19} aria-hidden="true" />
        <input
          ref={inputRef}
          aria-label={label}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape" && !e.nativeEvent.isComposing && value) {
              e.preventDefault();
              e.stopPropagation();
              clear();
            }
          }}
        />
      </label>
      {value && (
        <button type="button" aria-label="清除搜索" onClick={clear}>
          <X size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
function Library({ kind, entries, s }) {
  const { lang } = useContext(LangContext);
  const { filters, update, reset, returnQuery } = useArchiveFilters();
  const allLabel = lang === "en" ? "All" : "全部";
  const category = filters.category || allLabel,
    query = filters.query;
  const setCategory = (value) =>
    update("category", value === allLabel || value === "全部" ? "" : value);
  const setQuery = (value) => update("query", value);
  const items = newestEntries(entries, kind);
  const cats = [
    allLabel,
    ...new Set(items.map((e) => e.category).filter(Boolean)),
  ];
  const filtered = filterEntries(items, filters);
  const research = kind === "research";
  const researchTypes = [...new Set(items.map(entryType).filter(Boolean))];
  const researchYears = [
    ...new Set(items.map(entryYear).filter(Boolean)),
  ].sort((a, b) => b.localeCompare(a));
  const listRef = useRef(null);
  useListMotion(listRef, filtered.map((e) => e.id).join("|"));
  return (
    <div
      className={`container library ${research ? "research-library" : "insights-library"}`}
    >
      <PageTitle
        en={research ? "RESEARCH & PUBLICATIONS" : "INSIGHTS"}
        label={
          lang === "en"
            ? research
              ? "RESEARCH"
              : "INSIGHTS"
            : research
              ? "研究成果"
              : "观点洞察"
        }
        title={
          lang === "en"
            ? research
              ? "From Key Questions"
              : "New Thinking Continuous"
            : research
              ? "从关键问题出发"
              : "新的思考 持续发生"
        }
        description={
          lang === "en"
            ? research
              ? "From business models to industrial ecosystems"
              : "Understanding industry shifts and sharing research perspectives"
            : research
              ? "从商业模式到产业生态"
              : "理解产业变化，分享研究思考"
        }
      />
      {research ? (
        <>
          <div className="archive-tools" data-reveal="fade">
            <SearchField
              label={lang === "en" ? "Search research" : "搜索研究成果"}
              placeholder={
                lang === "en"
                  ? "Search publications, authors, or keywords"
                  : "搜索成果、作者或关键词"
              }
              value={filters.query}
              onChange={(value) => update("query", value)}
            />
            <label className="archive-select">
              <span>{lang === "en" ? "Type" : "成果类型"}</span>
              <select
                value={filters.category}
                aria-label={lang === "en" ? "Type" : "成果类型"}
                onChange={(e) => update("category", e.target.value)}
              >
                <option value="">{lang === "en" ? "All Types" : "全部类型"}</option>
                {researchTypes.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
            <label className="archive-select">
              <span>{lang === "en" ? "Year" : "年份"}</span>
              <select
                value={filters.year}
                aria-label={lang === "en" ? "Year" : "年份"}
                onChange={(e) => update("year", e.target.value)}
              >
                <option value="">{lang === "en" ? "All Years" : "全部年份"}</option>
                {researchYears.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="archive-summary">
            <p className="archive-count" role="status">
              {lang === "en"
                ? filtered.length === items.length
                  ? `${items.length} publications`
                  : `${filtered.length} of ${items.length} publications`
                : filtered.length === items.length
                  ? `共 ${items.length} 项成果`
                  : `找到 ${filtered.length} 项，共 ${items.length} 项成果`}
            </p>
            {Object.values(filters).some(Boolean) && (
              <button className="reset-filters" onClick={reset}>
                {lang === "en" ? "Reset Filters" : "重置筛选"}
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="library-tools" data-reveal="fade">
            <div className="tabs" role="group" aria-label="内容分类">
              {cats.map((c) => (
                <button
                  key={c}
                  aria-pressed={category === c}
                  onClick={() => setCategory(c)}
                >
                  {c}
                </button>
              ))}
            </div>
            <SearchField label="搜索内容" value={query} onChange={setQuery} />
          </div>
          <p className="archive-count" role="status">
            {filtered.length === items.length
              ? `共 ${items.length} 篇`
              : `找到 ${filtered.length} 篇，共 ${items.length} 篇`}
          </p>
        </>
      )}
      <div
        className={research ? "research-list" : "article-list"}
        ref={listRef}
      >
        {filtered.map((e, i) => (
          <article
            key={e.id}
            data-key={e.id}
            className={
              (e.featured && i === 0 ? "featured " : "") +
              (e.cover ? "with-cover" : "")
            }
          >
            {research && e.featured && i === 0 && !e.cover && (
              <img
                className="library-art"
                src="/assets/apple-research-day.webp"
                alt=""
                loading="lazy"
              />
            )}
            <ReadingLink
              entry={e}
              spaceUrl={s.sourceUrl}
              className="entry-link"
              {...(!readingTarget(e, s.sourceUrl).external
                ? { href: href(e) + returnQuery }
                : {})}
            >
              {e.cover && <img src={e.cover} alt="" loading="lazy" />}
              <div className="cg">
                <div className="metadata cg-meta">
                  {e.category && <span className="tag">{e.category}</span>}
                  {(e.format || e.channel) && (
                    <span>{e.format || e.channel}</span>
                  )}
                  {e.period || (e.date && <time>{date(e.date)}</time>)}
                  <ViewCount views={e.views} />
                </div>
                <h2 className="cg-title">
                  <SemanticTitle text={e.title} />
                </h2>
                {(e.subtitle || e.summary) && (
                  <p className="cg-sum">{e.subtitle || e.summary}</p>
                )}
                {research && e.subtitle && e.summary && (
                  <p className="entry-summary cg-sum2">{e.summary}</p>
                )}
                <span className="text-link cg-link">
                  {readingTarget(e, s.sourceUrl).label}
                  {readingTarget(e, s.sourceUrl).external ? (
                    <ArrowUpRight size={20} />
                  ) : (
                    <ArrowRight size={20} />
                  )}
                </span>
              </div>
              {readingTarget(e, s.sourceUrl).external ? (
                <ArrowUpRight className="entry-arrow" size={28} />
              ) : (
                <ArrowRight className="entry-arrow" size={28} />
              )}
            </ReadingLink>
          </article>
        ))}
      </div>
      {!filtered.length && (
        <div className="empty">
          <h2>
            {items.length
              ? research
                ? "暂未找到相关成果"
                : "暂未找到相关内容"
              : research
                ? "暂无已发布成果"
                : "暂无已发布内容"}
          </h2>
          <p>
            {items.length
              ? research
                ? "试试其他关键词，或调整成果类型与年份。"
                : "试试其他关键词或分类。"
              : "新的研究内容将在这里更新。"}
          </p>
          {items.length > 0 && (
            <button
              className="button"
              onClick={() => {
                reset();
              }}
            >
              {research ? "显示全部成果" : "显示全部内容"}
            </button>
          )}
        </div>
      )}
      {research && <CollaborationCTA title="围绕共同问题，开展深入交流" />}
    </div>
  );
}
function useArchiveFilters() {
  const [filters, setFilters] = useState(() => {
    const params = new URLSearchParams(location.search);
    return {
      query: params.get("q") || "",
      category: params.get("category") || "",
      year: params.get("year") || "",
    };
  });
  const params = new URLSearchParams();
  if (filters.query) params.set("q", filters.query);
  if (filters.category) params.set("category", filters.category);
  if (filters.year) params.set("year", filters.year);
  const queryString = params.toString();
  useEffect(() => {
    history.replaceState(
      history.state,
      "",
      location.pathname + (queryString ? `?${queryString}` : ""),
    );
  }, [queryString]);
  return {
    filters,
    update: (name, value) => setFilters((old) => ({ ...old, [name]: value })),
    reset: () => setFilters({ query: "", category: "", year: "" }),
    returnQuery: queryString
      ? `?return=${encodeURIComponent(location.pathname + "?" + queryString)}`
      : "",
  };
}
function News({ entries }) {
  const { lang } = useContext(LangContext);
  const { filters, update, reset, returnQuery } = useArchiveFilters();
  const [limit, setLimit] = useState(12);
  const items = newestEntries(entries, "news");
  const filtered = filterEntries(items, filters);
  const groups = groupNews(filtered.slice(0, limit));
  useEffect(() => setLimit(12), [filters]);
  const listRef = useRef(null);
  useListMotion(
    listRef,
    filtered
      .slice(0, limit)
      .map((e) => e.id)
      .join("|"),
  );
  return (
    <div className="container news-page">
      <PageTitle
        en="NEWS & ACTIVITIES"
        label={lang === "en" ? "NEWS" : "中心动态"}
        title={lang === "en" ? "Recording Every Exploration" : "记录每一步探索"}
        description={
          lang === "en"
            ? "Documenting research progress and industry exchanges"
            : "记录研究进展与交流实践"
        }
      />
      <div className="archive-tools" data-reveal="fade">
        <SearchField
          label={lang === "en" ? "Search news" : "搜索中心动态"}
          placeholder={
            lang === "en"
              ? "Search events, organizations, or keywords"
              : "搜索活动、机构或关键词"
          }
          value={filters.query}
          onChange={(value) => update("query", value)}
        />
        <label className="archive-select">
          <span>{lang === "en" ? "Category" : "活动类型"}</span>
          <select
            value={filters.category}
            aria-label={lang === "en" ? "Category" : "活动类型"}
            onChange={(e) => update("category", e.target.value)}
          >
            <option value="">{lang === "en" ? "All Types" : "全部类型"}</option>
            {[...new Set(items.map((e) => e.category).filter(Boolean))].map(
              (value) => (
                <option key={value}>{value}</option>
              ),
            )}
          </select>
        </label>
        <label className="archive-select">
          <span>{lang === "en" ? "Year" : "年份"}</span>
          <select
            value={filters.year}
            aria-label={lang === "en" ? "Year" : "年份"}
            onChange={(e) => update("year", e.target.value)}
          >
            <option value="">{lang === "en" ? "All Years" : "全部年份"}</option>
            {[
              ...new Set(items.map((e) => e.date?.slice(0, 4)).filter(Boolean)),
            ].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="archive-summary">
        <p className="archive-count" role="status">
          {filtered.length === items.length
            ? `共 ${items.length} 条动态`
            : `找到 ${filtered.length} 条，共 ${items.length} 条动态`}
        </p>
        {Object.values(filters).some(Boolean) && (
          <button className="reset-filters" onClick={reset}>
            重置筛选
          </button>
        )}
      </div>
      <div className="timeline" ref={listRef}>
        {groups.map(([year, items]) => (
          <section
            className="news-year"
            key={year}
            aria-label={`${year}年动态`}
          >
            <h2 className="year-label" data-reveal="fade">
              {year}
            </h2>
            <div>
              {items.map((e) => (
                <Link
                  href={href(e) + returnQuery}
                  className="news-row"
                  key={e.id}
                  data-key={e.id}
                >
                  <time dateTime={e.date || undefined}>
                    {e.date?.slice(5)
                      ? `${Number(e.date.slice(5, 7))}月${e.date.length === 10 ? `${Number(e.date.slice(8))}日` : ""}`
                      : ""}
                  </time>
                  <div className="cg">
                    <div className="news-meta cg-meta">
                      {e.category && <span className="tag">{e.category}</span>}
                      <ViewCount views={e.views} />
                    </div>
                    <h3 className="cg-title">
                      <SemanticTitle text={e.title} />
                    </h3>
                    <p className="cg-sum">{e.summary}</p>
                  </div>
                  <ArrowRight size={26} />
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
      {filtered.length > limit && (
        <div className="archive-more">
          <button
            className="button secondary"
            onClick={() => setLimit((n) => n + 12)}
          >
            加载更多动态 <span>还有 {filtered.length - limit} 条</span>
          </button>
        </div>
      )}
      {!groups.length && (
        <div className="empty">
          <h2>{items.length ? "暂未找到相关动态" : "暂无已发布动态"}</h2>
          <p>
            {items.length
              ? "试试其他关键词，或调整活动类型与年份。"
              : "中心的研究进展与交流活动将在这里更新。"}
          </p>
          {items.length > 0 && (
            <button className="button" onClick={reset}>
              显示全部动态
            </button>
          )}
        </div>
      )}
      <div className="quiet-cta">
        <span>了解中心的研究方向与学科基础</span>
        <TextLink to="/about">关于中心</TextLink>
      </div>
    </div>
  );
}
function ReadingProgress({ articleRef }) {
  const barRef = useRef(null);
  useReadingProgress(barRef, articleRef);
  return (
    <div className="reading-progress" aria-hidden="true" data-visible="false">
      <span ref={barRef} />
    </div>
  );
}
function BackToTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const update = () => setShow(scrollY > innerHeight * 1.2);
    update();
    addEventListener("scroll", update, { passive: true });
    addEventListener("resize", update);
    return () => {
      removeEventListener("scroll", update);
      removeEventListener("resize", update);
    };
  }, []);
  return (
    <button
      type="button"
      className="back-to-top"
      data-show={show}
      tabIndex={show ? 0 : -1}
      aria-hidden={!show}
      aria-label="返回顶部"
      onClick={() => {
        scrollTo({ top: 0, behavior: reduceMotion() ? "auto" : "smooth" });
        document.getElementById("main")?.focus({ preventScroll: true });
      }}
    >
      <ArrowRight size={20} aria-hidden="true" />
    </button>
  );
}
function Detail({ entry, entries, s }) {
  const { lang } = useContext(LangContext);
  const articleRef = useRef(null);
  if (!entry)
    return (
      <div className="container empty">
        <h1>
          {lang === "en"
            ? "Content not found or not yet published"
            : "内容暂未发布或不存在"}
        </h1>
        <TextLink to="/">{lang === "en" ? "Back to Home" : "返回首页"}</TextLink>
      </div>
    );
  const e = entry;
  const research = e.kind === "research";
  const direction = s.directions.find(
    (item) => relatedEntries(item, [e]).length,
  );
  const related = direction
    ? relatedEntries(direction, entries)
        .filter((item) => item.id !== e.id)
        .slice(0, 2)
    : [];
  const sourceIsSpace =
    e.sourceUrl &&
    readingTarget({ ...e, kind: "insight", body: "" }, s.sourceUrl).isSpace;
  return (
    <article
      className={`container detail ${research ? "research-detail" : ""}`}
      ref={articleRef}
    >
      <ReadingProgress articleRef={articleRef} />
      <BackToTop />
      <Link
        data-reveal="fade"
        className="back-link"
        href={archiveReturnPath(location.search, e.kind)}
      >
        <ArrowLeft />
        {lang === "en"
          ? e.kind === "research"
            ? "Back to Research"
            : e.kind === "news"
              ? "Back to News"
              : "Back to Insights"
          : `返回${
              e.kind === "research"
                ? "研究成果"
                : e.kind === "news"
                  ? "中心动态"
                  : "观点洞察"
            }`}
      </Link>
      <div className="metadata" data-reveal="fade">
        {e.category && <span className="tag">{e.category}</span>}
        {(e.format || e.channel) && <span>{e.format || e.channel}</span>}
        {e.period || (e.date && <time dateTime={e.date}>{date(e.date)}</time>)}
        {e.author && <span>{e.author}</span>}
        <ViewCount views={e.views} />
      </div>
      <h1 data-reveal="title">
        <SemanticTitle text={e.title} />
      </h1>
      {e.subtitle && (
        <p className="lead" data-reveal="fade">
          {e.subtitle}
        </p>
      )}
      {e.cover && <img className="detail-cover" src={e.cover} alt={e.title} />}
      <div
        className={research ? "research-detail-grid" : undefined}
        data-reveal="fade"
      >
        <div>
          {e.summary && !research && (
            <p className="detail-summary">{e.summary}</p>
          )}
          <Body text={e.body} />
          <Attachments items={e.attachments} />
          {!e.body && (
            <p className="source-note">
              {e.sourceUrl
                ? sourceIsSpace
                  ? "相关内容收录于中心公开空间，可前往查找。"
                  : "这篇内容已公开发布，可直接打开原文阅读。"
                : e.attachment
                  ? "详细内容请下载下方 PDF 阅读。"
                  : "详细内容待补充，欢迎围绕这一主题与中心交流。"}
            </p>
          )}
          <div className="detail-actions">
            {e.attachment && (
              <a
                className="button"
                href={e.attachment}
                download
                onClick={() =>
                  metricReporter?.({
                    type: "download",
                    path: location.pathname,
                    entryId: e.id,
                  })
                }
              >
                <Download />
                下载 PDF
              </a>
            )}
            {e.sourceUrl && !e.body && (
              <a
                className="text-link"
                href={e.sourceUrl}
                target="_blank"
                rel="noreferrer"
              >
                {sourceIsSpace ? "前往公开空间" : "阅读原文"}
                <ArrowUpRight />
              </a>
            )}
          </div>
        </div>
        {research && (
          <aside className="research-aside">
            <h2>研究信息</h2>
            <dl>
              {e.format && (
                <>
                  <dt>内容类型</dt>
                  <dd>{e.format}</dd>
                </>
              )}
              {e.category && (
                <>
                  <dt>研究方向</dt>
                  <dd>{e.category}</dd>
                </>
              )}
              {e.author && (
                <>
                  <dt>作者</dt>
                  <dd>{e.author}</dd>
                </>
              )}
              {(e.period || e.date) && (
                <>
                  <dt>{e.period ? "研究时间" : "发布日期"}</dt>
                  <dd>{e.period || date(e.date)}</dd>
                </>
              )}
              {typeof e.views === "number" && (
                <>
                  <dt>阅读量</dt>
                  <dd>{e.views}</dd>
                </>
              )}
            </dl>
            <Link className="button" href={contactPath(e)}>
              交流这一研究
              <ArrowRight size={18} />
            </Link>
          </aside>
        )}
      </div>
      {related.length > 0 && (
        <section className="related-reading" data-reveal="fade">
          <h2>延伸阅读</h2>
          {related.map((item) => (
            <ReadingLink
              className="related-row"
              key={item.id}
              entry={item}
              spaceUrl={s.sourceUrl}
            >
              <div>
                <span>
                  {item.kind === "research" ? "相关研究" : "相关观点"}
                </span>
                <h3>
                  <SemanticTitle text={item.title} />
                </h3>
              </div>
              {readingTarget(item, s.sourceUrl).external ? (
                <ArrowUpRight size={22} />
              ) : (
                <ArrowRight size={22} />
              )}
            </ReadingLink>
          ))}
        </section>
      )}
      {!research && (
        <div className="quiet-cta">
          <span>围绕这一主题开展交流</span>
          <TextLink to={contactPath(e)}>联系中心</TextLink>
        </div>
      )}
    </article>
  );
}
function Contact({ s, entries, search }) {
  const { lang } = useContext(LangContext);
  const reduced = useReducedMotion();
  const context = contactContext(search, entries, s.directions);
  const [values, setValues] = useState({
      name: "",
      organization: "",
      email: "",
      direction: context?.type || "联合研究",
      message: context ? `我希望围绕「${context.title}」开展交流。\n\n` : "",
      website: "",
    }),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [id, setId] = useState("");
  const choicesRef = useRef(null),
    errorRef = useRef(null),
    successRef = useRef(null),
    previousDirection = useRef(values.direction);
  useEffect(() => {
    const changed = previousDirection.current !== values.direction;
    previousDirection.current = values.direction;
    if (changed && !reduced) {
      const tween = pop(choicesRef.current?.querySelector('[aria-pressed="true"] .choice-status svg'));
      return () => tween?.revert();
    }
  }, [values.direction, reduced]);
  useEffect(() => {
    if (error && !reduced) {
      const tween = nudge(errorRef.current);
      return () => tween?.revert();
    }
  }, [error, reduced]);
  useEffect(() => {
    if (id && !reduced) {
      const tween = settle(successRef.current?.children);
      return () => tween?.revert();
    }
  }, [id, reduced]);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await request("/api/inquiries", {
        method: "POST",
        body: JSON.stringify(values),
      });
      setId(r.id);
    } catch (err) {
      setError(err.status ? err.message : "暂时无法确认提交结果，请检查网络后再试。");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="contact-page">
      <div className="container">
        <PageTitle
          en="COLLABORATION"
          label={lang === "en" ? "CONTACT" : "合作交流"}
          title={lang === "en" ? "What's Next" : "下一步，一起探索"}
          description={
            lang === "en"
              ? "Joint research, industry exchange, and academic seminars."
              : "联合研究、产业交流、学术研讨。"
          }
        />
        <div className="contact-grid">
          <div className="contact-intro">
            <h2 data-reveal="title">
              {lang === "en" ? "Finding Shared Questions" : "找到共同的问题"}
            </h2>
            <div
              className="cooperation-types"
              ref={choicesRef}
              data-reveal="fade"
            >
              {[
                ["联合研究", "共同探索产业发展中的关键问题。"],
                ["产业交流", "连接产业观察与商业实践。"],
                ["学术研讨", "分享研究观点，拓展学术对话。"],
              ].map(([a, b]) => (
                <button
                  key={a}
                  type="button"
                  className="cooperation-choice"
                  aria-pressed={values.direction === a}
                  onClick={() => setValues({ ...values, direction: a })}
                  disabled={busy || Boolean(id)}
                >
                  <span className="choice-status">
                    {values.direction === a ? (
                      <CheckCircle size={26} weight="fill" />
                    ) : (
                      <Circle size={26} />
                    )}
                  </span>
                  <span>
                    <strong>{a}</strong>
                    <span className="choice-description">{b}</span>
                  </span>
                </button>
              ))}
            </div>
            {s.contactEmail && (
              <a className="text-link" href={`mailto:${s.contactEmail}`}>
                {s.contactEmail}
                <ArrowRight />
              </a>
            )}
          </div>
          <div className="contact-form" data-reveal="fade">
            {id ? (
              <div className="success" role="status" ref={successRef}>
                <CheckCircle size={46} />
                <h2>合作意向已收到</h2>
                <p>我们会根据你留下的邮箱与你联系。</p>
                <p className="muted">
                  提交编号：{id.slice(0, 8).toUpperCase()}
                </p>
                <TextLink to="/research">了解中心研究</TextLink>
              </div>
            ) : (
              <form
                onSubmit={submit}
                aria-busy={busy}
                onInvalid={(e) => {
                  const field = e.target;
                  if (field.validity.valueMissing) {
                    const prompts = {
                      name: "请填写姓名。",
                      email: "请填写联系邮箱。",
                      message: "请简要介绍你的合作需求。",
                    };
                    field.setCustomValidity(prompts[field.name] || "");
                  } else if (field.validity.typeMismatch && field.name === "email") {
                    field.setCustomValidity("请填写完整的邮箱地址，例如 name@example.com。");
                  }
                }}
                onInput={(e) => e.target.setCustomValidity("")}
              >
                <fieldset disabled={busy}>
                  <h2>留下合作意向</h2>
                  <p>请简要介绍你的合作需求。* 为必填项</p>
                  {context && (
                    <div className="contact-context">
                      <span>本次交流主题</span>
                      <strong>{context.title}</strong>
                      <Link href={context.back}>
                        返回主题
                        <ArrowUpRight size={16} />
                      </Link>
                    </div>
                  )}
                  <div className="field-pair">
                    <label>
                      姓名 <span>*</span>
                      <input
                        name="name"
                        autoComplete="name"
                        required
                        maxLength={60}
                        value={values.name}
                        onChange={(e) =>
                          setValues({ ...values, name: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      单位 / 组织
                      <input
                        name="organization"
                        autoComplete="organization"
                        maxLength={160}
                        value={values.organization}
                        onChange={(e) =>
                          setValues({ ...values, organization: e.target.value })
                        }
                      />
                    </label>
                  </div>
                  <label>
                    联系邮箱 <span>*</span>
                    <input
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      maxLength={254}
                      value={values.email}
                      onChange={(e) =>
                        setValues({ ...values, email: e.target.value })
                      }
                    />
                  </label>
                  <label>
                    合作方向 <span>*</span>
                    <select
                      name="direction"
                      value={values.direction}
                      onChange={(e) =>
                        setValues({ ...values, direction: e.target.value })
                      }
                    >
                      {["联合研究", "产业交流", "学术研讨", "其他合作"].map(
                        (x) => (
                          <option key={x}>{x}</option>
                        ),
                      )}
                    </select>
                  </label>
                  <label>
                    合作需求 <span>*</span>
                    <textarea
                      name="message"
                      required
                      rows={4}
                      maxLength={2000}
                      placeholder="简单介绍你希望探讨的问题或合作想法"
                      value={values.message}
                      onChange={(e) =>
                        setValues({ ...values, message: e.target.value })
                      }
                    />
                  </label>
                  <label className="honeypot" aria-hidden="true">
                    Website
                    <input
                      name="website"
                      tabIndex={-1}
                      autoComplete="off"
                      value={values.website}
                      onChange={(e) =>
                        setValues({ ...values, website: e.target.value })
                      }
                    />
                  </label>
                  {error && (
                    <p className="error" role="alert" ref={errorRef}>
                      {error}
                    </p>
                  )}
                  <button
                    className={`button submit-button ${busy ? "is-busy" : ""}`}
                    disabled={busy}
                  >
                    {busy ? "正在提交…" : "提交合作意向"}
                    {busy ? (
                      <span className="spinner" aria-hidden="true" />
                    ) : (
                      <ArrowRight />
                    )}
                  </button>
                  <p className="privacy-note">
                    你提供的信息仅用于本次合作沟通。
                  </p>
                </fieldset>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
export function App() {
  const [lang, setLang] = useState(getInitialLang);
  const [enEntries, setEnEntries] = useState(null);
  const [path, setPath] = useState(location.pathname),
    [search, setSearch] = useState(location.search),
    [data, setData] = useState(null),
    [error, setError] = useState("");
  const toggleLang = () => setLang((prev) => (prev === "en" ? "zh" : "en"));
  useEffect(() => {
    applyDocumentLang(lang);
    if (lang === "en" && !enEntries) {
      import("./en-entries.json")
        .then((mod) => setEnEntries(mod.default || mod))
        .catch(() => {});
    }
  }, [lang, enEntries]);
  const mainRef = useRef(null);
  const lastTrackedRef = useRef({ path: "", at: 0 });
  usePageMotion(
    mainRef,
    path + search,
    Boolean(data) && !path.startsWith("/admin"),
  );
  const updateEntryViews = (entryId, views) => {
    setData((old) => {
      if (!old) return old;
      const target = old.entries.find((e) => e.id === entryId);
      if (!target || target.views === views) return old;
      return {
        ...old,
        entries: old.entries.map((e) =>
          e.id === entryId ? { ...e, views } : e,
        ),
      };
    });
  };
  const sendMetric = (payload) => {
    if (hostedMirror) return;
    fetch("/api/metrics/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!json) return;
        if (typeof json.views === "number" && json.entryId)
          updateEntryViews(json.entryId, json.views);
        if (typeof json.siteViews === "number")
          setData((old) =>
            !old || old.metrics?.siteViews === json.siteViews
              ? old
              : {
                  ...old,
                  metrics: { ...old.metrics, siteViews: json.siteViews },
                },
          );
      })
      .catch(() => {});
  };
  useEffect(() => {
    metricReporter = sendMetric;
    return () => {
      if (metricReporter === sendMetric) metricReporter = null;
    };
  });
  const refresh = () =>
    request("/api/content")
      .then((next) => {
        setData((old) => {
          if (
            old?.version === next.version &&
            old.metrics?.siteViews === next.metrics?.siteViews &&
            old.entries.length === next.entries.length &&
            old.entries.every(
              (e, i) =>
                e.id === next.entries[i]?.id &&
                e.views === next.entries[i]?.views,
            )
          )
            return old;
          return next;
        });
        setError("");
      })
      .catch((e) => setError(e.message));
  useEffect(() => {
    refresh();
    const f = () => {
      setPath(location.pathname);
      setSearch(location.search);
      if (location.hash)
        requestAnimationFrame(() =>
          document.getElementById(location.hash.slice(1))?.scrollIntoView(),
        );
      else scrollTo({ top: 0, behavior: "instant" });
    };
    addEventListener("popstate", f);
    const visibleRefresh = () => {
      if (
        document.visibilityState === "visible" &&
        !location.pathname.startsWith("/admin")
      )
        refresh();
    };
    const timer = setInterval(visibleRefresh, 60000);
    document.addEventListener("visibilitychange", visibleRefresh);
    return () => {
      removeEventListener("popstate", f);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visibleRefresh);
    };
  }, []);
  useEffect(() => {
    if (!data || path.startsWith("/admin")) return;
    const frame = requestAnimationFrame(() => {
      if (location.hash)
        document.getElementById(location.hash.slice(1))?.scrollIntoView();
      else document.getElementById("main")?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [path, search, Boolean(data)]);
  useEffect(() => {
    if (hostedMirror || !data || path.startsWith("/admin")) return;
    const now = Date.now();
    if (
      lastTrackedRef.current.path === path &&
      now - lastTrackedRef.current.at < 1500
    )
      return;
    lastTrackedRef.current = { path, at: now };
    sendMetric({ type: "pageview", path, referrer: document.referrer || "" });
  }, [path, Boolean(data)]);
  useEffect(() => {
    const localizedS = localizeSettings(data?.settings, lang);
    const centerName =
      (localizedS?.affiliation ||
        (lang === "en"
          ? "School of Economics and Management, BUPT"
          : "北京邮电大学经济管理学院")) +
      (lang === "en" ? " · " : "") +
      (localizedS?.name ||
        (lang === "en"
          ? "Satellite Internet Research Center"
          : "卫星互联网研究中心"));
    const matchedEntry = data?.entries.find((e) => href(e) === path);
    const localizedEntry = localizeEntry(matchedEntry, enEntries, lang);
    const navMatch = nav.find(([p]) => p !== "/" && path.startsWith(p));
    const pageTitle =
      localizedEntry?.title ||
      (navMatch ? (lang === "en" ? EN_NAV[navMatch[0]] : navMatch[1]) : "");
    document.title = pageTitle ? `${pageTitle} · ${centerName}` : centerName;
    const description =
      localizedEntry?.summary ||
      localizedEntry?.title ||
      (lang === "en"
        ? `${centerName}, focusing on satellite internet commercialization and industrial ecosystems.`
        : `${centerName}，聚焦卫星互联网商业化与产业生态建设，连接技术创新与商业实践。`);
    if (description)
      document
        .querySelector('meta[name="description"]')
        ?.setAttribute("content", description);
  }, [path, data, lang, enEntries]);
  const entries = useMemo(
    () =>
      !data
        ? []
        : lang === "en" && enEntries
          ? data.entries.map((e) => localizeEntry(e, enEntries, lang))
          : data.entries,
    [data, enEntries, lang],
  );
  if (path.startsWith("/admin"))
    if (hostedMirror)
      return (
        <div className="container empty">
          <h1>内容在本地统一管理</h1>
          <p>在 FlowUs 更新内容后，网站会自动同步。</p>
          <TextLink to="/">返回网站</TextLink>
        </div>
      );
  if (path.startsWith("/admin"))
    return (
      <Suspense fallback={<div className="empty">正在加载管理后台…</div>}>
        <Admin onUpdate={refresh} />
      </Suspense>
    );
  if (!data)
    return (
      <div className="empty" role="status">
        {error || "正在加载研究中心…"}
        {error && <button onClick={refresh}>重试</button>}
      </div>
    );
  const s = localizeSettings(data.settings, lang);
  let page =
    path === "/" ? (
      <Home
        key={search}
        s={s}
        entries={entries}
        search={search}
        siteViews={data.metrics?.siteViews}
      />
    ) : path === "/about" ? (
      <About key={search} s={s} entries={entries} search={search} />
    ) : path === "/research" ? (
      <Library key="research" kind="research" entries={entries} s={s} />
    ) : path === "/insights" ? (
      <Library key="insight" kind="insight" entries={entries} s={s} />
    ) : path === "/news" ? (
      <News entries={entries} />
    ) : path === "/ecosystem" ? (
      <Suspense fallback={<div className="empty">{lang === "en" ? "Loading…" : "正在加载生态合作…"}</div>}>
        <Ecosystem key={search} s={s} entries={entries} search={search} lang={lang} />
      </Suspense>
    ) : path === "/contact" ? (
      <Contact key={search} s={s} entries={entries} search={search} />
    ) : (
      <Detail
        key={path}
        entry={entries.find((e) => href(e) === path)}
        entries={entries}
        s={s}
      />
    );
  return (
    <LangContext.Provider value={{ lang, toggleLang }}>
      <a className="skip-link" href="#main">
        {lang === "en" ? "Skip to content" : "跳至正文"}
      </a>
      <Header path={path + search} settings={s} />
      <main id="main" tabIndex={-1} ref={mainRef}>
        {page}
      </main>
      <Footer s={s} />
    </LangContext.Provider>
  );
}
