import { useLayoutEffect, useEffect, useRef, useSyncExternalStore } from "react";
import { gsap } from "./vendor/gsap/index.js";
import { ScrollTrigger } from "./vendor/gsap/ScrollTrigger.js";

gsap.registerPlugin(ScrollTrigger);

const SOFT = "expo.out";
export const reduceMotion = () =>
  typeof matchMedia === "function" &&
  matchMedia("(prefers-reduced-motion: reduce)").matches;
function subscribeMotion(onChange) {
  const media = matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}
export function useReducedMotion() {
  return useSyncExternalStore(subscribeMotion, reduceMotion, () => true);
}

let lastKey = null;

/* 只在首次直达首页时播放文字开场，卫星图始终静止。 */
function playIntro(hero) {
  const chars = hero.querySelectorAll(".hero-char");
  const bits = hero.querySelectorAll("[data-intro-item]");
  const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
  tl.fromTo(
    chars,
    { autoAlpha: 0, y: 10 },
    { autoAlpha: 1, y: 0, duration: 0.52, stagger: 0.024, clearProps: "opacity,visibility,transform" },
    0,
  ).fromTo(
    bits,
    { autoAlpha: 0, y: 8 },
    { autoAlpha: 1, y: 0, duration: 0.45, stagger: 0.05, clearProps: "opacity,visibility,transform" },
    0.18,
  );
  return tl;
}

/* 同组内容共用触发点。clamp 让靠近文末的触发点始终落在可滚动范围内。 */
const START = "clamp(top 93%)";
function setupReveals(root) {
  if (document.documentElement.scrollHeight <= innerHeight) return;
  const groups = new Map();
  for (const el of root.querySelectorAll("[data-reveal]")) {
    const trigger = el.closest("[data-reveal-group]") || el;
    if (!groups.has(trigger)) groups.set(trigger, []);
    groups.get(trigger).push(el);
  }
  const focusEvents = new AbortController();
  for (const [trigger, elements] of groups) {
    // 首屏及恢复滚动位置后已越过阈值的内容直接显示，无需再滚动一个像素。
    if (trigger.getBoundingClientRect().top <= innerHeight * 0.93) continue;
    // 等待入场时只设透明度，屏外的按钮与链接仍可通过 Tab 到达。
    gsap.set(elements, { opacity: 0, y: 18 });
    const rules = elements.filter((el) => el.hasAttribute("data-rule"));
    if (rules.length) gsap.set(rules, { "--rule": 0 });
    const entrance = gsap.timeline({ paused: true });
    entrance.to(elements, {
      autoAlpha: 1, y: 0, duration: 0.65, stagger: 0.06, ease: SOFT,
      overwrite: true, clearProps: "opacity,visibility,transform",
    });
    if (rules.length) entrance.to(rules, { "--rule": 1, duration: 0.5, ease: SOFT }, 0);
    ScrollTrigger.create({
      trigger,
      start: START,
      once: true,
      onEnter: () => entrance.play(),
      onRefresh: () => {
        // 筛选缩短列表后，文末内容可能已经进入视口，而滚动位置仍为 0。
        if (entrance.paused() && trigger.getBoundingClientRect().top <= innerHeight * 0.93) {
          entrance.progress(1);
        }
      },
    });
    trigger.addEventListener("focusin", () => entrance.progress(1), { once: true, signal: focusEvents.signal });
  }
  return () => focusEvents.abort();
}

export function usePageMotion(scopeRef, key, ready) {
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    const root = scopeRef.current;
    if (!ready || !root) return;
    if (reduced) {
      lastKey = key;
      return;
    }
    let intro;
    const ctx = gsap.context(() => {
      const hero = root.querySelector("[data-intro]");
      if (hero && lastKey === null) {
        intro = playIntro(hero);
      } else if (lastKey !== null && lastKey !== key) {
        gsap.fromTo(root, { opacity: 0.7 }, { opacity: 1, duration: 0.25, clearProps: "opacity" });
      }
      lastKey = key;
      return setupReveals(root);
    }, root);
    const refresh = () => ScrollTrigger.refresh();
    const frame = requestAnimationFrame(refresh);
    addEventListener("load", refresh);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("load", refresh);
      if (intro && intro.progress() < 0.1) lastKey = null;
      ctx.revert();
    };
  }, [scopeRef, key, ready, reduced]);
}

/* 只让本次新增的结果进场，连续筛选时保留仍在显示的行的动画进度。 */
export function useListMotion(listRef, signature) {
  const previous = useRef(null);
  const reduced = useReducedMotion();
  useLayoutEffect(() => () => {
    if (previous.current?.size) gsap.killTweensOf([...previous.current]);
    previous.current = null;
  }, []);
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const items = new Set(list.querySelectorAll("[data-key]"));
    const prior = previous.current;
    previous.current = items;
    if (!prior) return;
    const removed = [...prior].filter((el) => !items.has(el));
    if (removed.length) gsap.killTweensOf(removed);
    const fresh = [...items].filter((el) => !prior.has(el));
    if (reduced && items.size) {
      gsap.killTweensOf([...items]);
      gsap.set([...items], { clearProps: "opacity,visibility,transform" });
    } else if (fresh.length) {
      gsap.fromTo(fresh.slice(0, 14), { autoAlpha: 0, y: 12 }, {
        autoAlpha: 1, y: 0, duration: 0.38, stagger: 0.03, ease: SOFT,
        overwrite: true, clearProps: "opacity,visibility,transform",
      });
    }
    const frame = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => cancelAnimationFrame(frame);
  }, [listRef, signature, reduced]);
}

export function useTabMotion({ listRef, indicatorRef, panelRef, selected, heightBefore }) {
  const previous = useRef(null);
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    const list = listRef.current, indicator = indicatorRef.current, panel = panelRef.current;
    const tab = list?.querySelector('[aria-selected="true"]');
    if (!tab || !indicator || !panel) return;
    const changed = previous.current !== null && previous.current !== selected;
    previous.current = selected;
    let target;
    function place(animate) {
      const to = { x: tab.offsetLeft, y: tab.offsetTop, width: tab.offsetWidth, height: tab.offsetHeight };
      // ResizeObserver 初次通知或字体加载后位置未变时，让正在滑动的指示条继续。
      if (target && Object.keys(to).every((key) => to[key] === target[key])) return;
      target = to;
      if (animate && !reduced) {
        gsap.to(indicator, { ...to, duration: 0.36, ease: SOFT, overwrite: true });
      } else {
        gsap.set(indicator, { ...to, overwrite: true });
      }
      indicator.dataset.ready = "true";
    }
    place(changed);
    const parts = [...panel.querySelectorAll(".direction-panel, .direction-cards, .direction-empty")];
    if (changed && !reduced) {
      const from = heightBefore.current, to = panel.offsetHeight;
      if (from && Math.abs(from - to) > 2) {
        gsap.fromTo(panel, { height: from, overflow: "hidden" }, {
          height: to, duration: 0.32, ease: SOFT, overwrite: true, clearProps: "height,overflow",
          onComplete: () => ScrollTrigger.refresh(),
        });
      }
      parts.forEach((el) => {
        const end = { autoAlpha: 1, y: 0, duration: 0.32, ease: SOFT, overwrite: true, clearProps: "opacity,visibility,transform" };
        if (el.style.opacity) gsap.to(el, end);
        else gsap.fromTo(el, { autoAlpha: 0, y: 8 }, end);
      });
    } else if (reduced && parts.length) {
      gsap.set(parts, { clearProps: "opacity,visibility,transform" });
    }
    const ro = new ResizeObserver(() => place(false));
    ro.observe(list);
    list.querySelectorAll('[role="tab"]').forEach((el) => ro.observe(el));
    return () => {
      ro.disconnect();
      gsap.killTweensOf([indicator, panel, ...parts]);
      // choose() 已记录中断瞬间的高度。先释放固定高度，下次才能量到新内容的自然高度。
      panel.style.removeProperty("height");
      panel.style.removeProperty("overflow");
    };
  }, [selected, reduced, listRef, indicatorRef, panelRef, heightBefore]);
}

export function pop(el) {
  if (!el || reduceMotion()) return;
  return gsap.fromTo(el, { scale: 0.85 }, { scale: 1, duration: 0.22, ease: SOFT, overwrite: true, clearProps: "transform" });
}
export function nudge(el) {
  if (!el || reduceMotion()) return;
  return gsap.fromTo(el, { x: -3 }, { x: 0, duration: 0.2, ease: SOFT, overwrite: true, clearProps: "transform" });
}
export function settle(els) {
  if (!els?.length || reduceMotion()) return;
  return gsap.fromTo(els, { autoAlpha: 0, y: 8 }, {
    autoAlpha: 1, y: 0, duration: 0.32, stagger: 0.04, ease: SOFT,
    overwrite: true, clearProps: "opacity,visibility,transform",
  });
}

/* 阅读进度与返回顶部（不依赖动效开关，减少动态效果时同样可用） */
export function useReadingProgress(barRef, articleRef) {
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const bar = barRef.current, article = articleRef.current;
      if (!bar || !article) return;
      const rect = article.getBoundingClientRect();
      const total = rect.height - innerHeight + 64;
      const p = total > 0 ? Math.min(1, Math.max(0, (64 - rect.top) / total)) : 1;
      bar.style.transform = `scaleX(${p})`;
      bar.parentElement.dataset.visible = scrollY > 120 ? "true" : "false";
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    const ro = new ResizeObserver(onScroll);
    if (articleRef.current) ro.observe(articleRef.current);
    update();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(frame);
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
    };
  }, []);
}
