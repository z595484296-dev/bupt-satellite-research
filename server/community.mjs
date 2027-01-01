import path from "node:path";
import { readFile, mkdir } from "node:fs/promises";
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { atomicWriteJson as writeJsonAtomic } from "./atomic-file.mjs";
import { error } from "./storage.mjs";

const COOKIE_NAME = "community_session";
const SESSION_TTL_MS = 7 * 24 * 3600 * 1000;

function parseCookies(header = "") {
  const map = {};
  for (const part of String(header).split(";")) {
    const idx = part.indexOf("=");
    if (idx < 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) map[k] = decodeURIComponent(v);
  }
  return map;
}

function publicPost(p) {
  return {
    id: p.id,
    title: p.title,
    body: p.body,
    authorId: p.authorId,
    authorNickname: p.authorNickname,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    replies: (p.replies || []).map((r) => ({
      id: r.id,
      body: r.body,
      authorNickname: r.authorNickname,
      isGuest: Boolean(r.isGuest),
      createdAt: r.createdAt,
    })),
  };
}

export function createCommunity({ dataDir }) {
  const usersFile = path.join(dataDir, "community-users.json");
  const postsFile = path.join(dataDir, "community.json");
  const sessions = new Map();
  let users = [];
  let posts = [];
  let queue = Promise.resolve();

  const runSerial = (fn) => {
    const next = queue.then(fn, fn);
    queue = next.catch(() => {});
    return next;
  };

  const readJson = async (file, fallback) => {
    try {
      return JSON.parse(await readFile(file, "utf8"));
    } catch (e) {
      if (e.code === "ENOENT") return fallback;
      throw e;
    }
  };

  async function init() {
    await mkdir(dataDir, { recursive: true });
    users = await readJson(usersFile, []);
    if (!Array.isArray(users)) users = [];
    posts = await readJson(postsFile, []);
    if (!Array.isArray(posts)) posts = [];
  }

  function makeCookie(token, expire = false) {
    const secure = process.env.COOKIE_SECURE === "true" ? "; Secure" : "";
    return `${COOKIE_NAME}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${expire ? 0 : Math.floor(SESSION_TTL_MS / 1000)}${secure}`;
  }

  function getSessionUser(req) {
    const token = parseCookies(req.headers.cookie)[COOKIE_NAME];
    if (!token) return null;
    const sess = sessions.get(token);
    if (!sess || sess.until < Date.now()) {
      sessions.delete(token);
      return null;
    }
    const user = users.find((u) => u.id === sess.userId);
    return user ? { id: user.id, nickname: user.nickname, email: user.email } : null;
  }

  async function register({ nickname, email, password }) {
    const cleanNick = String(nickname || "").trim();
    const cleanEmail = String(email || "").trim().toLowerCase();
    const pass = String(password || "");
    if (cleanNick.length < 1 || cleanNick.length > 24)
      throw error(400, "请输入 1–24 个字符的昵称。");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.length > 120)
      throw error(400, "请输入有效的邮箱地址。");
    if (pass.length < 6 || pass.length > 200)
      throw error(400, "密码长度需在 6–200 位之间。");

    return runSerial(async () => {
      if (users.some((u) => u.email === cleanEmail))
        throw error(409, "该邮箱已注册，请直接登录。");
      const salt = randomBytes(16).toString("hex");
      const hash = scryptSync(pass, salt, 64).toString("hex");
      const user = {
        id: "u_" + randomUUID().slice(0, 12),
        nickname: cleanNick,
        email: cleanEmail,
        salt,
        hash,
        createdAt: new Date().toISOString(),
      };
      users = [...users, user];
      await writeJsonAtomic(usersFile, users);
      const token = randomBytes(32).toString("hex");
      sessions.set(token, { userId: user.id, until: Date.now() + SESSION_TTL_MS });
      return {
        user: { id: user.id, nickname: user.nickname, email: user.email },
        cookie: makeCookie(token),
      };
    });
  }

  async function login({ email, password }) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    const pass = String(password || "");
    const user = users.find((u) => u.email === cleanEmail);
    if (!user || pass.length > 200) throw error(401, "邮箱或密码不正确。");
    const valid = timingSafeEqual(
      scryptSync(pass, user.salt, 64),
      Buffer.from(user.hash, "hex"),
    );
    if (!valid) throw error(401, "邮箱或密码不正确。");
    const token = randomBytes(32).toString("hex");
    sessions.set(token, { userId: user.id, until: Date.now() + SESSION_TTL_MS });
    return {
      user: { id: user.id, nickname: user.nickname, email: user.email },
      cookie: makeCookie(token),
    };
  }

  function logout(req) {
    const token = parseCookies(req.headers.cookie)[COOKIE_NAME];
    if (token) sessions.delete(token);
    return makeCookie("", true);
  }

  function listPosts({ query = "", sort = "latest_reply" } = {}) {
    const q = String(query || "").trim().toLowerCase();
    let result = posts.map(publicPost);
    if (q) {
      result = result.filter((p) =>
        [p.title, p.body, p.authorNickname, ...p.replies.map((r) => r.body)]
          .join(" ")
          .toLowerCase()
          .includes(q),
      );
    }
    if (sort === "newest") {
      result.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } else if (sort === "most_replies") {
      result.sort(
        (a, b) =>
          b.replies.length - a.replies.length ||
          b.updatedAt.localeCompare(a.updatedAt),
      );
    } else {
      result.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    }
    return result;
  }

  async function createPost(user, { title, body }) {
    if (!user) throw error(401, "请先注册并登录后再发起讨论。");
    const cleanTitle = String(title || "").trim();
    const cleanBody = String(body || "").trim();
    if (cleanTitle.length < 2 || cleanTitle.length > 120)
      throw error(400, "标题长度需在 2–120 个字符之间。");
    if (cleanBody.length < 2 || cleanBody.length > 5000)
      throw error(400, "正文长度需在 2–5000 个字符之间。");
    const now = new Date().toISOString();
    return runSerial(async () => {
      const post = {
        id: "p_" + randomUUID().slice(0, 12),
        title: cleanTitle,
        body: cleanBody,
        authorId: user.id,
        authorNickname: user.nickname,
        createdAt: now,
        updatedAt: now,
        replies: [],
      };
      posts = [post, ...posts];
      await writeJsonAtomic(postsFile, posts);
      return publicPost(post);
    });
  }

  async function addReply(postId, user, { body, nickname }) {
    const cleanBody = String(body || "").trim();
    if (cleanBody.length < 1 || cleanBody.length > 2000)
      throw error(400, "评论长度需在 1–2000 个字符之间。");
    const displayNick = user
      ? user.nickname
      : String(nickname || "").trim().slice(0, 24) || "访客";
    const now = new Date().toISOString();
    return runSerial(async () => {
      const target = posts.find((p) => p.id === postId);
      if (!target) throw error(404, "该讨论不存在或已删除。");
      const reply = {
        id: "r_" + randomUUID().slice(0, 12),
        body: cleanBody,
        authorId: user?.id || null,
        authorNickname: displayNick,
        isGuest: !user,
        createdAt: now,
      };
      target.replies = [...(target.replies || []), reply];
      target.updatedAt = now;
      await writeJsonAtomic(postsFile, posts);
      return publicPost(target);
    });
  }

  async function deletePost(postId, user) {
    if (!user) throw error(401, "请先登录。");
    return runSerial(async () => {
      const target = posts.find((p) => p.id === postId);
      if (!target) throw error(404, "讨论不存在。");
      if (target.authorId !== user.id) throw error(403, "只能删除自己发起的讨论。");
      posts = posts.filter((p) => p.id !== postId);
      await writeJsonAtomic(postsFile, posts);
      return { ok: true };
    });
  }

  return {
    init,
    getSessionUser,
    register,
    login,
    logout,
    listPosts,
    createPost,
    addReply,
    deletePost,
  };
}
