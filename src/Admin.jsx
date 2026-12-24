import FlowusAdmin from "./FlowusAdmin.jsx";
import React, { useState, useEffect, useRef } from "react";
import {
  ArrowRight,
  UploadSimple,
  Plus,
  ArrowLeft,
  SignOut,
  CheckCircle,
} from "@phosphor-icons/react";
import { request, Link, Body } from "./App.jsx";
const names = { research: "研究成果", insight: "观点文章", news: "中心动态" };
const blank = {
  kind: "research",
  status: "draft",
  title: "",
  subtitle: "",
  summary: "",
  body: "",
  category: "",
  format: "",
  channel: "",
  author: "",
  date: "",
  cover: "",
  attachment: "",
  sourceUrl: "",
  featured: false,
};
export default function Admin({ onUpdate }) {
  const [logged, setLogged] = useState(null),
    [data, setData] = useState(null),
    [tab, setTab] = useState(() => {
      const requested = new URLSearchParams(window.location.search).get("tab");
      return requested === "flowus"
        ? "FlowUs 同步"
        : requested === "analytics"
          ? "访问统计"
          : "内容库";
    }),
    [editor, setEditor] = useState(null),
    [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [uploads, setUploads] = useState(0),
    [inquiries, setInquiries] = useState([]),
    [analytics, setAnalytics] = useState(null),
    [kind, setKind] = useState("all");
  function handleError(e) {
    if (e.status === 401 && logged) {
      setLogged(false);
      setError("登录已过期，请重新登录。未保存的文章暂时保留在当前会话中。");
    } else setError(e.message);
  }
  async function load() {
    try {
      setData(await request("/api/admin/content"));
    } catch (e) {
      handleError(e);
    }
  }
  useEffect(() => {
    request("/api/admin/session")
      .then((x) => setLogged(x.authenticated))
      .catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    if (logged) load();
  }, [logged]);
  useEffect(() => {
    if (logged && tab === "合作意向")
      request("/api/admin/inquiries").then(setInquiries).catch(handleError);
    if (logged && tab === "访问统计")
      request("/api/admin/analytics").then(setAnalytics).catch(handleError);
  }, [tab, logged]);
  async function action(fn) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await fn();
    } catch (e) {
      handleError(e);
    } finally {
      setBusy(false);
    }
  }
  async function saveEntry(status) {
    if (uploads || busy) return;
    await action(async () => {
      const next = await request("/api/admin/entries", {
        method: "POST",
        body: JSON.stringify({
          version: data.version,
          entry: { ...editor, status },
        }),
      });
      setData(next);
      setEditor(null);
      setMessage(
        status === "published"
          ? "内容已发布，前台已更新。"
          : "草稿已保存，仅在后台可见。",
      );
      onUpdate();
    });
  }
  if (logged === null)
    return <div className="empty">{error || "正在连接内容管理后台…"}</div>;
  if (!logged)
    return (
      <div className="admin-login">
        <Link href="/" className="back-link">
          <ArrowLeft />
          返回网站
        </Link>
        <div className="login-card">
          <p className="eyebrow">CONTENT STUDIO</p>
          <h1>内容管理</h1>
          <p>北京邮电大学经济管理学院卫星互联网研究中心</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              action(async () => {
                await request("/api/admin/login", {
                  method: "POST",
                  body: JSON.stringify(Object.fromEntries(form)),
                });
                setLogged(true);
              });
            }}
          >
            <label>
              用户名
              <input
                name="username"
                autoComplete="username"
                defaultValue="admin"
                required
              />
            </label>
            <label>
              密码
              <input
                name="password"
                autoComplete="current-password"
                type="password"
                required
              />
            </label>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            {message && <p role="status">{message}</p>}
            <button className="button" disabled={busy}>
              {busy ? "正在登录…" : "登录后台"}
              <ArrowRight />
            </button>
          </form>
        </div>
      </div>
    );
  return (
    <div className="admin">
      <header className="admin-header">
        <Link href="/admin">
          <strong>研究中心</strong>
          <span>内容管理</span>
        </Link>
        <div>
          <Link href="/">查看网站</Link>
          <button
            disabled={uploads > 0}
            onClick={() =>
              action(async () => {
                await request("/api/admin/logout", {
                  method: "POST",
                  body: "{}",
                });
                setLogged(false);
                setData(null);
                setEditor(null);
              })
            }
          >
            <SignOut />
            退出登录
          </button>
        </div>
      </header>
      <div className="admin-shell">
        <aside aria-label="后台导航">
          {[
            "内容库",
            "访问统计",
            "FlowUs 同步",
            "站点信息",
            "合作意向",
            "账号安全",
          ].map((x) => (
              <button
                key={x}
                disabled={uploads > 0}
                aria-current={x === tab ? "page" : undefined}
                onClick={() => {
                  setTab(x);
                  setEditor(null);
                  setMessage("");
                  setError("");
                }}
              >
                {x}
              </button>
            ),
          )}
          <a href="/api/admin/export" download>
            导出内容备份
          </a>
        </aside>
        <main className="admin-main">
          {error && (
            <div className="notice error" role="alert">
              {error}
              {error.includes("刷新") && (
                <button
                  onClick={() =>
                    action(async () => {
                      await load();
                      setMessage(
                        "已获取最新版本。请核对当前编辑内容后再保存。",
                      );
                    })
                  }
                >
                  获取最新版本
                </button>
              )}
            </div>
          )}
          {message && (
            <div className="notice" role="status">
              <CheckCircle />
              {message}
            </div>
          )}
          {!data ? (
            <p>正在加载内容…</p>
          ) : tab === "内容库" ? (
            editor ? (
              <>
                <div className="admin-heading">
                  <button
                    className="back-link"
                    disabled={uploads > 0}
                    onClick={() => setEditor(null)}
                  >
                    <ArrowLeft />
                    内容库
                  </button>
                  <span>{editor.id ? "编辑内容" : "新建内容"}</span>
                </div>
                <form
                  className="editor"
                  onSubmit={(e) => {
                    e.preventDefault();
                    saveEntry(editor.status);
                  }}
                >
                  <div className="editor-main">
                    <Field
                      label="标题"
                      value={editor.title}
                      required
                      maxLength={180}
                      onChange={(v) => setEditor({ ...editor, title: v })}
                    />
                    <Field
                      label="副标题"
                      value={editor.subtitle}
                      maxLength={240}
                      onChange={(v) => setEditor({ ...editor, subtitle: v })}
                    />
                    <Field
                      label="摘要"
                      textarea
                      rows={3}
                      value={editor.summary}
                      maxLength={800}
                      onChange={(v) => setEditor({ ...editor, summary: v })}
                    />
                    <Field
                      label="正文"
                      textarea
                      rows={18}
                      value={editor.body}
                      maxLength={50000}
                      onChange={(v) => setEditor({ ...editor, body: v })}
                    />
                    <p className="field-help">
                      支持 Markdown
                      标题、列表、引用、表格、链接和已导入网站的图片。FlowUs
                      同步文章的正文建议在 FlowUs 中修改。
                    </p>
                    <details className="editor-preview">
                      <summary>预览正文排版</summary>
                      <h1>{editor.title || "文章标题"}</h1>
                      <Body text={editor.body} />
                    </details>
                  </div>
                  <div className="editor-side">
                    <label>
                      内容类型
                      <select
                        value={editor.kind}
                        onChange={(e) =>
                          setEditor({ ...editor, kind: e.target.value })
                        }
                      >
                        {Object.entries(names).map(([k, n]) => (
                          <option value={k} key={k}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </label>
                    <Field
                      label="分类"
                      value={editor.category}
                      maxLength={40}
                      onChange={(v) => setEditor({ ...editor, category: v })}
                    />
                    <Field
                      label={
                        editor.kind === "research" ? "成果形式" : "发布渠道"
                      }
                      value={
                        editor.kind === "research"
                          ? editor.format
                          : editor.channel
                      }
                      maxLength={40}
                      onChange={(v) =>
                        setEditor({
                          ...editor,
                          [editor.kind === "research" ? "format" : "channel"]:
                            v,
                        })
                      }
                    />
                    <Field
                      label="发布日期"
                      placeholder="2026-10-16 或 2026-10"
                      value={editor.date}
                      onChange={(v) => setEditor({ ...editor, date: v })}
                    />
                    <Field
                      label="作者"
                      value={editor.author}
                      maxLength={100}
                      onChange={(v) => setEditor({ ...editor, author: v })}
                    />
                    <Field
                      label="原文链接（HTTPS，请填写文章详情页）"
                      value={editor.sourceUrl}
                      type="url"
                      onChange={(v) => setEditor({ ...editor, sourceUrl: v })}
                    />
                    <label className="checkbox">
                      <input
                        type="checkbox"
                        checked={editor.featured}
                        onChange={(e) =>
                          setEditor({ ...editor, featured: e.target.checked })
                        }
                      />
                      首页 / 列表推荐
                    </label>
                    <Uploader
                      label="封面图片"
                      accept="image/png,image/jpeg,image/webp"
                      url={editor.cover}
                      onBusy={(v) =>
                        setUploads((n) => Math.max(0, n + (v ? 1 : -1)))
                      }
                      onChange={(url) =>
                        setEditor((x) => (x ? { ...x, cover: url } : null))
                      }
                    />
                    <Uploader
                      label="PDF 附件"
                      accept="application/pdf"
                      url={editor.attachment}
                      onBusy={(v) =>
                        setUploads((n) => Math.max(0, n + (v ? 1 : -1)))
                      }
                      onChange={(url) =>
                        setEditor((x) => (x ? { ...x, attachment: url } : null))
                      }
                    />
                    <div className="publish-actions">
                      <button
                        className="button"
                        type="button"
                        disabled={busy || uploads > 0 || !editor.title.trim()}
                        onClick={() => saveEntry("published")}
                      >
                        {busy ? "正在保存…" : "保存并发布"}
                      </button>
                      <button
                        type="button"
                        className="button secondary"
                        disabled={busy || uploads > 0}
                        onClick={() => saveEntry("draft")}
                      >
                        {editor.status === "published"
                          ? "转为草稿（下架）"
                          : "保存草稿"}
                      </button>
                      <p className="field-help">
                        草稿不会显示在公开网站。已发布内容修改后，点击保存并发布生效。
                      </p>
                    </div>
                  </div>
                </form>
              </>
            ) : (
              <>
                <div className="admin-heading">
                  <div>
                    <p className="eyebrow">CONTENT LIBRARY</p>
                    <h1>内容库</h1>
                    <p>让研究持续积累，让观点被看见。</p>
                  </div>
                  <button
                    className="button"
                    onClick={() => setEditor({ ...blank })}
                  >
                    <Plus />
                    新建内容
                  </button>
                </div>
                <div className="tabs">
                  <button
                    aria-pressed={kind === "all"}
                    onClick={() => setKind("all")}
                  >
                    全部内容
                  </button>
                  {Object.entries(names).map(([k, n]) => (
                    <button
                      key={k}
                      aria-pressed={kind === k}
                      onClick={() => setKind(k)}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <div className="admin-entries">
                  {data.entries
                    .filter((e) => kind === "all" || e.kind === kind)
                    .map((e) => (
                      <button
                        className="admin-entry"
                        key={e.id}
                        onClick={() => setEditor({ ...e })}
                      >
                        <div>
                          <span className={"status " + e.status}>
                            {e.status === "published" ? "已发布" : "草稿"}
                          </span>
                          <span className="muted">
                            {names[e.kind]} · {e.category || "未分类"}
                          </span>
                          <h3>{e.title}</h3>
                          <small>
                            {e.date || "未设置日期"}
                            {analytics?.topEntries?.find((x) => x.id === e.id)
                              ? ` · 阅读 ${analytics.topEntries.find((x) => x.id === e.id).views}`
                              : ""}
                          </small>
                        </div>
                        <ArrowRight />
                      </button>
                    ))}
                </div>
              </>
            )
          ) : tab === "访问统计" ? (
            <AnalyticsPanel
              analytics={analytics}
              busy={busy}
              onRefresh={() =>
                action(async () =>
                  setAnalytics(await request("/api/admin/analytics")),
                )
              }
              onSaveBase={(payload) =>
                action(async () => {
                  const next = await request("/api/admin/analytics/base", {
                    method: "POST",
                    body: JSON.stringify(payload),
                  });
                  setAnalytics(next);
                  setMessage("前台展示基数已更新，后台真实统计不受影响。");
                  onUpdate();
                })
              }
            />
          ) : tab === "FlowUs 同步" ? (
            <FlowusAdmin
              onUpdate={() => {
                load();
                onUpdate();
              }}
            />
          ) : tab === "站点信息" ? (
            <Settings
              data={data}
              busy={busy}
              onSave={(settings) =>
                action(async () => {
                  const next = await request("/api/admin/settings", {
                    method: "POST",
                    body: JSON.stringify({ version: data.version, settings }),
                  });
                  setData(next);
                  setMessage("站点信息已更新。");
                  onUpdate();
                })
              }
            />
          ) : tab === "合作意向" ? (
            <>
              <div className="admin-heading">
                <div>
                  <p className="eyebrow">CONVERSATIONS</p>
                  <h1>合作意向</h1>
                  <p>来自网站表单的留言，仅管理员可见。</p>
                </div>
                <button
                  className="button secondary"
                  onClick={() =>
                    action(async () =>
                      setInquiries(await request("/api/admin/inquiries")),
                    )
                  }
                >
                  刷新
                </button>
              </div>
              {!inquiries.length ? (
                <div className="empty">尚未收到合作意向。</div>
              ) : (
                inquiries.map((i) => (
                  <article className="inquiry" key={i.id}>
                    <div className="section-heading">
                      <div>
                        <h2>
                          {i.name}
                          <small>{i.organization}</small>
                        </h2>
                        <a href={`mailto:${i.email}`}>{i.email}</a>
                      </div>
                      <select
                        aria-label={`${i.name}的处理状态`}
                        value={i.status}
                        onChange={(e) =>
                          action(async () =>
                            setInquiries(
                              await request("/api/admin/inquiries", {
                                method: "POST",
                                body: JSON.stringify({
                                  id: i.id,
                                  status: e.target.value,
                                }),
                              }),
                            ),
                          )
                        }
                      >
                        {[
                          ["new", "待处理"],
                          ["read", "已查看"],
                          ["done", "已跟进"],
                        ].map(([v, n]) => (
                          <option key={v} value={v}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="metadata">
                      <span>{i.direction}</span>
                      <time>
                        {new Date(i.createdAt).toLocaleString("zh-CN")}
                      </time>
                    </div>
                    <p className="message-body">{i.message}</p>
                  </article>
                ))
              )}
            </>
          ) : (
            <>
              <div className="admin-heading">
                <div>
                  <p className="eyebrow">ACCOUNT</p>
                  <h1>账号安全</h1>
                </div>
              </div>
              <form
                className="account-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  if (f.get("password") !== f.get("confirm")) {
                    setError("两次新密码不一致。");
                    return;
                  }
                  action(async () => {
                    await request("/api/admin/password", {
                      method: "POST",
                      body: JSON.stringify({
                        current: f.get("current"),
                        password: f.get("password"),
                      }),
                    });
                    setLogged(false);
                    setData(null);
                    setMessage("密码已修改，请使用新密码登录。");
                  });
                }}
              >
                <label>
                  当前密码
                  <input
                    name="current"
                    type="password"
                    autoComplete="current-password"
                    required
                  />
                </label>
                <label>
                  新密码（至少 12 个字符）
                  <input
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    minLength={12}
                    maxLength={200}
                    required
                  />
                </label>
                <label>
                  确认新密码
                  <input
                    name="confirm"
                    type="password"
                    autoComplete="new-password"
                    minLength={12}
                    required
                  />
                </label>
                <button className="button" disabled={busy}>
                  更改密码
                </button>
              </form>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
function AnalyticsPanel({ analytics, busy, onRefresh, onSaveBase }) {
  const [siteBase, setSiteBase] = useState("0");
  const [entryBase, setEntryBase] = useState("0");
  useEffect(() => {
    if (analytics?.displayBase) {
      setSiteBase(String(analytics.displayBase.siteBase));
      setEntryBase(String(analytics.displayBase.entryBase));
    }
  }, [analytics?.displayBase?.siteBase, analytics?.displayBase?.entryBase]);
  const deviceLabels = {
    desktop: "桌面端",
    mobile: "手机",
    tablet: "平板",
  };
  const statusLabels = {
    published: "已发布",
    draft: "草稿",
    removed: "已移除",
  };
  const kindLabels = {
    research: "研究成果",
    insight: "观点洞察",
    news: "中心动态",
  };
  const recent = analytics?.daily?.slice(-14) || [];
  const maxViews = Math.max(1, ...recent.map((d) => d.views));
  return (
    <>
      <div className="admin-heading">
        <div>
          <p className="eyebrow">ANALYTICS</p>
          <h1>访问统计</h1>
          <p>
            基于匿名日哈希统计浏览量、独立访客、阅读排行、来源与设备分布，不保存明文
            IP。
          </p>
        </div>
        <div className="analytics-actions">
          <button
            className="button secondary"
            disabled={busy}
            onClick={onRefresh}
          >
            {busy ? "刷新中…" : "刷新"}
          </button>
          <a
            className="button secondary"
            href="/api/admin/analytics/export"
            download
          >
            导出统计 JSON
          </a>
        </div>
      </div>
      {!analytics ? (
        <p>正在加载统计数据…</p>
      ) : (
        <div className="analytics-wrap">
          <div className="analytics-kpis">
            {[
              ["累计浏览量（PV）", analytics.totals.views, ""],
              [
                "今日浏览 / 访客",
                `${analytics.totals.todayViews} / ${analytics.totals.todayVisitors}`,
                "PV / UV",
              ],
              [
                "近 7 天浏览 / 访客",
                `${analytics.totals.last7DaysViews} / ${analytics.totals.last7DaysVisitors}`,
                "PV / UV",
              ],
              [
                "近 30 天浏览 / 访客",
                `${analytics.totals.last30DaysViews} / ${analytics.totals.last30DaysVisitors}`,
                "PV / UV",
              ],
              ["文章阅读总量", analytics.totals.entryViews, ""],
              ["附件下载量", analytics.totals.downloads, ""],
            ].map(([label, value, hint]) => (
              <div className="analytics-kpi" key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
                {hint && <small>{hint}</small>}
              </div>
            ))}
          </div>

          <section className="analytics-section analytics-base-card">
            <h2>前台展示基数设置</h2>
            <p className="field-help">
              当前前台首页显示：<strong>{analytics.publicSiteViews}</strong>
              （真实 {analytics.totals.views} + 基数{" "}
              {analytics.displayBase.siteBase}
              ）；文章按 ID 稳定随机浮动 ±30%（设为 0 则仅显示真实值）。
            </p>
            <form
              className="analytics-base-form"
              onSubmit={(e) => {
                e.preventDefault();
                onSaveBase({
                  siteBase: Number(siteBase),
                  entryBase: Number(entryBase),
                });
              }}
            >
              <div className="analytics-base-fields">
                <label>
                  首页访问基数
                  <input
                    type="number"
                    min={0}
                    max={10000000}
                    step={1}
                    required
                    value={siteBase}
                    onChange={(e) => setSiteBase(e.target.value)}
                  />
                </label>
                <label>
                  文章平均阅读基数
                  <input
                    type="number"
                    min={0}
                    max={1000000}
                    step={1}
                    required
                    value={entryBase}
                    onChange={(e) => setEntryBase(e.target.value)}
                  />
                </label>
              </div>
              <div className="analytics-base-actions">
                <button className="button" type="submit" disabled={busy}>
                  保存基数设置
                </button>
                <button
                  className="button secondary"
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    onSaveBase({
                      siteBase: Number(siteBase),
                      entryBase: Number(entryBase),
                      reseed: true,
                    })
                  }
                >
                  重新随机文章分布
                </button>
                <button
                  className="button secondary"
                  type="button"
                  disabled={busy}
                  onClick={() => onSaveBase({ siteBase: 0, entryBase: 0 })}
                >
                  归零（仅显示真实值）
                </button>
              </div>
            </form>
          </section>

          <section className="analytics-section">
            <h2>近 14 天浏览趋势</h2>
            <div className="analytics-bars" role="list" aria-label="近 14 天浏览趋势">
              {recent.map((d) => (
                <div className="analytics-bar-col" key={d.date} role="listitem">
                  <span className="analytics-bar-val">{d.views}</span>
                  <div className="analytics-bar-track">
                    <span
                      className="analytics-bar-fill"
                      style={{
                        height: `${Math.max(d.views > 0 ? 6 : 0, Math.round((d.views / maxViews) * 100))}%`,
                      }}
                      title={`${d.date}: 浏览 ${d.views} / 访客 ${d.visitors}`}
                    />
                  </div>
                  <time>{d.date.slice(5)}</time>
                  <small>UV {d.visitors}</small>
                </div>
              ))}
            </div>
          </section>

          <section className="analytics-section">
            <h2>热门内容阅读排行</h2>
            {!analytics.topEntries.length ? (
              <p className="muted">暂无内容记录。</p>
            ) : (
              <div className="analytics-table-scroll">
                <table className="analytics-table">
                  <thead>
                    <tr>
                      <th>标题</th>
                      <th>栏目</th>
                      <th>状态</th>
                      <th>真实阅读</th>
                      <th>前台显示</th>
                      <th>下载量</th>
                      <th>最近访问</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.topEntries.slice(0, 30).map((item) => (
                      <tr key={item.id}>
                        <td>{item.title}</td>
                        <td>{kindLabels[item.kind] || "—"}</td>
                        <td>
                          <span className={"status " + item.status}>
                            {statusLabels[item.status] || item.status}
                          </span>
                        </td>
                        <td className="num">{item.views}</td>
                        <td className="num">{item.displayViews ?? item.views}</td>
                        <td className="num">{item.downloads}</td>
                        <td>
                          {item.lastViewedAt
                            ? new Date(item.lastViewedAt).toLocaleString(
                                "zh-CN",
                              )
                            : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <div className="analytics-grid">
            <BreakdownCard
              title="热门页面"
              rows={analytics.topPages.map((x) => ({
                label: x.path,
                views: x.views,
              }))}
            />
            <BreakdownCard
              title="访问来源"
              rows={analytics.referrers.map((x) => ({
                label: x.source === "direct" ? "直接访问 / 书签" : x.source,
                views: x.views,
              }))}
            />
            <BreakdownCard
              title="设备分布"
              rows={analytics.devices.map((x) => ({
                label: deviceLabels[x.name] || x.name,
                views: x.views,
              }))}
            />
            <BreakdownCard
              title="浏览器"
              rows={analytics.browsers.map((x) => ({
                label: x.name,
                views: x.views,
              }))}
            />
            <BreakdownCard
              title="操作系统"
              rows={analytics.os.map((x) => ({
                label: x.name,
                views: x.views,
              }))}
            />
          </div>
          <p className="field-help">
            统计更新时间：
            {new Date(analytics.generatedAt).toLocaleString("zh-CN")}
          </p>
        </div>
      )}
    </>
  );
}
function BreakdownCard({ title, rows }) {
  return (
    <section className="analytics-section analytics-card">
      <h3>{title}</h3>
      {!rows.length ? (
        <p className="muted">暂无数据</p>
      ) : (
        <ul className="analytics-list">
          {rows.map((r) => (
            <li key={r.label}>
              <span title={r.label}>{r.label}</span>
              <strong>{r.views}</strong>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
function Settings({ data, busy, onSave }) {
  const [s, setS] = useState(structuredClone(data.settings));
  return (
    <>
      <div className="admin-heading">
        <div>
          <p className="eyebrow">SITE SETTINGS</p>
          <h1>站点信息</h1>
          <p>调整首页文案、中心简介、研究方向和联系邮箱。</p>
        </div>
      </div>
      <form
        className="settings-form"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(s);
        }}
      >
        {[
          ["heroTitle", "首页主标题", 2],
          ["heroSubtitle", "首页副标题", 1],
          ["aboutTitle", "中心主张", 2],
          ["aboutIntro", "中心简介摘要", 3],
          ["aboutBody", "完整简介", 6],
          ["contactEmail", "公开联系邮箱（可留空）", 1],
          ["footer", "页脚文案", 1],
        ].map(([k, n, r]) => (
          <Field
            key={k}
            label={n}
            textarea={r > 1}
            rows={r}
            value={s[k]}
            type={k === "contactEmail" ? "email" : "text"}
            onChange={(v) => setS({ ...s, [k]: v })}
          />
        ))}
        <h2>研究方向</h2>
        {s.directions.map((d, i) => (
          <div className="setting-direction" key={i}>
            <span className="number">0{i + 1}</span>
            <div>
              <Field
                label="方向名称"
                value={d.title}
                required
                maxLength={50}
                onChange={(v) =>
                  setS({
                    ...s,
                    directions: s.directions.map((x, j) =>
                      i === j ? { ...x, title: v } : x,
                    ),
                  })
                }
              />
              <Field
                label="简短说明"
                value={d.description}
                maxLength={150}
                onChange={(v) =>
                  setS({
                    ...s,
                    directions: s.directions.map((x, j) =>
                      i === j ? { ...x, description: v } : x,
                    ),
                  })
                }
              />
            </div>
          </div>
        ))}
        <button className="button" disabled={busy}>
          {busy ? "正在保存…" : "保存站点信息"}
        </button>
      </form>
    </>
  );
}
function Field({ label, value, onChange, textarea = false, ...props }) {
  const Tag = textarea ? "textarea" : "input";
  return (
    <label>
      {label}
      <Tag
        {...props}
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
function Uploader({ label, accept, url, onChange, onBusy }) {
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <div className="upload-field">
      <span>{label}</span>
      {url &&
        (url.endsWith(".pdf") ? (
          <a href={url} target="_blank" rel="noreferrer">
            查看已上传 PDF
          </a>
        ) : (
          <img src={url} alt="封面预览" />
        ))}
      <label className="upload-button">
        <UploadSimple />
        {busy ? "正在上传…" : url ? "替换文件" : "选择文件"}
        <input
          type="file"
          accept={accept}
          disabled={busy}
          onChange={async (e) => {
            const file = e.target.files[0];
            if (!file) return;
            setError("");
            if (file.size > 10 * 1024 * 1024) {
              setError("文件不能超过 10 MB。");
              return;
            }
            setBusy(true);
            onBusy(true);
            try {
              const form = new FormData();
              form.append("file", file);
              const r = await request("/api/admin/upload", {
                method: "POST",
                body: form,
              });
              if (
                (accept === "application/pdf" && r.type !== "pdf") ||
                (accept !== "application/pdf" && r.type === "pdf")
              )
                throw new Error("请选择符合类型的文件。");
              if (alive.current) onChange(r.url);
            } catch (err) {
              setError(err.message);
            } finally {
              setBusy(false);
              onBusy(false);
              e.target.value = "";
            }
          }}
        />
      </label>
      {url && (
        <button type="button" onClick={() => onChange("")}>
          移除关联
        </button>
      )}
      <small>最大 10 MB</small>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
