// tulipcode — integrated WARP rotation engine.
//
// Ported from the upstream OpenCode-build limit-reset engine. Path lookups
// follow the tulipcode runtime layout (CLI under <app>/resources,
// opencode-local.db / opencode-local.log).
import { app as g, ipcMain as ee } from "electron";
import { randomUUID as ie } from "node:crypto";
import { existsSync as ae, mkdirSync as oe, readFileSync as y, renameSync as x, rmSync as S, writeFileSync as C } from "node:fs";
import { statSync as _arcStat, openSync as _arcOpen, readSync as _arcRead, closeSync as _arcClose } from "node:fs";
import { homedir as se, tmpdir as w } from "node:os";
import T from "node:path";
import { DatabaseSync as ce } from "node:sqlite";
import { spawn as _arcSpawn, execSync as _execSync } from "node:child_process";
import * as _arcOs from "node:os";
import * as _arcHttp from "node:http";
import * as _arcNet from "node:net";
import * as _arcDns from "node:dns";

// ============================================================
// OpenCode Infinite — integrated WARP rotation engine
// ============================================================
let _arcRotating = false;

function _arcStateFile() {
  return T.join(g.getPath("userData"), "infinite-state.json");
}
function _arcReadState() {
  try { return JSON.parse(y(_arcStateFile(), "utf8")); } catch { return {}; }
}
function _arcWriteState(s) {
  try {
    oe(T.dirname(_arcStateFile()), { recursive: true });
    C(_arcStateFile(), JSON.stringify(s, null, 2), "utf8");
  } catch {}
}
function _arcConfigHome() { return process.env.XDG_CONFIG_HOME || T.join(se(), ".config"); }
function _arcStateHome() { return process.env.XDG_STATE_HOME || T.join(se(), ".local", "state"); }
function _arcDataHome() { return process.env.XDG_DATA_HOME || T.join(se(), ".local", "share"); }
function _arcServiceStateFile() { return T.join(_arcStateHome(), "opencode", "service.json"); }
function _arcNorm64(ip) {
  if (!ip) return "";
  let s = String(ip).trim().toLowerCase();
  if (!s.includes(":")) return "";
  s = s.split("%")[0];
  if (s.includes(".")) {
    const idx = s.lastIndexOf(":");
    const v4 = s.slice(idx + 1).split(".");
    if (v4.length === 4) {
      const hi = ((Number(v4[0]) << 8) | Number(v4[1])).toString(16);
      const lo = ((Number(v4[2]) << 8) | Number(v4[3])).toString(16);
      s = s.slice(0, idx + 1) + hi + ":" + lo;
    }
  }
  const halves = s.split("::");
  let groups;
  if (halves.length === 2) {
    const left = halves[0] ? halves[0].split(":") : [];
    const right = halves[1] ? halves[1].split(":") : [];
    const missing = Math.max(0, 8 - left.length - right.length);
    groups = [...left, ...Array(missing).fill("0"), ...right];
  } else {
    groups = s.split(":");
  }
  groups = groups.map((g) => g.replace(/^0+/, "") || "0");
  return groups.slice(0, 4).join(":");
}
function _arcKey(ip) {
  const v6 = _arcNorm64(ip);
  if (v6) return v6;
  const s = String(ip || "").trim();
  return s ? s.toLowerCase() : "";
}

// ---------------------------------------------------------------------------
// Egress lane: every provider request is dialled from the WARP tunnel's own
// IPv6 address, through a loopback CONNECT proxy. That is what makes a key
// rotation produce a genuinely different free-tier bucket: the /64 changes,
// not just the shared IPv4 the OS would otherwise pick.
// ---------------------------------------------------------------------------
let _arcV6 = "";
let _arcV6At = 0;
function _arcWarpV6(force) {
  const now = Date.now();
  if (!force && _arcV6 && now - _arcV6At < 1500) return _arcV6;
  let best = "";
  try {
    const ifs = _arcOs.networkInterfaces();
    for (const name of Object.keys(ifs)) {
      const low = name.toLowerCase();
      const warpName = low.includes("cloudflare") || low.includes("warp");
      for (const a of ifs[name] || []) {
        if (a.internal) continue;
        const fam = String(a.family);
        if (fam !== "IPv6" && fam !== "6") continue;
        const addr = String(a.address || "").split("%")[0];
        if (!addr) continue;
        if (addr.toLowerCase().startsWith("2606:4700:110") || warpName) { best = addr; break; }
      }
      if (best) break;
    }
  } catch {}
  _arcV6 = best;
  _arcV6At = now;
  return best;
}
let _arcWarpLane = { at: 0, proxy: false, port: 0 };
function _arcWarpLaneInfo(bin, force) {
  const now = Date.now();
  if (!force && now - _arcWarpLane.at < 5000) return _arcWarpLane;
  let out = "";
  if (bin) out = _arcOutput(bin, "settings", 8000);
  const proxy = /Mode:\s*[^\r\n]*proxy/i.test(out) || /WarpProxy/i.test(out);
  let port = 0;
  const m = /WarpProxy[^\r\n]*port\s*(\d+)/i.exec(out);
  if (m) port = Number(m[1]) || 0;
  if (proxy && !port) port = 40000;
  _arcWarpLane = { at: now, proxy, port };
  return _arcWarpLane;
}
function _arcWarpProxyConnect(port, host, targetPort, timeoutMs = 12000) {
  return new Promise((resolve, reject) => {
    let sock;
    try { sock = _arcNet.connect({ host: "127.0.0.1", port }); } catch (e) { reject(e); return; }
    let done = false;
    let buf = Buffer.alloc(0);
    const timer = setTimeout(() => finish(new Error("warp proxy timeout")), timeoutMs);
    function finish(err, value) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      sock.removeListener("data", onData);
      if (err) {
        sock.removeListener("error", onError);
        sock.removeListener("close", onClose);
        try { sock.destroy(); } catch {}
        reject(err);
        return;
      }
      // Keep a drain listener on the handed-off socket: a peer reset after
      // CONNECT is normal and must never surface as an uncaught exception
      // before the caller attaches its own pipe handlers.
      sock.removeListener("error", onError);
      sock.removeListener("close", onClose);
      sock.on("error", () => { try { sock.destroy(); } catch {} });
      resolve(value);
    }
    function onError(err) { finish(err || new Error("warp proxy error")); }
    function onClose() { finish(new Error("warp proxy closed")); }
    function onData(chunk) {
      buf = Buffer.concat([buf, chunk]);
      if (buf.length > 32768) { finish(new Error("warp proxy header overflow")); return; }
      const idx = buf.indexOf("\r\n\r\n");
      if (idx < 0) return;
      const head = buf.slice(0, idx).toString("latin1");
      if (!/^HTTP\/1\.[01]\s+2\d\d\b/.test(head)) { finish(new Error("warp proxy refused CONNECT")); return; }
      const rest = buf.slice(idx + 4);
      if (rest.length) { try { sock.unshift(rest); } catch {} }
      sock.setNoDelay(true);
      sock.setKeepAlive(true, 30000);
      finish(null, sock);
    }
    sock.on("data", onData);
    sock.once("error", onError);
    sock.once("close", onClose);
    sock.once("connect", () => {
      const hostText = String(host).includes(":") ? "[" + host + "]" : String(host);
      sock.write("CONNECT " + hostText + ":" + targetPort + " HTTP/1.1\r\nHost: " + hostText + ":" + targetPort + "\r\nProxy-Connection: keep-alive\r\n\r\n");
    });
  });
}
let _arcProxySrv = null;
let _arcProxyPort = 0;
let _arcProxyStarting = false;
const _arcProxyKeys = ["HTTPS_PROXY", "https_proxy", "HTTP_PROXY", "http_proxy", "ALL_PROXY", "all_proxy"];
// Loopback ports this process owns: the fixed bridge lanes plus whichever
// port we actually bound. A loopback URL on any other port belongs to the
// user (Clash, mitmproxy, corp proxy) and is never cleared or overwritten.
const _arcOwnedPorts = new Set([31987, 31988, 31989]);
const _arcLoopbackHosts = ["127.0.0.1", "localhost", "::1"];
let _arcEnvBackup = null;
function _arcLoopbackProxyRe(value) {
  const m = /^https?:\/\/(?:127\.0\.0\.1|localhost|\[::1\]):(\d+)\/?$/i.exec(String(value || "").trim());
  return !!(m && _arcOwnedPorts.has(Number(m[1])));
}
function _arcNoProxyList(value) {
  return String(value || "").split(",").map((s) => s.trim()).filter(Boolean);
}
function _arcNoProxyMerged(value) {
  const list = _arcNoProxyList(value);
  for (const h of _arcLoopbackHosts) {
    if (!list.some((v) => v.toLowerCase() === h)) list.push(h);
  }
  return list.join(",");
}
function _arcProxyLive() {
  return !!(_arcProxySrv && _arcProxyPort > 0 && _arcProxySrv.listening);
}
function _arcApplyProxyEnv() {
  if (!_arcProxyLive()) {
    _arcClearProxyEnv();
    return false;
  }
  const url = "http://127.0.0.1:" + _arcProxyPort;
  if (!_arcEnvBackup) _arcEnvBackup = {};
  const remember = (k) => {
    if (k in _arcEnvBackup) return;
    _arcEnvBackup[k] = Object.prototype.hasOwnProperty.call(process.env, k)
      ? { had: true, value: process.env[k] }
      : { had: false };
  };
  for (const k of _arcProxyKeys) {
    remember(k);
    process.env[k] = url;
  }
  for (const k of ["NO_PROXY", "no_proxy"]) {
    remember(k);
    process.env[k] = _arcNoProxyMerged(process.env[k]);
  }
  return true;
}
function _arcClearProxyEnv() {
  const backup = _arcEnvBackup;
  _arcEnvBackup = null;
  if (backup) {
    for (const [k, prev] of Object.entries(backup)) {
      if (prev && prev.had) process.env[k] = prev.value;
      else delete process.env[k];
    }
  }
  // Also drop stale values from a previous run that pointed at our ports.
  for (const k of _arcProxyKeys) {
    if (_arcLoopbackProxyRe(process.env[k])) delete process.env[k];
  }
  for (const k of ["NO_PROXY", "no_proxy"]) {
    if (process.env[k] === "127.0.0.1,localhost,::1") delete process.env[k];
  }
}
function _arcTcpConnect(opts, timeoutMs = 12000) {
  return new Promise((resolve, reject) => {
    let sock;
    try { sock = _arcNet.connect(opts); } catch (e) { reject(e); return; }
    let done = false;
    const finish = (fn, val) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      fn(val);
    };
    const timer = setTimeout(() => {
      try { sock.destroy(); } catch {}
      finish(reject, Object.assign(new Error("connect timeout"), { code: "ETIMEDOUT" }));
    }, timeoutMs);
    sock.setNoDelay(true);
    sock.setKeepAlive(true, 30000);
    sock.once("connect", () => finish(resolve, sock));
    sock.once("error", (err) => finish(reject, err));
  });
}
function _arcDial(host, port) {
  // Prefer the WARP egress lane: its local HTTP proxy in WarpProxy/MASQUE mode,
  // otherwise the tunnel's IPv6 source. Fall back to a normal dial on failure
  // so a request never dies just because the lane is between rotations.
  return new Promise((resolve, reject) => {
    const direct = () => _arcTcpConnect({ host, port }).then(resolve, reject);
    const bin = _arcWarpCli();
    const lane = _arcWarpLaneInfo(bin, false);
    if (lane.proxy && lane.port > 0) {
      _arcWarpProxyConnect(lane.port, host, port)
        .then(resolve, () => { _arcWarpLaneInfo(bin, true); direct(); });
      return;
    }
    const v6 = _arcWarpV6(false);
    if (!v6) { direct(); return; }
    _arcDns.lookup(host, { family: 6 }, (err, addr) => {
      if (err || !addr) { direct(); return; }
      _arcTcpConnect({ host: addr, port, family: 6, localAddress: v6 })
        .then(resolve, () => direct());
    });
  });
}
function _arcStartEgressProxy() {
  if (_arcProxySrv) { _arcApplyProxyEnv(); return _arcProxyPort; }
  if (_arcProxyStarting) return _arcProxyPort;
  _arcProxyStarting = true;
  const srv = _arcHttp.createServer((req, res) => {
    // Plain HTTP through the bridge (NO_PROXY bypassed via absolute-form):
    // dial the target directly and pipe the bytes instead of 405.
    let done = false;
    const end = () => { if (!done) { done = true; try { res.destroy(); } catch {} } };
    res.on("error", end);
    req.on("error", end);
    let u = null;
    try { u = new URL(String(req.url || "")); } catch {}
    if (!u || (u.protocol !== "http:" && u.protocol !== "https:")) {
      try { res.writeHead(400, { "content-type": "text/plain" }); res.end("bad proxy request"); } catch {}
      return;
    }
    const port = Number(u.port) || (u.protocol === "https:" ? 443 : 80);
    _arcDial(u.hostname, port).then((up) => {
      if (done) { try { up.destroy(); } catch {}; return; }
      up.on("error", end);
      up.on("close", end);
      const path = (u.pathname || "/") + (u.search || "");
      const lines = [req.method + " " + path + " HTTP/1.1"];
      const raw = req.rawHeaders || [];
      for (let i = 0; i < raw.length; i += 2) {
        const k = raw[i], v = raw[i + 1];
        if (/^(proxy-connection|connection|keep-alive)$/i.test(k)) continue;
        lines.push(k + ": " + v);
      }
      lines.push("Connection: close", "", "");
      try { up.write(lines.join("\r\n")); } catch { end(); return; }
      req.pipe(up);
      up.pipe(res);
    }).catch(end);
  });
  srv.on("connect", (req, client, head) => {
    const m = /^\[?([^\]\s]+)\]?:(\d+)$/.exec(String(req.url || ""));
    if (!m) { try { client.destroy(); } catch {}; return; }
    const host = m[1];
    const port = Number(m[2]) || 443;
    let closed = false;
    const drop = () => { if (closed) return; closed = true; try { client.destroy(); } catch {} };
    client.on("error", drop);
    (async () => {
      let up = null;
      try { up = await _arcDial(host, port); }
      catch { drop(); return; }
      if (closed) { try { up.destroy(); } catch {}; return; }
      try {
        client.write("HTTP/1.1 200 Connection Established\r\nProxy-Agent: tulipcode\r\n\r\n");
        if (head && head.length) up.write(head);
        up.pipe(client);
        client.pipe(up);
        up.on("error", drop);
        up.on("close", drop);
        client.on("close", drop);
      } catch { drop(); }
    })();
  });
  // Permanent no-op handler keeps a late server error from becoming an
  // unhandled 'error' event; listen errors are still caught by onError below.
  srv.on("error", () => {});
  srv.on("close", () => {
    if (_arcProxySrv === srv) {
      _arcProxySrv = null;
      _arcProxyPort = 0;
      _arcClearProxyEnv();
      _arcServiceJson();
    }
  });
  // The listener is address-family agnostic: each CONNECT dial re-reads the
  // WARP IPv6 source, so it binds once and never closes on a lane change.
  const ports = [31987, 31988, 31989, 0];
  const listenNext = (i) => {
    if (i >= ports.length) { _arcProxyStarting = false; return; }
    const onError = () => {
      srv.removeListener("error", onError);
      setImmediate(() => listenNext(i + 1));
    };
    srv.once("error", onError);
    try {
      srv.listen(ports[i], "127.0.0.1", () => {
        srv.removeListener("error", onError);
        _arcProxyStarting = false;
        _arcProxySrv = srv;
        _arcProxyPort = srv.address().port;
        _arcOwnedPorts.add(_arcProxyPort);
        _arcApplyProxyEnv();
        _arcServiceJson();
      });
    } catch {
      srv.removeListener("error", onError);
      setImmediate(() => listenNext(i + 1));
    }
  };
  listenNext(0);
  return _arcProxyPort;
}
function _arcRestartEgressProxy() {
  _arcApplyProxyEnv();
  if (_arcProxyLive()) return _arcProxyPort;
  return _arcStartEgressProxy();
}

// ---------------------------------------------------------------------------
// Auto-continue: after a reset/restart, pick the chats that hit the wall and
// ask the CLI to continue them. No window focus, no synthetic keystrokes.
// ---------------------------------------------------------------------------
function _arcResumeFile() { return T.join(g.getPath("userData"), "tulipcode-resume.json"); }
function _arcSaveResume(sessions) {
  try { C(_arcResumeFile(), JSON.stringify({ at: Date.now(), sessions }), "utf8"); } catch {}
}
function _arcCliPath() {
  try {
    const names = process.platform === "win32"
      ? ["opencode-cli.exe", "opencode.exe"]
      : ["opencode-cli", "opencode"];
    const dirs = [
      T.join(g.getAppPath(), "resources"),
      ...(process.resourcesPath ? [process.resourcesPath] : []),
    ];
    for (const dir of dirs) for (const name of names) {
      const cli = T.join(dir, name);
      if (ae(cli)) return cli;
    }
    return null;
  } catch { return null; }
}
function _arcAutoResume() {
  let data = null;
  try { data = JSON.parse(y(_arcResumeFile(), "utf8")); } catch { return; }
  if (!data || !Array.isArray(data.sessions) || !data.sessions.length) return;
  if (Date.now() - Number(data.at || 0) > 15 * 60 * 1000) { try { S(_arcResumeFile(), { force: true }); } catch {}; return; }
  const cli = _arcCliPath();
  if (!cli) return;
  let home = "";
  try { home = g.getPath("home"); } catch {}
  let launched = 0;
  let total = 0;
  for (const sess of data.sessions.slice(0, 3)) {
    if (!sess || !sess.id) continue;
    total++;
    try {
      const cwd = sess.directory && ae(sess.directory) ? sess.directory : home;
      const child = _arcSpawn(cli, ["run", "--session", sess.id, "continue"], {
        cwd: cwd || undefined,
        detached: true,
        stdio: "ignore",
        windowsHide: true,
        env: process.env,
      });
      child.on("error", () => {});
      child.unref();
      launched++;
    } catch {}
  }
  // Only clear the queue once every requested continue actually launched;
  // a transient spawn failure keeps the queue for the next startup pass.
  if (launched > 0 && launched === total) {
    try { S(_arcResumeFile(), { force: true }); } catch {}
  }
}


function _arcAutoRestart() {
  // Same ending as the manual button: relaunch the app so the UI drops the
  // wall, then the startup resume pass continues the queued chats.
  if (process.env.OPENCODE_DESKTOP_TEST_ROOT) return;
  if (_arcRestarting) return;
  const _st = _arcReadState();
  if (Date.now() - Number(_st.lastAutoRestartAt || 0) < 120000) return;
  _arcRestarting = true;
  try { _st.lastAutoRestartAt = Date.now(); _arcWriteState(_st); } catch {}
  setTimeout(() => {
    _arcShutdownProxy();
    try { g.relaunch(); } catch {}
    try { g.quit(); } catch {}
  }, 1500);
}
let _arcRestarting = false;
function _arcShutdownProxy() {
  try { if (_arcKeepTimer) { clearInterval(_arcKeepTimer); _arcKeepTimer = null; } } catch {}
  try { if (_arcGuardTimer) { clearInterval(_arcGuardTimer); _arcGuardTimer = null; } } catch {}
  try { if (_arcAutoRetryTimer) { clearTimeout(_arcAutoRetryTimer); _arcAutoRetryTimer = null; } } catch {}
  try {
    if (_arcProxySrv) {
      const srv = _arcProxySrv;
      _arcProxySrv = null;
      _arcProxyPort = 0;
      try { srv.close(); } catch {}
    }
  } catch {}
  try { _arcClearProxyEnv(); } catch {}
  try { _arcServiceJson(); } catch {}
}

function _arcCoreDbPath() {
  const base = _arcDataHome();
  const local = T.join(base, "opencode", "opencode-local.db");
  if (ae(local)) return local;
  return T.join(base, "opencode", "opencode.db");
}
function _arcStuckRescue() {
  try {
    const dbPath = _arcCoreDbPath();
    if (!ae(dbPath)) return;
    const db = new ce(dbPath);
    try {
      const cutoff = Date.now() - 6 * 60 * 60 * 1000;
      const rows = db.prepare(
        "SELECT DISTINCT m.session_id AS sid FROM session_message AS m " +
        "JOIN session_v2 AS s ON s.id = m.session_id " +
        "WHERE s.time_archived IS NULL AND m.time_created >= ? " +
        "AND json_extract(m.data, '$.finish') = 'error' " +
        "AND (m.data LIKE '%FreeUsageLimitError%' OR m.data LIKE '%provider.free-limit%')"
      ).all(cutoff);
      const out = [];
      for (const r of rows) {
        let newest = null;
        try {
          newest = db.prepare(
            "SELECT json_extract(data, '$.finish') AS f FROM session_message WHERE session_id = ? ORDER BY time_created DESC LIMIT 1"
          ).get(r.sid);
        } catch {}
        if (!newest || newest.f !== "error") continue;
        let dir = "";
        try {
          const s = db.prepare("SELECT directory FROM session_v2 WHERE id = ?").get(r.sid);
          if (s && s.directory) dir = String(s.directory);
        } catch {}
        out.push({ id: String(r.sid), directory: dir });
      }
      if (out.length) _arcSaveResume(out);
    } finally {
      try { db.close(); } catch {}
    }
  } catch {}
}
function _arcWarpCli() {
  const env = process.env;
  if (process.platform !== "win32") {
    for (const p of ["/usr/bin/warp-cli", "/usr/local/bin/warp-cli", "/snap/bin/warp-cli", "/opt/cloudflare-warp/bin/warp-cli"]) {
      try { if (ae(p)) return p; } catch {}
    }
    return null;
  }
  const cands = [
    T.join(env.ProgramFiles || "C:\\Program Files", "Cloudflare", "Cloudflare WARP", "warp-cli.exe"),
    T.join(env["ProgramFiles(x86)"] || "C:\\Program Files (x86)", "Cloudflare", "Cloudflare WARP", "warp-cli.exe"),
    T.join(env.LOCALAPPDATA || "", "Cloudflare", "Cloudflare WARP", "warp-cli.exe"),
  ];
  for (const c of cands) {
    try { if (ae(c)) return c; } catch {}
  }
  try {
    const out = _execSync("where warp-cli.exe", { encoding: "utf8", timeout: 5000, windowsHide: true });
    const first = out.split(/\r?\n/).map((x) => x.trim()).filter(Boolean)[0];
    if (first) return first;
  } catch {}
  return null;
}
function _arcRun(bin, args, timeout = 20000) {
  try {
    _execSync(`"${bin}" --accept-tos ${args}`, { stdio: "ignore", timeout, windowsHide: true });
    return true;
  } catch { return false; }
}
function _arcOutput(bin, args, timeout = 10000) {
  try {
    return _execSync(`"${bin}" --accept-tos ${args}`, { encoding: "utf8", timeout, windowsHide: true });
  } catch (e) {
    return e && e.stdout ? String(e.stdout) : "";
  }
}
// Newer clients only accept the enum spelling "WireGuard"; older ones only
// accept lowercase "wireguard". Both are tried while disconnected.
function _arcEnsureWireGuard(bin) {
  const lane = _arcWarpLaneInfo(bin, true);
  if (lane.proxy && lane.port > 0) return true;
  const active = (s) => /WARP tunnel protocol:\s*WireGuard/i.test(String(s || ""));
  if (active(_arcOutput(bin, "settings"))) return true;
  // Only touch the protocol while disconnected so a live tunnel is never
  // dropped, and never rewrite the user's operating mode (tunnel/proxy).
  const wasUp = /Connected/i.test(_arcOutput(bin, "status", 8000)) && !/Disconnected/i.test(_arcOutput(bin, "status", 8000));
  if (wasUp) _arcRun(bin, "disconnect", 10000);
  if (!_arcRun(bin, "tunnel protocol set WireGuard", 10000)) {
    _arcRun(bin, "tunnel protocol set wireguard", 10000);
  }
  if (wasUp) _arcRun(bin, "connect", 15000);
  return active(_arcOutput(bin, "settings"));
}
function _arcSleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}
function _arcProxyGet(proxyPort, host, targetPort, reqPath, timeout) {
  return new Promise((resolve) => {
    let sock = null;
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (sock) { try { sock.destroy(); } catch {} }
      resolve(value);
    };
    const timer = setTimeout(() => finish(null), timeout);
    try { sock = _arcNet.connect({ host: "127.0.0.1", port: proxyPort }); } catch { finish(null); return; }
    let raw = Buffer.alloc(0);
    sock.on("data", (chunk) => {
      raw = Buffer.concat([raw, chunk]);
      if (raw.length > 262144) { finish(null); return; }
      const sep = raw.indexOf("\r\n\r\n");
      if (sep < 0) return;
      const head = raw.slice(0, sep).toString("latin1");
      let body = raw.slice(sep + 4);
      if (/^transfer-encoding:\s*chunked/im.test(head)) {
        const out = [];
        let off = 0;
        for (;;) {
          const lineEnd = body.indexOf("\r\n", off);
          if (lineEnd < 0) return;
          const size = parseInt(body.slice(off, lineEnd).toString("latin1").split(";")[0], 16);
          if (!Number.isFinite(size)) return;
          if (size === 0) { finish(Buffer.concat(out).toString("utf8")); return; }
          if (body.length < lineEnd + 2 + size + 2) return;
          out.push(body.slice(lineEnd + 2, lineEnd + 2 + size));
          off = lineEnd + 2 + size + 2;
        }
      }
      const cl = /^content-length:\s*(\d+)/im.exec(head);
      if (cl && body.length < Number(cl[1])) return;
      finish(body.toString("utf8"));
    });
    sock.on("error", () => finish(null));
    sock.on("timeout", () => finish(null));
    sock.setTimeout(timeout);
    sock.on("connect", () => {
      // WarpProxy accepts absolute-form HTTP GET on port 80 directly; CONNECT
      // to a plain port is not routed and just stalls until timeout.
      const hostText = String(host).includes(":") ? "[" + host + "]" : String(host);
      const target = "http://" + hostText + (targetPort === 80 ? "" : ":" + targetPort) + reqPath;
      sock.write("GET " + target + " HTTP/1.1\r\nHost: " + hostText + "\r\nUser-Agent: tulipcode-Engine\r\nCache-Control: no-cache\r\nConnection: close\r\n\r\n");
    });
  });
}
async function _arcEgressTrace(timeout = 6000) {
  const targets = [
    { proxy: true, host: "cloudflare.com", port: 443, path: "/cdn-cgi/trace" },
    { proxy: false, host: "cloudflare.com", port: 443, path: "/cdn-cgi/trace" },
    { proxy: false, host: "1.1.1.1", port: 443, path: "/cdn-cgi/trace" },
  ];
  const parse = (txt) => {
    const s = String(txt || "");
    const ipm = s.match(/^ip=(.+)$/m);
    if (!ipm) return null;
    const wm = s.match(/^warp=(.+)$/m);
    return { ip: ipm[1].trim(), warp: wm ? wm[1].trim().toLowerCase() : "" };
  };
  const lane = _arcWarpLaneInfo(_arcWarpCli(), false);
  if (lane.proxy && lane.port > 0) {
    const txt = await _arcProxyGet(lane.port, "cloudflare.com", 80, "/cdn-cgi/trace", Math.min(timeout, 5000));
    const parsed = parse(txt);
    if (parsed && parsed.ip) return parsed;
  }
  let https = null;
  try { https = await import("node:https"); } catch { return { ip: "", warp: "" }; }
  for (const t of targets) {
    if (t.proxy) continue;
    const url = "https://" + t.host + t.path;
    const result = await new Promise((resolve) => {
      let settled = false;
      const settle = (v) => { if (!settled) { settled = true; resolve(v); } };
      const req = https.get(url, { timeout, headers: { "cache-control": "no-cache" } }, (r) => {
        let d = "";
        r.on("data", (c) => (d += c));
        r.on("end", () => settle(parse(d)));
        // A reset mid-body emits on the response stream, not the request.
        r.on("error", () => settle(null));
        r.on("aborted", () => settle(null));
      });
      req.on("error", () => settle(null));
      req.on("timeout", () => { req.destroy(); settle(null); });
    });
    if (result) return result;
  }
  return { ip: "", warp: "" };
}
async function _arcEgressIp(timeout = 6000) {
  return (await _arcEgressTrace(timeout)).ip;
}
function _arcPauseKeeper() {
  if (!process.env.LOCALAPPDATA) return null;
  const pauseFile = T.join(process.env.LOCALAPPDATA || "", "opencode-unlimited", "keeper.pause");
  try {
    oe(T.dirname(pauseFile), { recursive: true });
    C(pauseFile, JSON.stringify({ until: Math.floor(Date.now() / 1000) + 300, reason: "desktop-toolbar", pid: process.pid }), "utf8");
    return pauseFile;
  } catch { return null; }
}
function _arcResumeKeeper(pauseFile) {
  if (!pauseFile) return;
  try { S(pauseFile, { force: true }); } catch {}
}
let _arcRotatePromise = null;
function _arcRotateWarp() {
  if (_arcRotatePromise) return _arcRotatePromise;
  _arcRotating = true;
  _arcRotatePromise = _arcRotateWarpInner()
    .catch((e) => ({ ok: false, error: e && e.message ? e.message : String(e) }))
    .finally(() => {
      _arcRotating = false;
      _arcRotatePromise = null;
    });
  return _arcRotatePromise;
}
async function _arcRotateWarpInner() {
  const bin = _arcWarpCli();
  if (!bin) return { ok: false, error: "warp-cli.exe not found" };

  const state = _arcReadState();
  state.blacklist = Array.isArray(state.blacklist) ? state.blacklist.filter(Boolean).slice(-200) : [];
  state.hops = Number(state.hops || 0);

  const pauseFile = _arcPauseKeeper();
  let baseline = await _arcEgressTrace(8000);
  try {
    let status = "";
    try {
      status = _execSync(`"${bin}" --accept-tos status`, { encoding: "utf8", timeout: 10000, windowsHide: true });
    } catch {}
    if (!/Connected/i.test(status) || /Disconnected/i.test(status)) {
      _arcRun(bin, "connect", 15000);
      for (let i = 0; i < 8; i++) {
        await _arcSleep(1500);
        try {
          status = _execSync(`"${bin}" --accept-tos status`, { encoding: "utf8", timeout: 8000, windowsHide: true });
        } catch {}
        if (/Connected/i.test(status) && !/Disconnected/i.test(status)) break;
      }
    }
    _arcEnsureWireGuard(bin);
    _arcRun(bin, "connect", 15000);

    // Only traffic that actually leaves through WARP (warp=on) counts. While
    // WARP is reconnecting, the trace can briefly show the ISP address; that
    // must never be mistaken for a new identity.
    const warpOn = (t) => !!t && /^(on|plus)$/i.test(String(t.warp || ""));
    if (!baseline.ip || !warpOn(baseline)) {
      for (let i = 0; i < 10; i++) {
        await _arcSleep(1400);
        const t = await _arcEgressTrace(5000);
        if (t.ip && warpOn(t)) { baseline = t; break; }
      }
    }
    const oldIp = baseline.ip || "";
    const oldKey = _arcKey(oldIp);
    const avoid = new Set(state.blacklist.map(_arcKey).filter(Boolean));
    if (oldKey) avoid.add(oldKey);

    const accept = (t) => {
      if (!t || !t.ip || !warpOn(t)) return false;
      const key = _arcKey(t.ip);
      if (!key) return false;
      if (oldKey && key === oldKey) return false;
      if (oldIp && t.ip === oldIp) return false;
      return true;
    };
    const success = (t) => {
      const key = _arcKey(t.ip);
      state.hops += 1;
      state.current = t.ip;
      state.lastHop = Date.now();
      state.blacklist = [...state.blacklist, oldKey || key].filter(Boolean).slice(-200);
      _arcWriteState(state);
      return { ok: true, oldIp, newIp: t.ip, hops: state.hops };
    };
    const pollNewExit = async (rounds) => {
      for (let i = 0; i < rounds; i++) {
        await _arcSleep(1200);
        const t = await _arcEgressTrace(5000);
        if (accept(t)) return t;
      }
      return null;
    };

    // Primary hop: rotate tunnel keys on the current registration. This is
    // the fast path on current warp-cli builds — the tunnel reconnects with a
    // fresh IPv6 /64, and the trace changes within a few seconds.
    for (let attempt = 0; attempt < 3; attempt++) {
      _arcEnsureWireGuard(bin);
      _arcRun(bin, "tunnel rotate-keys", 15000);
      _arcRun(bin, "connect", 15000);
      const hit = await pollNewExit(14);
      if (hit) return success(hit);
      // Reconnect between attempts in case the tunnel stayed on the old edge.
      _arcRun(bin, "disconnect", 10000);
      await _arcSleep(700);
      _arcRun(bin, "connect", 15000);
    }

    // Second path: renew the WARP registration so Cloudflare assigns a fresh
    // device identity and exit address. This is slower and needs a full
    // reconnect, so it runs only when key rotation did not move the exit.
    for (let attempt = 0; attempt < 2; attempt++) {
      _arcRun(bin, "disconnect", 10000);
      _arcRun(bin, "registration delete", 15000);
      await _arcSleep(900);
      let created = _arcRun(bin, "registration new", 30000);
      if (!created) created = _arcRun(bin, "register", 30000);
      if (!created) { await _arcSleep(1200); continue; }
      _arcEnsureWireGuard(bin);
      _arcRun(bin, "connect", 15000);
      const hit = await pollNewExit(14);
      if (hit) return success(hit);
    }

    // A failed rotation must leave WARP connected rather than stranding the
    // CLI without a route.
    _arcEnsureWireGuard(bin);
    _arcRun(bin, "connect", 15000);
    const after = await _arcEgressTrace(5000);
    return { ok: false, oldIp, newIp: after.ip || "", error: "ip_unchanged: network identity could not be changed" };
  } finally {
    _arcResumeKeeper(pauseFile);
  }
}
function _arcDisableExternalGuard() {
  if (process.platform !== "win32") return;
  // The custom bar owns auto-rotation; stop the standalone guard so the two
  // never rotate the tunnel on top of each other.
  for (const t of ["OpencodeUnlimited-Guard", "OpencodeUnlimitedGuard", "OpencodeUnlimitedHop", "OpencodeUnlimitedProxy", "OpencodeUnlimited"]) {
    try { _execSync('schtasks /Change /TN "' + t + '" /DISABLE', { stdio: "ignore", timeout: 6000, windowsHide: true }); } catch {}
    try { _execSync('schtasks /End /TN "' + t + '"', { stdio: "ignore", timeout: 6000, windowsHide: true }); } catch {}
  }
}

function _arcServiceStateFiles() {
  const out = [];
  try { out.push(T.join(g.getPath("userData"), "opencode", "service-local.json")); } catch {}
  try { out.push(T.join(g.getPath("userData"), "opencode", "service.json")); } catch {}
  // tulipcode's background service keeps its state under XDG_STATE_HOME
  // (<userData>/tulip-team-service/opencode/service-local.json for local CLIs).
  try { out.push(T.join(_arcStateHome(), "opencode", "service-local.json")); } catch {}
  try { out.push(T.join(g.getPath("userData"), "tulip-team-service", "opencode", "service-local.json")); } catch {}
  try { out.push(_arcServiceStateFile()); } catch {}
  return out.filter((f, i) => out.indexOf(f) === i);
}

function _arcRemoveServiceState() {
  if (process.env.OPENCODE_DESKTOP_TEST_ROOT) return false;
  let removed = false;
  for (const file of _arcServiceStateFiles()) {
    if (!ae(file)) continue;
    try { S(file, { force: true }); removed = true; } catch {}
  }
  return removed;
}

function _arcProcCmdline(pid) {
  if (process.platform !== "linux") return null;
  try { return y(`/proc/${pid}/cmdline`, "utf8").split("\0").filter(Boolean); } catch { return null; }
}

function _arcWinProcName(pid) {
  if (process.platform !== "win32") return null;
  try {
    const out = _execSync(`tasklist /FI "PID eq ${Number(pid)}" /FO CSV /NH`, { encoding: "utf8", timeout: 8000, windowsHide: true });
    const m = /^"([^"]+)","(\d+)"/m.exec(out);
    return m ? m[1] : null;
  } catch { return null; }
}

function _arcStopRecordedService() {
  // Stop only the service process tulipcode itself recorded in service.json.
  // The old Windows path ran taskkill /IM opencode-cli.exe, which killed
  // every CLI on the box (including unrelated sessions) every time the auto
  // guard fired, so the app/session looked like it crashed by itself.
  for (const file of _arcServiceStateFiles()) {
    if (!ae(file)) continue;
    let st = null;
    try { st = JSON.parse(y(file, "utf8")); } catch { continue; }
    const pid = st && st.pid;
    if (typeof pid !== "number" || !Number.isInteger(pid) || pid <= 0) continue;
    let loopback = false;
    try {
      const host = new URL(st.url).hostname;
      loopback = host === "127.0.0.1" || host === "localhost" || host === "[::1]" || host === "::1";
    } catch {}
    if (!loopback) continue;
    if (!_arcAlive(pid)) continue;
    if (process.platform === "win32") {
      const name = _arcWinProcName(pid);
      if (!name || !/^(opencode-cli|opencode|electron|node)\.exe$/i.test(name)) continue;
      try {
        _execSync(`taskkill /PID ${pid} /T /F`, { stdio: "ignore", timeout: 10000, windowsHide: true });
        return { stopped: true, pid, reason: "taskkill", file };
      } catch { continue; }
    }
    if (process.platform === "linux") {
      // A reused pid must not be mistaken for our bridge; Linux exposes argv here.
      const parts = _arcProcCmdline(pid);
      if (!parts) continue;
      const hasBridge = parts.some((part) => /(?:^|[\\/])egress-bridge\.mjs$/.test(part) || /(?:^|[\\/])bridge-app(?:[\\/]|$)/.test(part));
      const stateIdx = parts.indexOf("--state");
      const sameState = stateIdx !== -1 && stateIdx + 1 < parts.length && T.resolve(parts[stateIdx + 1]) === T.resolve(file);
      if (!hasBridge || !sameState) continue;
      try {
        process.kill(pid, "SIGTERM");
        return { stopped: true, pid, reason: "sigterm", file };
      } catch { continue; }
    }
  }
  return { stopped: false, pid: null, reason: "no-service" };
}

function executeResetLimit() {
  const result = { success: true, steps: [] };
  const _resumeSessions = [];
  try {
    if (process.env.OPENCODE_DESKTOP_TEST_ROOT) {
      result.steps.push("Test root: skipped service stop");
    } else {
      const stop = _arcStopRecordedService();
      result.steps.push(stop.stopped ? `Stopped recorded service pid ${stop.pid} (${stop.reason})` : `Service stop skipped (${stop.reason})`);
    }
  } catch (e) {
    result.steps.push("No opencode-cli running");
  }

  try {
    const draftsPath = T.join(g.getPath("userData"), "drafts.sqlite");
    if (ae(draftsPath)) {
      const db = new ce(draftsPath);
      try { db.exec("PRAGMA busy_timeout=5000;"); } catch {}
      const queries = [
        "DELETE FROM state WHERE key='free-limit';",
        "DELETE FROM state WHERE key='go-upsell';",
        "DELETE FROM state WHERE key='chatgpt-usage-limit';",
        "DELETE FROM state WHERE key='free_usage_limit';",
        "DELETE FROM state WHERE key='usage_limit';",
        "DELETE FROM state WHERE key='quota_exceeded';",
        "DELETE FROM state WHERE key LIKE '%limit%';",
        "DELETE FROM state WHERE key LIKE '%upsell%';",
        "DELETE FROM document WHERE key LIKE '%limit%';",
        "VACUUM;"
      ];
      for (const q of queries) {
        try { db.exec(q); } catch {}
      }
      db.close();
      result.steps.push("drafts.sqlite purged");
    }
  } catch (e) {
    result.steps.push("drafts.sqlite error: " + e.message);
  }

  try {
    const coreDbPath = _arcCoreDbPath();
    if (ae(coreDbPath)) {
      const db = new ce(coreDbPath);
      try { db.exec("PRAGMA busy_timeout=5000;"); } catch {}
      const coreQueries = [
        "DELETE FROM session_pending;",
        "DELETE FROM event WHERE type LIKE '%fail%' OR type LIKE '%limit%';"
      ];
      for (const q of coreQueries) {
        try { db.exec(q); } catch {}
      }

      // Clear the stored refusal without deleting a single message row.
      try {
        const rows = db.prepare(
          "SELECT id, session_id, data FROM session_message WHERE type='idle' AND data LIKE '%provider.free-limit%'"
        ).all();
        if (rows.length) {
          const upd = db.prepare("UPDATE session_message SET data=? WHERE id=?");
          const sessionIds = new Set();
          for (const r of rows) {
            sessionIds.add(r.session_id);
            try {
              const d = JSON.parse(r.data);
              d.outcome = "succeeded";
              delete d.error;
              upd.run(JSON.stringify(d), r.id);
            } catch {}
          }
          const ids = [...sessionIds];
          try {
            for (const id of ids) {
              let dir = "";
              try { const r = db.prepare("SELECT directory FROM session_v2 WHERE id = ?").get(id); dir = r && r.directory ? String(r.directory) : ""; } catch {}
              _resumeSessions.push({ id, directory: dir });
            }
          } catch {}
          const marks = ids.map(() => "?").join(",");
          try {
            db.prepare("UPDATE session_v2 SET idle_outcome='succeeded' WHERE id IN (" + marks + ")").run(...ids);
          } catch {}
          result.steps.push("Cleared " + rows.length + " stored limit errors");
        }
      } catch (e) {
        result.steps.push("limit scrub error: " + e.message);
      }
      if (!_resumeSessions.length) {
        try {
          const r = db.prepare("SELECT id, directory FROM session_v2 WHERE time_archived IS NULL ORDER BY time_updated DESC LIMIT 1").get();
          if (r && r.id) _resumeSessions.push({ id: String(r.id), directory: r.directory ? String(r.directory) : "" });
        } catch {}
      }

      try {
        const errs = db.prepare(
          "SELECT id, session_id FROM session_message WHERE json_extract(data, '$.finish') = 'error' " +
          "AND (data LIKE '%provider.free-limit%' OR data LIKE '%FreeUsageLimitError%' OR data LIKE '%go-upsell%')"
        ).all();
        if (errs.length) {
          const del = db.prepare("DELETE FROM session_message WHERE id = ?");
          for (const r of errs) {
            try { del.run(r.id); } catch {}
            if (r.session_id && !_resumeSessions.some((x) => x.id === String(r.session_id))) {
              let dir = "";
              try { const s = db.prepare("SELECT directory FROM session_v2 WHERE id = ?").get(r.session_id); dir = s && s.directory ? String(s.directory) : ""; } catch {}
              _resumeSessions.push({ id: String(r.session_id), directory: dir });
            }
          }
          result.steps.push("Removed " + errs.length + " blocked limit message(s)");
        }
      } catch (e) {
        result.steps.push("blocked scrub error: " + e.message);
      }
      db.close();
      result.steps.push("opencode.db purged");
    }
  } catch (e) {
    result.steps.push("opencode.db error: " + e.message);
  }

  try {
    const newId = ie();
    const updaterIdPath = T.join(g.getPath("userData"), ".updaterId");
    C(updaterIdPath, newId, "utf8");
    result.newUpdaterId = newId;
    result.steps.push("New .updaterId: " + newId);
  } catch (e) {
    result.steps.push("updaterId error: " + e.message);
  }

  // Window ids and settings are left untouched: rewriting them is what made
  // every reset open a fresh window with no tabs.

  try {
    if (!process.env.OPENCODE_DESKTOP_TEST_ROOT) {
      _arcRemoveServiceState();
      const tempDir = T.join(w(), "opencode");
      if (ae(tempDir)) S(tempDir, { recursive: true, force: true });
    }
    result.steps.push("Temp caches cleared");
  } catch (e) {
    result.steps.push("temp error: " + e.message);
  }

  if (_resumeSessions.length) {
    _arcSaveResume(_resumeSessions);
    result.steps.push("Queued auto-continue for " + _resumeSessions.length + " chat(s)");
  }
  return result;
}
// ---------------------------------------------------------------------------
// Always-on stack: everything the desktop build needs is installed and left
// running at startup. No switches in the UI beyond reset + auto-rotate.
// ---------------------------------------------------------------------------
let _arcKeepTimer = null;
let _arcGuardTimer = null;
let _arcTailOff = 0;
let _arcLastLimitAt = 0;

function _arcQuotaHit(text) {
  return /FreeUsageLimitError|provider\.free-limit|free-limit|Free usage limit|freeUsageExceeded|Rate limit exceeded|quota[_ ]?exceeded|usage[_ ]?limit/i.test(String(text || ""));
}

// Mirror the active lane into the CLI service config so anything reading it
// (the bundled service, the CLI, plugins) inherits the same egress.
function _arcServiceJson() {
  try {
    const dir = T.join(_arcConfigHome(), "opencode");
    const file = T.join(dir, "service.json");
    const live = _arcProxyLive();
    if (!live && !ae(file)) return false;
    let cfg = {};
    try { cfg = JSON.parse(y(file, "utf8")) || {}; } catch { cfg = {}; }
    if (typeof cfg !== "object") cfg = {};
    const env = cfg.env && typeof cfg.env === "object" ? cfg.env : {};
    if (live) {
      const url = "http://127.0.0.1:" + _arcProxyPort;
      for (const k of _arcProxyKeys) env[k] = url;
      const merged = _arcNoProxyMerged(env.NO_PROXY ?? env.no_proxy);
      env.NO_PROXY = merged;
      env.no_proxy = merged;
    } else {
      // Never publish a loopback proxy URL nothing is listening on.
      for (const k of _arcProxyKeys) {
        if (_arcLoopbackProxyRe(env[k])) delete env[k];
      }
      for (const k of ["NO_PROXY", "no_proxy"]) {
        if (env[k] === "127.0.0.1,localhost,::1") delete env[k];
      }
    }
    cfg.env = env;
    oe(dir, { recursive: true });
    C(file, JSON.stringify(cfg, null, 2), "utf8");
    return live;
  } catch { return false; }
}

// Run a PowerShell script without cmd-level quote mangling: UTF-16LE base64
// survives spaces, quotes and backslashes in paths and literals.
function _arcPs(script, opts = {}) {
  const b64 = Buffer.from(String(script), "utf16le").toString("base64");
  return _execSync(`powershell -NoProfile -ExecutionPolicy Bypass -EncodedCommand ${b64}`, {
    stdio: opts.stdio ?? "ignore",
    timeout: opts.timeout ?? 15000,
    windowsHide: true,
  });
}

// Outbound kill-switch: the CLI may reach loopback only. Public ranges are
// blocked at the OS layer, so nothing can slip past the lane.
function _arcFirewall() {
  if (process.platform !== "win32") return false;
  try {
    const cli = _arcCliPath();
    if (!cli) return false;
    const name = "tulipcode-LeakGuard-CLI";
    const ranges = "0.0.0.0-9.255.255.255,11.0.0.0-126.255.255.255,128.0.0.0-172.15.255.255,172.32.0.0-192.167.255.255,192.169.0.0-255.255.255.255,2000::/3";
    const addArgs = `advfirewall firewall add rule name="${name}" dir=out action=block program="${cli}" remoteip=${ranges} profile=any enable=yes`;
    let present = false;
    try {
      const out = _execSync(`netsh advfirewall firewall show rule name="${name}"`, { encoding: "utf8", timeout: 8000, windowsHide: true });
      present = out.includes(name);
    } catch {}
    if (present) return true;
    try {
      _execSync(`netsh ${addArgs}`, { stdio: "ignore", timeout: 15000, windowsHide: true });
      return true;
    } catch {}
    // The app runs unelevated; the rule needs one admin consent, once.
    if (_arcFwAsked) return false;
    _arcFwAsked = true;
    try {
      const escapedArgs = addArgs.replace(/'/g, "''");
      _arcPs(`Start-Process -FilePath netsh.exe -Verb RunAs -WindowStyle Hidden -ArgumentList '${escapedArgs}'`, { timeout: 20000 });
      return false;
    } catch { return false; }
  } catch { return false; }
}

function _arcAutostart() {
  if (process.platform !== "win32") return false;
  try {
    const exe = g.getPath("exe");
    if (!exe) return false;
    // Prefer the tree launcher (tulipcode.exe) over the raw Electron runtime:
    // starting electron.exe directly depends on the default-app handoff and
    // leaves a bare runtime in the Run key that looks like a silent process
    // when the handoff is unavailable (moved folder, stale install, etc.).
    let target = exe;
    try {
      const dir = T.dirname(exe);
      const launcher = T.join(dir, "tulipcode.exe");
      const parentLauncher = T.join(T.dirname(dir), "tulipcode.exe");
      // Portables/installs keep tulipcode.exe beside electron/ (parent dir);
      // dev trees may keep it in the same directory as the runtime.
      if (ae(launcher)) target = launcher;
      else if (ae(parentLauncher)) target = parentLauncher;
    } catch {}
    const psTarget = String(target).replace(/'/g, "''");
    const ps = `New-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run' -Name 'tulipcode' -Value ('"' + '${psTarget}' + '"') -PropertyType String -Force | Out-Null`;
    _arcPs(ps, { timeout: 10000 });
    return true;
  } catch { return false; }
}

let _arcLegacyRetired = 0;
let _arcFwAsked = false;
let _arcLegacyPending = null;
let _arcLegacyCheckedAt = 0;
const _arcLegacyTasks = ["OpencodeUnlimited-Keeper", "OpencodeUnlimited-Guard", "OpencodeUnlimitedGuard", "OpencodeUnlimitedHop", "OpencodeUnlimitedProxy", "OpencodeUnlimited"];

// A task that cannot be found returns non-zero from schtasks; treat that as
// already gone. Only a live task whose status is not "Disabled" gets retired.
function _arcTaskStillEnabled(t) {
  try {
    const o = _execSync(`schtasks /Query /TN "${t}" /FO LIST`, { encoding: "utf8", timeout: 6000, windowsHide: true });
    return !/Status:\s*Disabled/i.test(o);
  } catch { return false; }
}
function _arcLegacyQuery() {
  const out = [];
  for (const t of _arcLegacyTasks) { if (_arcTaskStillEnabled(t)) out.push(t); }
  _arcLegacyPending = out;
  _arcLegacyCheckedAt = Date.now();
  return out;
}
function _arcLegacyPendingTasks() {
  const now = Date.now();
  if (_arcLegacyPending && _arcLegacyPending.length === 0) return _arcLegacyPending;
  if (_arcLegacyPending !== null && now - _arcLegacyCheckedAt < 60000) return _arcLegacyPending;
  return _arcLegacyQuery();
}
function _arcLegacyMarkerPath() {
  return T.join(g.getPath("userData"), ".legacy-uac");
}
function _arcLegacyPromptAllowed() {
  if (_arcFwAsked) return false;
  try {
    const p = _arcLegacyMarkerPath();
    if (ae(p)) return false;
  } catch {}
  return true;
}
function _arcLegacyMarkDone() {
  try { C(_arcLegacyMarkerPath(), String(Date.now()), "utf8"); } catch {}
}
function _arcLegacyWriteHelper(donePath, tasks) {
  try {
    const lines = tasks.map((t) => `schtasks /Change /TN "${t}" /DISABLE | Out-Null`).join("\r\n");
    const script = lines + `\r\nSet-Content -Path "${donePath.replace(/"/g, '""')}" -Value "ok" -Force`;
    const helperPath = T.join(g.getPath("userData"), "retire-legacy.ps1");
    C(helperPath, script, "utf8");
    return helperPath;
  } catch { return ""; }
}
// The machine may still be running the Python stack this build replaces. It
// rewrites service.json back to its own port, which quietly steals the lane.
// Retire it: tasks first (asks for one admin consent when the tasks were
// registered elevated), then any process it left behind.
function _arcRetireLegacy() {
  if (process.platform !== "win32") return false;
  const before = _arcLegacyQuery();
  if (!before.length) { _arcLegacyMarkDone(); return true; }
  for (const t of before) {
    try { _execSync(`schtasks /Change /TN "${t}" /DISABLE`, { stdio: "ignore", timeout: 6000, windowsHide: true }); } catch {}
  }
  const after = _arcLegacyQuery();
  if (!after.length) { _arcLegacyMarkDone(); }
  else if (_arcLegacyPromptAllowed()) {
    _arcFwAsked = true;
    const donePath = T.join(g.getPath("userData"), "retire-legacy.done");
    const helper = _arcLegacyWriteHelper(donePath, after);
    if (helper) {
      _arcLegacyPending = after;
      _arcLegacyCheckedAt = Date.now() + 5400000;
      try {
        _execSync(`powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process powershell -Verb RunAs -WindowStyle Hidden -ArgumentList '-NoProfile','-ExecutionPolicy','Bypass','-File','${helper}'"`, { stdio: "ignore", timeout: 15000, windowsHide: true });
      } catch {}
    }
  } else if (ae(T.join(g.getPath("userData"), "retire-legacy.done"))) {
    _arcLegacyMarkDone();
  }
  try {
    const ps = "Get-CimInstance Win32_Process | Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine -like '*ProgramData\\opencode-unlimited*' } | ForEach-Object { try { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue } catch {} }";
    _execSync(`powershell -NoProfile -ExecutionPolicy Bypass -Command "${ps}"`, { stdio: "ignore", timeout: 20000, windowsHide: true });
  } catch {}
  _arcLegacyRetired++;
  return after.length === 0;
}

function _arcRebindProxy() {
  // The listener is address-agnostic and each CONNECT dial reads the current
  // WARP IPv6 source. Keep the same socket bound so no request lands on a
  // closed port between teardown and rebind.
  _arcApplyProxyEnv();
  if (_arcProxyLive()) return _arcProxyPort;
  return _arcStartEgressProxy();
}

// Keep the tunnel up, the lane bound to the current address and the service
// config in sync. Runs on a slow timer; never throws.
async function _arcKeeperTick() {
  try {
    if (_arcLegacyPendingTasks().length) _arcRetireLegacy();
    const bin = _arcWarpCli();
    const lane = _arcWarpLaneInfo(bin, true);
    if (lane.proxy && lane.port > 0) {
      // Proxy lane: report/keep our own loopback listener, never reconfigure
      // the user's WARP client. Connect state belongs to the user's client.
      if (!_arcProxyLive()) _arcStartEgressProxy();
      _arcApplyProxyEnv();
      _arcServiceJson();
      return;
    }
    // Tunnel lane: observe the WARP IPv6 source only. Forcing mode/connect
    // here interrupted the user's system-wide route during rotations.
    const v6 = _arcWarpV6(true);
    // Keep the loopback listener bound even while WARP has no lane; the
    // CONNECT dial falls back to a direct dial, so the advertised proxy URL
    // is always reachable and no dead port is left in the environment.
    if (!_arcProxyLive()) _arcStartEgressProxy();
    _arcApplyProxyEnv();
    _arcServiceJson();
    if (!v6) return;
    const st = _arcReadState();
    if (st.laneV6 !== v6) {
      st.laneV6 = v6;
      _arcWriteState(st);
    }
  } catch {}
}

let _arcAutoRetryTimer = null;
let _arcAutoRetries = 0;
let _arcAutoResetting = false;

function _arcScheduleAutoRetry() {
  if (_arcAutoRetryTimer || _arcAutoRetries >= 2) return;
  _arcAutoRetries += 1;
  _arcAutoRetryTimer = setTimeout(() => {
    _arcAutoRetryTimer = null;
    if (process.env.OPENCODE_DESKTOP_TEST_ROOT) return;
    try {
      const st = _arcReadState();
      if (st.auto === false) return;
      if (Date.now() - Number(st.lastAutoRestartAt || 0) < 120000) return;
    } catch {}
    _arcRunAutoReset().catch(() => {});
  }, 45000);
}

async function _arcRunAutoReset() {
  if (_arcAutoResetting) return;
  _arcAutoResetting = true;
  try {
    const r = await _arcRotateWarp();
    if (r && r.ok) {
      _arcAutoRetries = 0;
      try {
        const st = _arcReadState();
        st.lastAutoResetAt = Date.now();
        _arcWriteState(st);
      } catch {}
      _arcRebindProxy();
      _arcServiceJson();
      executeResetLimit();
      _arcAutoRestart();
      return;
    }
    _arcScheduleAutoRetry();
  } finally {
    _arcAutoResetting = false;
  }
}

// Watch the app log for the wall and rotate without any click.
async function _arcGuardTick() {
  if (process.env.OPENCODE_DESKTOP_TEST_ROOT) return;
  if (_arcRotating || _arcAutoResetting || _arcAutoRetryTimer) return;
  try {
    const _arcData = _arcDataHome();
    const _arcLogDir = T.join(_arcData, "opencode", "log");
    const f = T.join(_arcLogDir, ae(T.join(_arcLogDir, "opencode-local.log")) ? "opencode-local.log" : "opencode.log");
    const size = 0 || (() => { try { return _arcStat(f).size; } catch { return 0; } })();
    if (!size) return;
    if (!_arcTailOff || size < _arcTailOff) {
      // First look starts at the current end of the log. Replaying old limit
      // lines from before this launch is what made every restart rotate and
      // relaunch the app in an endless reset loop.
      _arcTailOff = size;
      return;
    }
    if (size === _arcTailOff) return;
    const len = Math.min(size - _arcTailOff, 262144);
    const buf = Buffer.alloc(len);
    const fd = _arcOpen(f, "r");
    try { _arcRead(fd, buf, 0, len, _arcTailOff); } finally { _arcClose(fd); }
    _arcTailOff = size;
    if (!_arcQuotaHit(buf.toString("utf8"))) return;
    const st = _arcReadState();
    if (st.auto === false) return;
    if (Date.now() - _arcLastLimitAt < 45000) return;
    if (Date.now() - Number(st.lastAutoResetAt || 0) < 10 * 60 * 1000) return;
    _arcLastLimitAt = Date.now();
    _arcAutoRetries = 0;
    await _arcRunAutoReset();
  } catch {}
}

function _arcInstallAll() {
  setTimeout(() => {
    try { _arcRetireLegacy(); } catch {}
    try { _arcServiceJson(); } catch {}
    try { _arcFirewall(); } catch {}
    try { _arcAutostart(); } catch {}
    if (!_arcKeepTimer) _arcKeepTimer = setInterval(() => { _arcKeeperTick(); }, 15000);
    if (!_arcGuardTimer) _arcGuardTimer = setInterval(() => { _arcGuardTick(); }, 3000);
    _arcKeeperTick();
    _arcGuardTick();
  }, 3000);
}
function _arcRegisterHandlers() {
  ee.handle("opencode:reset-limit", async (e) => executeResetLimit());
  ee.handle("opencode:reload-window", (e) => { e.sender.reload(); return true; });
  ee.handle("opencode:get-info", (e) => {
    let updaterId = "unknown";
    try { const p = T.join(g.getPath("userData"), ".updaterId"); if (ae(p)) updaterId = y(p, "utf8").trim(); } catch {}
    return { version: g.isPackaged ? g.getVersion() : process.env.OPENCODE_VERSION ?? g.getVersion(), updaterId: updaterId, userData: g.getPath("userData") };
  });
  ee.handle("opencode:infinite-rotate", async () => {
    try { return await _arcRotateWarp(); } catch (e) { return { ok: false, error: e && e.message ? e.message : String(e) }; }
  });
  ee.handle("opencode:infinite-status", async () => {
    const st = _arcReadState();
    const ip = (await _arcEgressIp(4000)) || st.current || "";
    return { ip, hops: Number(st.hops || 0), lastHop: Number(st.lastHop || 0), rotating: _arcRotating, auto: !!st.auto };
  });
  ee.handle("opencode:infinite-clean", async () => executeResetLimit());
  ee.handle("opencode:infinite-set-auto", (e, on) => {
    const st = _arcReadState();
    st.auto = !!on;
    _arcWriteState(st);
    _arcDisableExternalGuard();
    return { ok: true, auto: !!on };
  });
  ee.handle("opencode:restart-app", () => {
    setTimeout(() => {
      try { g.relaunch(); } catch {}
      try { g.quit(); } catch {}
    }, 250);
    return { ok: true };
  });
}

// Keep the bundled CLI's own egress/WARP manager switched off. Defaults are
// enabled=true/mode=auto and its env switches are not honoured, so write a
// disabled direct config before the CLI process starts. The main-process reset
// engine remains the only component that rotates WARP.
function _arcCliEgressOff() {
  try {
    const dataHome = process.env.XDG_DATA_HOME || T.join(se(), ".local", "share");
    const dir = T.join(dataHome, "opencode");
    oe(dir, { recursive: true });
    const off = {
      schemaVersion: 2, enabled: false, mode: "direct", activeMethod: "direct",
      failoverOrder: ["wireguard", "ssh-tunnel", "cloudflare-worker", "proxy-pool", "cloudflare-warp", "tor"],
      autoRotateOnLimit: false, autoResumeOnRotate: false, autoHarvestFreeProxies: false,
      proactiveRotateEvery: 0, rotateIdentity: false, targetScope: "metered", customHosts: [],
      maxRotationsPerHour: 0, cooldownMs: 3000, activeWorkerIndex: 0, activeProxyIndex: 0,
      activeWireguardIndex: 0, activeSshIndex: 0, cloudflareWorkers: [], wireguardProfiles: [],
      sshTunnels: [], warpProxyUrl: "socks5h://127.0.0.1:40000", warpRotateMode: "tunnel",
      chainProxiesViaWarp: false, proxies: [], torSocksPort: 9150, torControlPort: 9151,
    };
    C(T.join(dir, "arcodeapp-egress.json"), JSON.stringify(off) + "\n", "utf8");
  } catch {}
}

let _arcBooted = false;
export function arcBoot() {
  if (_arcBooted) return;
  _arcBooted = true;
  try { _arcRegisterHandlers(); } catch {}
  try { g.once("will-quit", () => { _arcShutdownProxy(); }); } catch {}
  if (process.env.OPENCODE_DESKTOP_TEST_ROOT) {
    // Isolated UI test harness: never touch the live desktop's CLI process,
    // WARP client, autostart key, firewall or user data.
    return;
  }
  _arcCliEgressOff();
  // Observe the installed WARP lane without rewriting its settings: a user's
  // tunnel-only client already owns the system route, and forcing WireGuard
  // or proxy mode here is what dropped their system-wide internet.
  try {
    const bin = _arcWarpCli();
    if (bin) _arcWarpLaneInfo(bin, true);
  } catch {}
  _arcStartEgressProxy();
  _arcInstallAll();
  setTimeout(() => {
    _arcStuckRescue();
    _arcAutoResume();
  }, 7000);
}
