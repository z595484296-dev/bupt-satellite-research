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
  communityEnabled,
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
  const [authBusy, setAuthBusy] = useState(false);
  const [authForm, setAuthForm] = useState({
    nickname: "",
    email: "",
    password: "",
  });
  const [currentUser, setCurrentUser] = useState(null);
  const [posts, setPosts] = useState([]);
  const [communityLoading, setCommunityLoading] = useState(false);
  const [communityQuery, setCommunityQuery] = useState("");
  const [communitySort, setCommunitySort] = useState("latest_reply");
  const [composerOpen, setComposerOpen] = useState(false);
  const [postForm, setPostForm] = useState({ title: "", body: "" });
  const [postError, setPostError] = useState("");
  const [postBusy, setPostBusy] = useState(false);
  const [activePostId, setActivePostId] = useState(null);
  const [replyForm, setReplyForm] = useState({ nickname: "", body: "" });
  const [replyError, setReplyError] = useState("");
  const [replyBusy, setReplyBusy] = useState(false);

  const loadCommunity = async (q = communityQuery, sort = communitySort) => {
    setCommunityLoading(true);
    try {
      const [meRes, postsRes] = await Promise.all([
        fetch("/api/community/auth/me"),
        fetch(
          `/api/community/posts?q=${encodeURIComponent(q)}&sort=${encodeURIComponent(sort)}`,
        ),
      ]);
      if (meRes.ok) {
        const meJson = await meRes.json();
        setCurrentUser(meJson.user || null);
      }
      if (postsRes.ok) {
        const postsJson = await postsRes.json();
        setPosts(Array.isArray(postsJson.posts) ? postsJson.posts : []);
      }
    } catch {
      // ignore transient network errors
    } finally {
      setCommunityLoading(false);
    }
  };

  useEffect(() => {
    if (tab === "community") loadCommunity();
  }, [tab, communitySort]);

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

  const handleStartDiscussion = () => {
    if (currentUser) {
      setComposerOpen(true);
      setPostError("");
    } else {
      openAuthModal("register");
    }
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthNotice("");
    try {
      const endpoint =
        authMode === "register"
          ? "/api/community/auth/register"
          : "/api/community/auth/login";
      const payload =
        authMode === "register"
          ? authForm
          : { email: authForm.email, password: authForm.password };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || (en ? "Request failed." : "操作失败，请稍后重试。"));
      setCurrentUser(json.user);
      setAuthModalOpen(false);
      setAuthForm({ nickname: "", email: "", password: "" });
      setComposerOpen(true);
    } catch (err) {
      setAuthNotice(err.message);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/community/auth/logout", { method: "POST" }).catch(() => {});
    setCurrentUser(null);
    setComposerOpen(false);
  };

  const handleCreatePost = async (e) => {
    e.preventDefault();
    setPostBusy(true);
    setPostError("");
    try {
      const res = await fetch("/api/community/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(postForm),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || (en ? "Failed to post." : "发布失败。"));
      setPosts((prev) => [json.post, ...prev]);
      setPostForm({ title: "", body: "" });
      setComposerOpen(false);
      setActivePostId(json.post.id);
    } catch (err) {
      setPostError(err.message);
    } finally {
      setPostBusy(false);
    }
  };

  const handleAddReply = async (e, postId) => {
    e.preventDefault();
    setReplyBusy(true);
    setReplyError("");
    try {
      const res = await fetch(`/api/community/posts/${postId}/replies`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(replyForm),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || (en ? "Failed to reply." : "评论失败。"));
      setPosts((prev) => prev.map((p) => (p.id === postId ? json.post : p)));
      setReplyForm({ nickname: "", body: "" });
    } catch (err) {
      setReplyError(err.message);
    } finally {
      setReplyBusy(false);
    }
  };

  const handleDeletePost = async (postId) => {
    const res = await fetch(`/api/community/posts/${postId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      if (activePostId === postId) setActivePostId(null);
    }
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
          communityEnabled && ["community", ChatCircleText, en ? "Community" : "互动交流"],
        ].filter(Boolean).map(([id, Icon, label]) => (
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

      {communityEnabled && tab === "community" && (
        <section id="community" className="eco-community-section" aria-label={en ? "Community discussion" : "互动交流"}>
          <div className="eco-community-bar">
            <button
              type="button"
              className="button"
              onClick={handleStartDiscussion}
            >
              <UserCircle size={18} aria-hidden="true" />
              {en ? "Start a Discussion" : "发起讨论"}
            </button>
            <p className="eco-community-hint">
              {en
                ? "Starting a discussion requires registration and login. Commenting does not require an account."
                : "发起讨论需注册并登录，评论无需注册。"}
            </p>
            <div className="eco-community-user">
              {currentUser ? (
                <>
                  <span>{currentUser.nickname}</span>
                  <button
                    type="button"
                    className="reset-filters"
                    onClick={handleLogout}
                  >
                    {en ? "Log out" : "退出"}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="reset-filters"
                  onClick={() => openAuthModal("login")}
                >
                  {en ? "Log In" : "登录"}
                </button>
              )}
            </div>
          </div>

          {composerOpen && currentUser && (
            <form className="eco-composer" onSubmit={handleCreatePost}>
              <input
                type="text"
                required
                maxLength={120}
                placeholder={en ? "Discussion title" : "讨论标题"}
                value={postForm.title}
                onChange={(e) =>
                  setPostForm({ ...postForm, title: e.target.value })
                }
              />
              <textarea
                required
                rows={4}
                maxLength={5000}
                placeholder={
                  en
                    ? "Share your question or thoughts…"
                    : "写下你想讨论的问题或观点……"
                }
                value={postForm.body}
                onChange={(e) =>
                  setPostForm({ ...postForm, body: e.target.value })
                }
              />
              {postError && <p className="eco-inline-error">{postError}</p>}
              <div className="eco-composer-actions">
                <button
                  type="button"
                  className="button secondary"
                  onClick={() => setComposerOpen(false)}
                >
                  {en ? "Cancel" : "取消"}
                </button>
                <button type="submit" className="button" disabled={postBusy}>
                  {postBusy
                    ? en
                      ? "Posting…"
                      : "发布中…"
                    : en
                      ? "Post"
                      : "发布"}
                </button>
              </div>
            </form>
          )}

          <div className="eco-community-tools">
            <label className="eco-search">
              <MagnifyingGlass size={17} aria-hidden="true" />
              <input
                type="search"
                value={communityQuery}
                onChange={(e) => setCommunityQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") loadCommunity(communityQuery, communitySort);
                }}
                placeholder={en ? "Search discussions…" : "搜索讨论……"}
              />
            </label>
            <select
              className="eco-sort"
              value={communitySort}
              onChange={(e) => setCommunitySort(e.target.value)}
              aria-label={en ? "Sort discussions" : "排序方式"}
            >
              <option value="latest_reply">{en ? "Latest Reply" : "最新回复"}</option>
              <option value="newest">{en ? "Newest" : "最新发布"}</option>
              <option value="most_replies">{en ? "Most Replies" : "最多讨论"}</option>
            </select>
          </div>

          {communityLoading && posts.length === 0 ? (
            <div className="eco-empty-card">
              <p>{en ? "Loading discussions…" : "正在加载讨论……"}</p>
            </div>
          ) : posts.length === 0 ? (
            <div className="eco-empty-card">
              <h3>{en ? "No discussions yet" : "还没有讨论"}</h3>
              <p>
                {en
                  ? "Be the first to start a conversation on satellite internet."
                  : "点击上方「发起讨论」，发布第一个卫星互联网话题。"}
              </p>
            </div>
          ) : (
            <ol className="eco-post-list">
              {posts.map((post) => {
                const expanded = activePostId === post.id;
                return (
                  <li key={post.id} className="eco-post-card">
                    <div className="eco-post-head">
                      <div>
                        <h3>
                          <button
                            type="button"
                            className="eco-post-title-btn"
                            onClick={() => {
                              setActivePostId(expanded ? null : post.id);
                              setReplyError("");
                            }}
                          >
                            {post.title}
                          </button>
                        </h3>
                        <p className="eco-post-meta">
                          <span>{post.authorNickname}</span>
                          <span>
                            {post.createdAt.slice(0, 16).replace("T", " ")}
                          </span>
                          <span>
                            {en
                              ? `${post.replies.length} replies`
                              : `${post.replies.length} 条评论`}
                          </span>
                        </p>
                      </div>
                      {currentUser?.id === post.authorId && (
                        <button
                          type="button"
                          className="reset-filters"
                          onClick={() => handleDeletePost(post.id)}
                        >
                          {en ? "Delete" : "删除"}
                        </button>
                      )}
                    </div>
                    <p className="eco-post-body">{post.body}</p>

                    <button
                      type="button"
                      className="eco-reply-toggle"
                      onClick={() => {
                        setActivePostId(expanded ? null : post.id);
                        setReplyError("");
                      }}
                    >
                      <ChatCircleText size={15} aria-hidden="true" />
                      {expanded
                        ? en
                          ? "Hide replies"
                          : "收起评论"
                        : en
                          ? `Reply (${post.replies.length})`
                          : `评论 / 回复 (${post.replies.length})`}
                    </button>

                    {expanded && (
                      <div className="eco-replies-box">
                        {post.replies.length > 0 && (
                          <ol className="eco-reply-list">
                            {post.replies.map((r, idx) => (
                              <li key={r.id} className="eco-reply-item">
                                <div className="eco-reply-meta">
                                  <strong>{r.authorNickname}</strong>
                                  <span>#{idx + 1}</span>
                                  <span>
                                    {r.createdAt.slice(0, 16).replace("T", " ")}
                                  </span>
                                </div>
                                <p>{r.body}</p>
                              </li>
                            ))}
                          </ol>
                        )}
                        <form
                          className="eco-reply-form"
                          onSubmit={(e) => handleAddReply(e, post.id)}
                        >
                          {!currentUser && (
                            <input
                              type="text"
                              maxLength={24}
                              placeholder={
                                en
                                  ? "Nickname (optional, defaults to Guest)"
                                  : "昵称（选填，默认“访客”）"
                              }
                              value={replyForm.nickname}
                              onChange={(e) =>
                                setReplyForm({
                                  ...replyForm,
                                  nickname: e.target.value,
                                })
                              }
                            />
                          )}
                          <textarea
                            required
                            rows={2}
                            maxLength={2000}
                            placeholder={
                              en
                                ? "Write a comment (no account required)…"
                                : "写下评论（无需注册）……"
                            }
                            value={replyForm.body}
                            onChange={(e) =>
                              setReplyForm({
                                ...replyForm,
                                body: e.target.value,
                              })
                            }
                          />
                          {replyError && (
                            <p className="eco-inline-error">{replyError}</p>
                          )}
                          <button
                            type="submit"
                            className="button secondary"
                            disabled={replyBusy}
                          >
                            {replyBusy
                              ? en
                                ? "Sending…"
                                : "发送中…"
                              : en
                                ? "Post Comment"
                                : "发表评论"}
                          </button>
                        </form>
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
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
                <p className="eco-inline-error" role="alert">
                  {authNotice}
                </p>
              )}

              <button
                type="submit"
                className="button eco-auth-submit"
                disabled={authBusy}
              >
                {authBusy
                  ? en
                    ? "Submitting…"
                    : "提交中…"
                  : authMode === "register"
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
