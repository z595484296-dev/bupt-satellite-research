import React, { useMemo, useState, useEffect } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  MagnifyingGlass,
  ChatCircleText,
  UserCircle,
  Handshake,
  ShareNetwork,
  X,
} from "@phosphor-icons/react";
import {
  ECOSYSTEM_ROLES,
  COOP_TYPES,
  RECRUIT_AUDIENCES,
  buildOrgCatalog,
  normalizeEcosystemTab,
  entryCoopTypes,
  entryRelatedOrgs,
  filterEcosystemUpdates,
} from "./ecosystem-data.js";
import { entryPath } from "./content-navigation.js";

function EcosystemLink({ href, className, children, onClick, ...props }) {
  return (
    <a
      href={href}
      className={className}
      {...props}
      onClick={(e) => {
        onClick?.(e);
        if (
          e.defaultPrevented ||
          e.button !== 0 ||
          e.metaKey ||
          e.ctrlKey ||
          e.shiftKey ||
          props.target
        ) {
          return;
        }
        if (href.startsWith("/")) {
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

const ROLE_POSITIONS = {
  operator: { x: 112, y: 88 },
  manufacturing: { x: 348, y: 88 },
  application: { x: 112, y: 274 },
  media_thinktank: { x: 348, y: 274 },
};

export default function Ecosystem({ s, entries, search, lang = "zh" }) {
  const en = lang === "en";
  const [tab, setTab] = useState(() => normalizeEcosystemTab(location.hash));
  const [roleId, setRoleId] = useState("");
  const [orgId, setOrgId] = useState(
    () => new URLSearchParams(search).get("org") || "",
  );
  const [coopType, setCoopType] = useState(
    () => new URLSearchParams(search).get("type") || "all",
  );
  const [query, setQuery] = useState("");
  const [recruitStatus, setRecruitStatus] = useState("open");
  const [recruitAudience, setRecruitAudience] = useState("all");
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState("register");
  const [authNotice, setAuthNotice] = useState("");
  const [authForm, setAuthForm] = useState({
    nickname: "",
    email: "",
    password: "",
  });

  useEffect(() => {
    if (!authModalOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape") setAuthModalOpen(false);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [authModalOpen]);

  const openAuthModal = (mode = "register") => {
    setAuthMode(mode);
    setAuthNotice("");
    setAuthModalOpen(true);
  };

  const handleAuthSubmit = (e) => {
    e.preventDefault();
    setAuthNotice(
      en
        ? "Public registration is not yet open; your information was not saved. Please reach out via the Contact form in the meantime."
        : "公开讨论区尚未正式开放注册，您的信息未被保存。如需交流合作，请通过「合作交流」表单联系我们。",
    );
  };

  useEffect(() => {
    const syncHash = () => setTab(normalizeEcosystemTab(location.hash));
    addEventListener("hashchange", syncHash);
    addEventListener("popstate", syncHash);
    return () => {
      removeEventListener("hashchange", syncHash);
      removeEventListener("popstate", syncHash);
    };
  }, []);

  const catalog = useMemo(() => buildOrgCatalog(lang), [lang]);
  const selectedOrg = useMemo(
    () => catalog.items.find((o) => o.rawName === orgId) || null,
    [catalog.items, orgId],
  );
  const filteredUpdates = useMemo(
    () =>
      filterEcosystemUpdates(
        entries,
        { roleId, orgId, type: coopType, query },
        catalog.items,
      ),
    [entries, roleId, orgId, coopType, query, catalog.items],
  );
  const roleOrgs = useMemo(
    () =>
      roleId ? catalog.items.filter((o) => o.roleId === roleId) : catalog.items,
    [catalog.items, roleId],
  );

  const switchTab = (nextTab) => {
    setTab(nextTab);
    const nextUrl = `${location.pathname}${location.search}#${nextTab}`;
    history.replaceState({}, "", nextUrl);
  };

  const selectRole = (nextRole) => {
    setOrgId("");
    setRoleId((prev) => (prev === nextRole ? "" : nextRole));
  };

  const resetFilters = () => {
    setRoleId("");
    setOrgId("");
    setCoopType("all");
    setQuery("");
  };

  return (
    <div className="container ecosystem-page">
      <div className="page-title">
        <p className="page-kicker">{en ? "ECOSYSTEM" : "生态合作"}</p>
        <h1>{en ? "Ecosystem & Cooperation" : "生态合作"}</h1>
        <p>
          {en
            ? "Explore our research, field visits, and salons across industry partners, and discover collaboration opportunities."
            : "了解中心与各方开展的研究、调研和沙龙，寻找合作机会"}
        </p>
      </div>

      <div className="eco-tabs" role="tablist" aria-label={en ? "Ecosystem sections" : "生态合作栏目"}>
        {[
          ["updates", ShareNetwork, en ? "Cooperation Updates" : "合作动态"],
          ["recruit", Handshake, en ? "Invitations" : "合作邀约"],
          ["community", ChatCircleText, en ? "Community" : "互动交流"],
        ].map(([id, Icon, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`eco-tab ${tab === id ? "is-active" : ""}`}
            onClick={() => switchTab(id)}
          >
            <Icon size={17} aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {tab === "updates" && (
        <section id="updates" className="eco-updates-section" aria-label={en ? "Cooperation updates" : "合作动态"}>
          <div className="eco-type-bar">
            {COOP_TYPES.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`eco-pill ${coopType === item.id ? "is-active" : ""}`}
                onClick={() => setCoopType(item.id)}
              >
                {en ? item.labelEn : item.label}
              </button>
            ))}
          </div>

          <div className="eco-updates-grid">
            <aside className="eco-network-panel">
              <div className="eco-svg-wrap">
                <svg
                  className="eco-svg"
                  viewBox="0 0 460 390"
                  role="img"
                  aria-label={en ? "Ecosystem relationship diagram" : "生态关系分层图"}
                >
                  {ECOSYSTEM_ROLES.map((role) => {
                    const pos = ROLE_POSITIONS[role.id];
                    const active = !roleId || roleId === role.id;
                    return (
                      <line
                        key={role.id}
                        x1="230"
                        y1="181"
                        x2={pos.x}
                        y2={pos.y}
                        className={`eco-edge ${active ? "is-active" : "is-dim"}`}
                      />
                    );
                  })}
                  <line x1="230" y1="210" x2="230" y2="332" className="eco-edge eco-edge-host" />

                  <g className="eco-center-node">
                    <rect x="148" y="152" width="164" height="58" rx="16" />
                    <text x="230" y="177" textAnchor="middle" className="eco-node-title">
                      {en ? "Satellite Internet" : "卫星互联网"}
                    </text>
                    <text x="230" y="196" textAnchor="middle" className="eco-node-sub">
                      {en ? "Research Center" : "研究中心"}
                    </text>
                  </g>

                  {catalog.host && (
                    <g className="eco-host-node">
                      <rect x="130" y="332" width="200" height="40" rx="12" />
                      <text x="230" y="357" textAnchor="middle" className="eco-host-text">
                        {en ? "SEM, BUPT (Host)" : "北邮经管学院（依托单位）"}
                      </text>
                    </g>
                  )}

                  {ECOSYSTEM_ROLES.map((role) => {
                    const pos = ROLE_POSITIONS[role.id];
                    const count = catalog.items.filter((o) => o.roleId === role.id).length;
                    const selected = roleId === role.id;
                    return (
                      <g
                        key={role.id}
                        role="button"
                        tabIndex={0}
                        className={`eco-role-node ${selected ? "is-selected" : ""}`}
                        onClick={() => selectRole(role.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            selectRole(role.id);
                          }
                        }}
                      >
                        <rect x={pos.x - 84} y={pos.y - 36} width="168" height="72" rx="14" />
                        <text x={pos.x} y={pos.y - 6} textAnchor="middle" className="eco-role-title">
                          {en ? role.labelEn : role.label}
                        </text>
                        <text x={pos.x} y={pos.y + 16} textAnchor="middle" className="eco-role-count">
                          {en ? `${count} organizations` : `${count} 家候选机构`}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              <div className="eco-role-buttons">
                {ECOSYSTEM_ROLES.map((role) => {
                  const count = catalog.items.filter((o) => o.roleId === role.id).length;
                  return (
                    <button
                      key={role.id}
                      type="button"
                      className={`eco-role-btn ${roleId === role.id ? "is-active" : ""}`}
                      onClick={() => selectRole(role.id)}
                    >
                      <span>{en ? role.labelEn : role.label}</span>
                      <span className="eco-count">{count}</span>
                    </button>
                  );
                })}
              </div>

              <div className="eco-org-chips">
                <p className="eco-chip-label">
                  {roleId
                    ? en
                      ? "Organizations in selected group"
                      : "当前类别机构（点击查看档案）"
                    : en
                      ? "Partner & reference directory"
                      : "机构字典候选（点击查看档案）"}
                </p>
                <div className="eco-chip-list">
                  {roleOrgs.map((org) => (
                    <button
                      key={org.rawName}
                      type="button"
                      className={`eco-org-chip ${orgId === org.rawName ? "is-active" : ""}`}
                      onClick={() => setOrgId((prev) => (prev === org.rawName ? "" : org.rawName))}
                    >
                      {org.name}
                    </button>
                  ))}
                </div>
              </div>
            </aside>

            <div className="eco-list-panel">
              <div className="eco-list-toolbar">
                <label className="eco-search">
                  <MagnifyingGlass size={17} aria-hidden="true" />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={en ? "Search events, organizations, or keywords" : "搜索活动、机构或关键词"}
                    aria-label={en ? "Search cooperation updates" : "搜索合作动态"}
                  />
                </label>
                {(roleId || orgId || coopType !== "all" || query) && (
                  <button type="button" className="reset-filters" onClick={resetFilters}>
                    {en ? "Reset" : "重置筛选"}
                  </button>
                )}
              </div>

              {selectedOrg && (
                <div className="eco-org-card">
                  <div className="eco-org-card-top">
                    <div>
                      <span className="eco-org-role">{selectedOrg.roleLabel}</span>
                      <h3>{selectedOrg.name}</h3>
                    </div>
                    {selectedOrg.href ? (
                      <a
                        className="text-link"
                        href={selectedOrg.href}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {en ? "Website" : "官网"}
                        <ArrowUpRight size={16} aria-hidden="true" />
                      </a>
                    ) : (
                      selectedOrg.note && <span className="partner-badge">{selectedOrg.note}</span>
                    )}
                  </div>
                  <p>{selectedOrg.role}</p>
                  <p className="eco-org-note">
                    {en
                      ? "Confirmed links sync from FlowUs tags; unverified mentions are not auto-connected."
                      : "公开合作连线以 FlowUs 核准标签为准；仅作友情链接或正文提及不自动连线。"}
                  </p>
                </div>
              )}

              <p className="eco-result-count" role="status">
                {en
                  ? `${filteredUpdates.length} records`
                  : `共 ${filteredUpdates.length} 条记录`}
              </p>

              {filteredUpdates.length > 0 ? (
                <ol className="eco-updates-list">
                  {filteredUpdates.map((entry) => {
                    const orgs = entryRelatedOrgs(entry);
                    return (
                      <li key={entry.id} className="eco-update-item">
                        <div className="eco-update-meta">
                          {entry.category && <span className="tag">{entry.category}</span>}
                          {entry.date && (
                            <time dateTime={entry.date}>{entry.date.replaceAll("-", ".")}</time>
                          )}
                        </div>
                        <h3>
                          <EcosystemLink href={entryPath(entry)}>
                            {entry.title}
                          </EcosystemLink>
                        </h3>
                        {entry.summary && <p className="eco-update-sum">{entry.summary}</p>}
                        {orgs.length > 0 && (
                          <div className="eco-entry-orgs">
                            {orgs.map((name) => (
                              <button
                                key={name}
                                type="button"
                                className="eco-org-tag"
                                onClick={() => setOrgId(name)}
                              >
                                {name}
                              </button>
                            ))}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <div className="eco-empty-card">
                  <p>
                    {orgId
                      ? en
                        ? "No explicitly tagged public events for this organization yet."
                        : "该机构暂未在 FlowUs 标注关联的公开活动记录。"
                      : en
                        ? "No matching records found."
                        : "暂无符合筛选条件的记录。"}
                  </p>
                  <button type="button" className="button secondary" onClick={resetFilters}>
                    {en ? "Show All" : "查看全部"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {tab === "recruit" && (
        <section id="recruit" className="eco-recruit-section" aria-label={en ? "Cooperation invitations" : "合作邀约"}>
          <div className="eco-recruit-head">
            <div>
              <h2>{en ? "Seeking Partners" : "寻找合作伙伴"}</h2>
              <p>
                {en
                  ? "We warmly invite enterprises, universities, and research teams to collaborate on joint research, case studies, and salons. Students are also welcome to join."
                  : "中心诚邀企业、高校和科研团队共同开展课题研究、案例调研和专题沙龙，也欢迎同学参与。"}
              </p>
            </div>
            <div className="eco-status-toggle" role="group" aria-label={en ? "Status" : "状态"}>
              <button
                type="button"
                className={`eco-pill ${recruitStatus === "open" ? "is-active" : ""}`}
                onClick={() => setRecruitStatus("open")}
              >
                {en ? "Open" : "开放中"}
              </button>
              <button
                type="button"
                className={`eco-pill ${recruitStatus === "archived" ? "is-active" : ""}`}
                onClick={() => setRecruitStatus("archived")}
              >
                {en ? "Archived" : "已归档"}
              </button>
            </div>
          </div>

          <div className="eco-type-bar">
            {RECRUIT_AUDIENCES.map((aud) => (
              <button
                key={aud.id}
                type="button"
                className={`eco-pill ${recruitAudience === aud.id ? "is-active" : ""}`}
                onClick={() => setRecruitAudience(aud.id)}
              >
                {en ? aud.labelEn : aud.label}
              </button>
            ))}
          </div>

          <div className="eco-empty-card eco-recruit-empty">
            <h3>
              {recruitStatus === "open"
                ? en
                  ? "No Open Invitations Yet"
                  : "暂无开放的合作邀约"
                : en
                  ? "No Archived Invitations"
                  : "暂无已归档的合作邀约"}
            </h3>
            <p>
              {en
                ? "Invitations will automatically sync here once connected to the FlowUs Ecosystem database. You can reach out directly in the meantime."
                : "待接入 FlowUs「生态合作」数据源后，招募与合作邀约将自动同步至此。在此之前，欢迎直接联系我们。"}
            </p>
            <EcosystemLink className="button" href="/contact">
              {en ? "Express Cooperation Interest" : "提出合作意向"}
              <ArrowRight size={18} aria-hidden="true" />
            </EcosystemLink>
          </div>
        </section>
      )}

      {tab === "community" && (
        <section id="community" className="eco-community-section" aria-label={en ? "Community discussion" : "互动交流"}>
          <div className="eco-community-bar">
            <button
              type="button"
              className="button"
              onClick={() => openAuthModal("register")}
            >
              <UserCircle size={18} aria-hidden="true" />
              {en ? "Start a Discussion" : "发起讨论"}
            </button>
            <p className="eco-community-hint">
              {en
                ? "Starting a discussion requires registration and login. Commenting does not require an account."
                : "发起讨论需注册并登录，评论无需注册。"}
            </p>
          </div>

          <div className="eco-empty-card eco-community-notice">
            <h3>{en ? "Public Discussion Not Yet Open" : "公开讨论尚未开放"}</h3>
            <p>
              {en
                ? "In accordance with site governance and compliance review requirements, public posting and commenting are temporarily disabled while moderation workflows are finalized. Once open, all posts and comments will be reviewed before publication."
                : "按照网站管理与合规核验要求，公开讨论区当前暂未开放写入。正式开放后，主帖与评论将默认实行「先审后发」机制，经审核通过后公开展示。"}
            </p>
            <EcosystemLink className="button secondary" href="/contact">
              {en ? "Submit Private Inquiry" : "私下提交问题或建议"}
              <ArrowRight size={18} aria-hidden="true" />
            </EcosystemLink>
          </div>
        </section>
      )}

      {authModalOpen && (
        <div
          className="eco-modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAuthModalOpen(false);
          }}
        >
          <div
            className="eco-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="eco-auth-title"
          >
            <div className="eco-modal-head">
              <h2 id="eco-auth-title">
                {authMode === "register"
                  ? en
                    ? "Register to Discuss"
                    : "注册账号"
                  : en
                    ? "Log In"
                    : "登录账号"}
              </h2>
              <button
                type="button"
                className="eco-modal-close"
                aria-label={en ? "Close" : "关闭"}
                onClick={() => setAuthModalOpen(false)}
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <div className="eco-modal-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={authMode === "register"}
                className={`eco-modal-tab ${authMode === "register" ? "is-active" : ""}`}
                onClick={() => {
                  setAuthMode("register");
                  setAuthNotice("");
                }}
              >
                {en ? "Register" : "注册"}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authMode === "login"}
                className={`eco-modal-tab ${authMode === "login" ? "is-active" : ""}`}
                onClick={() => {
                  setAuthMode("login");
                  setAuthNotice("");
                }}
              >
                {en ? "Log In" : "登录"}
              </button>
            </div>

            <form className="eco-auth-form" onSubmit={handleAuthSubmit}>
              {authMode === "register" && (
                <label className="eco-field">
                  <span>{en ? "Nickname" : "昵称"}</span>
                  <input
                    type="text"
                    required
                    maxLength={24}
                    placeholder={en ? "e.g., Alex" : "如：星联观察"}
                    value={authForm.nickname}
                    onChange={(e) =>
                      setAuthForm({ ...authForm, nickname: e.target.value })
                    }
                  />
                </label>
              )}
              <label className="eco-field">
                <span>{en ? "Email" : "邮箱"}</span>
                <input
                  type="email"
                  required
                  placeholder={en ? "name@example.com" : "name@example.com"}
                  value={authForm.email}
                  onChange={(e) =>
                    setAuthForm({ ...authForm, email: e.target.value })
                  }
                />
              </label>
              <label className="eco-field">
                <span>{en ? "Password" : "密码"}</span>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder={en ? "At least 6 characters" : "至少 6 位"}
                  value={authForm.password}
                  onChange={(e) =>
                    setAuthForm({ ...authForm, password: e.target.value })
                  }
                />
              </label>

              <p className="eco-auth-rule">
                {en
                  ? "For academic and industry discussion only. No ads or inappropriate content."
                  : "仅限学术与产业交流，禁止广告与违规内容。"}
              </p>

              {authNotice && (
                <div className="eco-auth-notice" role="status">
                  <p>{authNotice}</p>
                  <EcosystemLink
                    href="/contact"
                    className="text-link"
                    onClick={() => setAuthModalOpen(false)}
                  >
                    {en ? "Go to Contact Form" : "前往合作交流表单"}
                    <ArrowRight size={15} aria-hidden="true" />
                  </EcosystemLink>
                </div>
              )}

              <button type="submit" className="button eco-auth-submit">
                {authMode === "register"
                  ? en
                    ? "Create Account"
                    : "注册并继续"
                  : en
                    ? "Log In"
                    : "登录"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
