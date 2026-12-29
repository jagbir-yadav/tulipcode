/*
 * tulipcode — manual reset + auto reset toolbar.
 *
 * Both paths run the same internal routine owned by reset-engine.js:
 * rotate the Cloudflare WARP identity, scrub local usage-limit records,
 * restart the app, then auto-continue the chats that hit the wall.
 */
(function () {
  if (window.__TULIPCODE_TOOLBAR_LOADED__) return;
  window.__TULIPCODE_TOOLBAR_LOADED__ = true;

  const LS_AUTO = "ui_toolbar_auto";
  const LS_LAST_RESET = "ui_toolbar_last_reset";
  const RESET_COOLDOWN_MS = 3 * 60 * 1000;
  const BOOT_GRACE_MS = 15000;
  const BAR_HEIGHT = 40;

  const bootedAt = Date.now();
  let lastResetAt = Number(localStorage.getItem(LS_LAST_RESET) || 0);
  let autoRotate = localStorage.getItem(LS_AUTO) !== "false";
  let busy = false;
  let busyLabel = "";

  // The desktop preload exposes the bridge under window.electron.arcode;
  // keep a flat fallback so isolated test harnesses still work.
  const bridge = (window.electron && window.electron.arcode) || window.electron || {};
  const hasIPC = typeof bridge.rotateWarp === "function";

  const style = document.createElement("style");
  style.id = "ui-toolbar-styles";
  style.textContent = `
    #ui-bar {
      position:fixed; left:12px; bottom:4px; z-index:30; max-width:calc(100vw - 24px);
      display:flex; align-items:center; gap:0; box-sizing:border-box; height:33px;
      border:1px solid var(--kit-border-base,#7776); border-radius:10px;
      color:var(--kit-text-base,#eee); background:var(--kit-bg-layer-01,#191a1d);
      box-shadow:inset 0 1px 0 #ffffff09,0 2px 5px #0001;
      font:500 12px/1.2 "Segoe UI",sans-serif; user-select:none; -webkit-app-region:no-drag;
    }
    #ui-bar > div {display:flex;align-items:center;min-width:0}
    #ui-bar .tc-network-pill-group::before {content:"";width:1px;height:15px;background:var(--kit-border-base,#7776)}
    #ui-bar button {
      display:flex;align-items:center;justify-content:center;gap:7px;background:transparent;
      color:inherit;font:inherit;white-space:nowrap;border:0;border-radius:8px;cursor:pointer;
      margin:2px;padding:0 10px;height:27px;transition:background .15s;-webkit-app-region:no-drag;
    }
    #ui-bar button:hover:not(:disabled){background:color-mix(in srgb,currentColor 8%,transparent)}
    #ui-bar button:focus-visible{outline:2px solid currentColor;outline-offset:-2px}
    #ui-bar button:disabled{opacity:.65;cursor:default}
    #ui-bar .tc-reset-icon{width:15px;height:15px;opacity:.85}
    #ui-bar .tc-network-switch{display:flex;align-items:center;gap:5px;font-size:11px;font-weight:600;min-width:25px}
    #ui-bar .tc-network-thumb{width:6px;height:6px;background:currentColor;border-radius:50%;opacity:.5}
    #ui-bar [aria-pressed=true] .tc-network-thumb{background:#49c58e;opacity:1;box-shadow:0 0 0 3px #49c58e1a}
    @media(prefers-reduced-motion:no-preference){
      #ui-bar [aria-busy=true] .tc-reset-icon{animation:tc-network-spin .95s linear infinite}
      @keyframes tc-network-spin{to{transform:rotate(360deg)}}
    }
    #ui-toast {
      position: fixed; bottom: 52px; left: 50%;
      transform: translateX(-50%) translateY(20px);
      background:var(--kit-bg-layer-02,#191a1d);color:var(--kit-text-base,#eee);border:1px solid var(--kit-border-base,#7776);
      padding: 9px 16px; border-radius: 8px;
      font-size: 12.5px; font-weight: 500;
      box-shadow: 0 8px 24px rgba(0, 0, 0, .25);
      z-index: 1000000; opacity: 0; pointer-events: none;
      transition: all .25s cubic-bezier(.16, 1, .3, 1);
      max-width: 70vw; text-align: center;
    }
    #ui-toast.show { transform: translateX(-50%) translateY(0); opacity: 1; }
  `;
  document.head.appendChild(style);

  function mount() {
    if (document.getElementById("ui-bar")) return;

    const toast = document.createElement("div");
    toast.id = "ui-toast";
    toast.setAttribute("role","status");
    document.body.appendChild(toast);
    let toastTimer = null;
    function showToast(msg, duration = 3500) {
      toast.textContent = msg;
      toast.classList.add("show");
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove("show"), duration);
    }

    const bar = document.createElement("div");
    bar.id = "ui-bar";
    bar.innerHTML = `
      <div class="tc-reset-group" id="ui-reset-group" data-tone="protected" data-slot="arcode-reset-pill">
        <button type="button" class="tc-reset-main" id="ui-btn-reset" title="Reset usage limit">
          <svg class="tc-reset-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2 6M20 5v6h-6"/></svg>
          <span id="ui-reset-label">Reset limit</span>
        </button>
      </div>
      <div class="tc-network-pill-group" id="ui-auto-group" data-enabled="${autoRotate ? "true" : "false"}">
        <button type="button" class="tc-network-main" id="ui-chk-auto" aria-pressed="${autoRotate ? "true" : "false"}" title="Reset automatically the moment the limit is hit">
          <span>Auto-rotate</span>
          <span class="tc-network-switch" aria-hidden="true"><span class="tc-network-thumb"></span><span id="tc-auto-state"></span></span>
        </button>
      </div>
    `;
    document.body.appendChild(bar);

    const resetBtn = document.getElementById("ui-btn-reset");
    const resetLabel = document.getElementById("ui-reset-label");
    const autoBtn = document.getElementById("ui-chk-auto");

    function render() {
      resetBtn.setAttribute("aria-busy",String(busy));
      document.getElementById("tc-auto-state").textContent = autoRotate ? "On" : "Off";
      resetBtn.disabled = busy || !hasIPC;
      autoBtn.disabled = !hasIPC || typeof bridge.setAuto !== "function";
      resetLabel.textContent = busy && busyLabel ? busyLabel : "Reset limit";
      autoBtn.setAttribute("aria-pressed", autoRotate ? "true" : "false");
      document.getElementById("ui-auto-group").dataset.enabled = autoRotate ? "true" : "false";
    }
    function setBusy(on, label = "") {
      busy = on;
      busyLabel = label;
      render();
    }

    function adjustLayout() {
      const root = document.getElementById("root");
      if (root) {
        root.style.height = `calc(100dvh - ${BAR_HEIGHT}px)`;
        root.style.marginBottom = `${BAR_HEIGHT}px`;
      }
    }
    adjustLayout();
    window.addEventListener("resize", adjustLayout);

    function clearLocalLocks() {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i);
        if (!key) continue;
        const k = key.toLowerCase();
        if (k.includes("limit") || k.includes("upsell") || k.includes("quota") || k === "free-limit" || k === "go-upsell") {
          localStorage.removeItem(key);
        }
      }
    }

    function failToast(reason, mode) {
      const r = String(reason || "");
      let hint;
      if (/in progress/i.test(r)) {
        hint = "A reset is already running — give it a few seconds.";
      } else if (/ip_unchanged|identity|burnt|unchanged/i.test(r)) {
        hint = mode === "auto"
          ? "The connection didn't refresh — retrying in a minute."
          : "The network didn't refresh — press Reset limit again.";
      } else if (/not found/i.test(r)) {
        hint = "The connection client is missing — reinstall tulipcode to repair it.";
      } else {
        hint = "Check your internet connection, then try again.";
      }
      showToast("Reset failed. " + hint, 10000);
      if (reason) console.warn("[toolbar] reset failed:", reason);
    }

    let autoRetries = 0;
    function scheduleRetry(mode, reason) {
      if (mode !== "auto" || autoRetries >= 2) return;
      if (/in progress/i.test(String(reason || ""))) return;
      if (!/ip_unchanged|identity|burnt|unchanged|not found/i.test(String(reason || ""))) return;
      autoRetries += 1;
      setTimeout(() => { runFlow("auto", true); }, 45000);
    }

    async function runFlow(mode, isRetry = false) {
      if (busy || !hasIPC) return;
      if (mode === "auto" && !autoRotate) return;
      if (mode === "auto" && !isRetry && Date.now() - lastResetAt < RESET_COOLDOWN_MS) return;
      if (!isRetry) autoRetries = 0;

      lastResetAt = Date.now();
      localStorage.setItem(LS_LAST_RESET, String(lastResetAt));

      setBusy(true, "Resetting…");
      showToast(mode === "auto" ? "Limit detected — resetting…" : "Resetting…", 6000);

      try {
        clearLocalLocks();

        let res = { ok: true };
        if (hasIPC) res = await bridge.rotateWarp();

        if (!res || res.ok === false) {
          setBusy(false);
          failToast(res && res.error, mode);
          scheduleRetry(mode, res && res.error);
          return;
        }

        showToast("Clearing limits…", 4000);
        setBusy(true, "Cleaning…");
        if (hasIPC && bridge.cleanLimits) {
          try { await bridge.cleanLimits(); } catch {}
        }
        clearLocalLocks();

        setBusy(true, "Restarting…");
        showToast(mode === "auto" ? "Cleared — restarting…" : "Restarting…", 4000);
        if (hasIPC && bridge.restartApp) {
          await bridge.restartApp();
        } else if (hasIPC && bridge.reloadWindow) {
          await bridge.reloadWindow();
        } else {
          location.reload();
        }
      } catch (err) {
        const reason = err && err.message ? err.message : String(err);
        setBusy(false);
        failToast(reason, mode);
        scheduleRetry(mode, reason);
      } finally {
        setTimeout(() => { if (busy) setBusy(false); }, 2500);
      }
    }

    const LIMIT_PHRASES = [
      "you've used today's free messages",
      "you\u2019ve used today\u2019s free messages",
      "free usage exceeded",
      "free limit reached",
      "free usage limit",
      "usage limit reached",
      "subscribe to opencode go",
      "opencode go to keep going",
      "free models work in opencode",
      "your free messages reset at",
      "freeusagelimiterror",
      "provider.free-limit",
      "go-upsell",
    ];
    const SHORT_TEXT_MAX = 320;
    const CONFIRM_DELAY_MS = 1800;

    function hasLimitText(text) {
      if (!text) return false;
      const t = text.toLowerCase();
      return LIMIT_PHRASES.some((p) => t.includes(p));
    }

    function noticeIn(root) {
      if (!root || root.nodeType !== 1) return null;
      const stack = [root];
      let steps = 0;
      while (stack.length && steps < 1500) {
        const el = stack.pop();
        steps++;
        if (el.offsetParent === null) continue;
        const txt = (el.innerText || "").trim();
        if (txt && txt.length <= SHORT_TEXT_MAX && hasLimitText(txt)) {
          let deeper = false;
          for (const child of el.children) {
            const ct = (child.innerText || "").trim();
            if (ct && ct.length <= SHORT_TEXT_MAX && hasLimitText(ct)) { deeper = true; break; }
          }
          if (!deeper) return el;
        }
        for (const child of el.children) stack.push(child);
      }
      return null;
    }

    let candidate = null;
    let confirmTimer = null;
    function consider(el) {
      if (!el || !autoRotate || busy) return;
      if (Date.now() - bootedAt < BOOT_GRACE_MS) return;
      if (Date.now() - lastResetAt < RESET_COOLDOWN_MS) return;
      if (!el.closest("main") && !el.closest('[role="dialog"],[role="alert"]')) return;
      if (el.closest('[data-testid*="usage" i],[data-testid*="settings" i],[class*="usage" i],[class*="settings" i]')) return;
      const text = (el.innerText || "").trim();
      if (!text || text.length > SHORT_TEXT_MAX || !hasLimitText(text)) return;
      if (candidate && candidate.el === el && candidate.text === text) return;
      candidate = { el, text };
      if (confirmTimer) clearTimeout(confirmTimer);
      confirmTimer = setTimeout(() => {
        if (!candidate) return;
        const node = candidate.el;
        const seen = candidate.text;
        if (!node.isConnected || node.offsetParent === null) return;
        const now = (node.innerText || "").trim();
        if (now !== seen || !hasLimitText(now)) return;
        if (!autoRotate || busy) return;
        if (Date.now() - lastResetAt < RESET_COOLDOWN_MS) return;
        runFlow("auto");
      }, CONFIRM_DELAY_MS);
    }

    const observer = new MutationObserver((records) => {
      if (!autoRotate || busy) return;
      let elementAdds = 0;
      for (const r of records) if (r.type === "childList") elementAdds += r.addedNodes.length;
      if (elementAdds > 15) return;
      for (const r of records) {
        if (r.type === "characterData") {
          const el = r.target && r.target.parentElement;
          const txt = el ? (el.innerText || "").trim() : "";
          if (el && txt && txt.length <= SHORT_TEXT_MAX && hasLimitText(txt)) { consider(el); return; }
          continue;
        }
        for (const n of r.addedNodes) {
          if (n.nodeType !== 1) continue;
          const el = noticeIn(n);
          if (el) { consider(el); return; }
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });

    resetBtn.addEventListener("click", () => runFlow("manual"));
    autoBtn.addEventListener("click", () => {
      if (autoBtn.disabled) return;
      autoRotate = !autoRotate;
      localStorage.setItem(LS_AUTO, autoRotate ? "true" : "false");
      if (hasIPC && bridge.setAuto) bridge.setAuto(autoRotate).catch(() => {});
      render();
    });

    render();
    if (hasIPC && bridge.setAuto) bridge.setAuto(autoRotate).catch(() => {});
    console.log("[toolbar] ready");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount, { once: true });
  } else {
    mount();
  }
})();
