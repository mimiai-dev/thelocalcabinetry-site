(function (root) {
  "use strict";
  var ROOMS = {
    kitchen: { name: "Kitchen", min: 4, max: 40, start: [12, 10, 8], not: "Countertops, appliances, delivery, tax and installation are not included." },
    closet: { name: "Closet", min: 3, max: 30, start: [8, 6, 6], not: "Delivery, tax and installation are not included." },
    vanity: { name: "Vanity", min: 2, max: 12, start: [5, 4, 4], not: "Countertop, sink, delivery, tax and installation are not included." }
  };
  var SHAPES = { "one wall": 1, "l shape": 2, "u shape": 3 }, SHAPE_NAMES = ["One wall", "L shape", "U shape"];
  var FINISHES = {
    "shaker-white": { name: "Shaker White", c: "#f1f1ef", k: "#c4c7c7", frame: 1 },
    "navy-blue": { name: "Navy Blue", c: "#2c3444", k: "#171c27", frame: 1 },
    "sage-breeze": { name: "Sage Breeze", c: "#8b937e", k: "#666d5b", frame: 1 },
    "slim-white-oak": { name: "Slim White Oak", c: "#b79e7d", k: "#93794f", frame: 1 },
    "matte-black": { name: "Matte Black", c: "#1f1f1e", k: "#55555a", frame: 0 },
    "white": { name: "White", c: "#f4f4f2", k: "#c4c7c7", frame: 0, closet: 1 },
    "oak": { name: "Oak", c: "#c4a67c", k: "#93794f", frame: 0, closet: 1 },
    "walnut": { name: "Walnut", c: "#7a5539", k: "#523724", frame: 0, closet: 1 },
    "black": { name: "Black", c: "#2b2b2c", k: "#55555a", frame: 0, closet: 1 }
  };
  function fits(f, room) { return Object.prototype.hasOwnProperty.call(FINISHES, f) && !!FINISHES[f].closet === (room === "closet"); }
  function clean(v) { return String(v == null ? "" : v).trim().toLowerCase(); }
  function feet(v, room) {
    var n = parseFloat(v), r = ROOMS[room];
    return isFinite(n) ? Math.min(r.max, Math.max(r.min, Math.round(n * 2) / 2)) : null;
  }
  function choices(o) {
    o = o || {};
    var room = Object.prototype.hasOwnProperty.call(ROOMS, clean(o.room)) ? clean(o.room) : "kitchen", raw = Array.isArray(o.walls) ? o.walls : String(o.walls == null ? "" : o.walls).split(","), len = [];
    raw.slice(0, 3).forEach(function (v) { var n = feet(v, room); if (n != null) len.push(n); });
    var count = len.length || SHAPES[clean(o.shape)] || 1, start = ROOMS[room].start;
    for (var i = len.length; i < 3; i++) len.push(start[i]);
    var f = clean(o.finish).replace(/\s+/g, "-");
    return { room: room, count: count, len: len, finish: fits(f, room) ? f : room === "closet" ? "white" : "shaker-white" };
  }
  function total(s) { return s.len.slice(0, s.count).reduce(function (a, b) { return a + b; }, 0); }
  function range(T, s) {
    var ft = total(s), r = T.rooms[s.room];
    return { feet: ft, low: Math.floor(ft * r.low / 50 + 0.02) * 50, high: Math.ceil(ft * r.high / 50) * 50 };
  }
  function usd(n) { return "$" + n.toLocaleString("en-US"); }
  function query(s) { return "?room=" + s.room + "&walls=" + s.len.slice(0, s.count).join(",") + "&finish=" + s.finish; }
  function words(s) { return ROOMS[s.room].name + ", " + SHAPE_NAMES[s.count - 1] + ", walls " + s.len.slice(0, s.count).map(function (n) { return n + " ft"; }).join(" + ") + ", " + FINISHES[s.finish].name; }
  var api = { ROOMS: ROOMS, FINISHES: FINISHES, choices: choices, total: total, range: range, usd: usd, query: query, words: words };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.CabinetPrice = api;
  if (typeof document === "undefined") return;

  var $ = function (id) { return document.getElementById(id); }, T = null, s = null;
  function rect(x, y, w, h, f, e) { return '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + Math.max(0, w).toFixed(1) + '" height="' + Math.max(0, h).toFixed(1) + '" fill="' + f + '" ' + (e || "") + "/>"; }
  function door(x, y, w, h, side) {
    var f = FINISHES[s.finish], p = Math.min(9, w * 0.16), line = 'stroke="' + f.k + '" stroke-width="1.5"';
    return rect(x + 1, y + 1, w - 2, h - 2, f.c, line) + (f.frame && w > 16 && h > 24 ? rect(x + p, y + p, w - 2 * p, h - 2 * p, "none", line) : "") +
      (side === "t" ? rect(x + w / 2 - 9, y + Math.min(9, h / 3), 18, 3, "#b4862f") : rect(side === "l" ? x + w - 8 : x + 5, y + h / 2 - 10, 3, 20, "#b4862f"));
  }
  function split(w, t) { var n = Math.max(1, Math.round(w / t)), out = []; for (var i = 0; i < n; i++) out.push([i * w / n, w / n]); return out; }
  function kitchen(x0, W, P, fl) {
    var bh = Math.min(3 * P, 150), top = fl - bh, uh = Math.min(2.6 * P, 118), ut = top - Math.min(1.5 * P, 72) - uh, fr = W > 8 * P ? 3 * P : 0, x = x0 + fr, w = W - fr, st = Math.min(2.5 * P, w * 0.34), sx = x + w * 0.6 - st / 2, o = "";
    if (fr) o += rect(x0, ut, fr, fl - ut, "#c9ced1", 'stroke="#8c959b" stroke-width="2"') + rect(x0, ut + (fl - ut) * 0.62, fr, 2, "#8c959b") + rect(x - 14, ut + 40, 5, 70, "#8c959b");
    o += rect(x, top - 7, w, 8, "#fbfaf7", 'stroke="#a9a59b"');
    [[x, sx], [sx + st, x + w]].forEach(function (a) {
      split(a[1] - a[0], 1.8 * P).forEach(function (q, i) { o += door(a[0] + q[0], top + 1, q[1], bh * 0.24, "t") + door(a[0] + q[0], top + 1 + bh * 0.24, q[1], bh * 0.7, i % 2 ? "r" : "l") + door(a[0] + q[0], ut, q[1], uh, i % 2 ? "r" : "l"); });
    });
    return o + rect(sx, top - 5, st, bh - 2, "#aeb5b9", 'stroke="#7b848a" stroke-width="2"') + rect(sx + 8, top + 26, st - 16, bh * 0.45, "#33393d") + rect(sx + st * 0.1, ut + uh * 0.7, st * 0.8, uh * 0.3, "#aeb5b9") + rect(sx + st * 0.35, ut, st * 0.3, uh * 0.7, "#aeb5b9");
  }
  function closet(x0, W, P, fl) {
    var h = 350, t = fl - h, f = FINISHES[s.finish], o = "", cloth = ["#e8e2d6", "#9fb3c4", "#c98f6a", "#5f7488"];
    split(W, 2.6 * P).forEach(function (q, i) {
      var x = x0 + q[0], z = q[1], y, m;
      o += rect(x, t, z, h, f.c, 'stroke="' + f.k + '" stroke-width="4"') + rect(x + 4, t + 4, z - 8, h - 8, "#0002") + rect(x, t + 46, z, 4, f.k);
      if (i % 3 === 1) { for (y = 0; y < 4; y++) o += door(x + 3, fl - 160 + y * 39, z - 6, 38, "t"); for (y = 1; y < 4; y++) o += rect(x, t + 46 + y * 36, z, 4, f.k); return; }
      (i % 3 === 0 ? [[70, 185]] : [[70, 92], [212, 92]]).forEach(function (r) { o += rect(x + 4, t + r[0], z - 8, 4, "#b4862f"); for (m = 12; m < z - 20; m += 15) o += rect(x + m, t + r[0] + 6, 10, r[1], cloth[Math.round(m / 15) % 4]); });
      if (i % 3 === 2) o += rect(x, t + 200, z, 4, f.k);
    });
    return o;
  }
  function vanity(x0, W, P, fl) {
    var top = fl - 150, sk = Math.min(2.6 * P, W * 0.62), sx = x0 + (W - sk) / 2, o = rect(x0, top - 10, W, 11, "#fbfaf7", 'stroke="#a9a59b"');
    [[x0, sx], [sx + sk, x0 + W]].forEach(function (a) { split(a[1] - a[0], 1.6 * P).forEach(function (q) { if (q[1] > 14) for (var y = 0; y < 3; y++) o += door(a[0] + q[0], top + 2 + y * 46, q[1], 45, "t"); }); });
    return o + door(sx, top + 2, sk / 2, 138, "l") + door(sx + sk / 2, top + 2, sk / 2, 138, "r") + rect(sx + sk * 0.18, top - 20, sk * 0.64, 11, "#fff", 'stroke="#a9a59b"') + rect(sx + sk / 2 - 3, top - 50, 6, 32, "#b4862f") + rect(sx + sk / 2 - 3, top - 50, 24, 5, "#b4862f") + rect(sx + sk * 0.08, top - 225, sk * 0.84, 155, "#f7fbfd", 'stroke="#b4862f" stroke-width="4"');
  }
  function draw() {
    var L = s.len[0], P = Math.min(780 / L, s.room === "vanity" ? 100 : 62), W = L * P, x0 = (900 - W) / 2, fl = 400;
    $("cp-art").innerHTML = rect(0, fl, 900, 60, "#c9a87f") + rect(0, fl - 7, 900, 7, "#fff") + { kitchen: kitchen, closet: closet, vanity: vanity }[s.room](x0, W, P, fl) +
      '<path d="M' + x0 + " 420H" + (x0 + W) + "M" + x0 + " 412v16M" + (x0 + W) + ' 412v16" stroke="#0e2740" stroke-width="2"/><rect x="396" y="426" width="108" height="28" fill="#fff"/><text x="450" y="446" text-anchor="middle" fill="#0e2740" font-size="18" font-weight="700">Wall 1: ' + L + " ft</text>";
  }
  function each(q, fn) { Array.prototype.forEach.call(document.querySelectorAll(q), fn); }
  function show(keepUrl) {
    var r = range(T, s);
    each("[data-room]", function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-room") === s.room)); });
    each("[data-count]", function (b) { b.setAttribute("aria-pressed", String(+b.getAttribute("data-count") === s.count)); });
    each("[data-finish]", function (b) { var f = b.getAttribute("data-finish"); b.hidden = !fits(f, s.room); b.setAttribute("aria-pressed", String(f === s.finish)); });
    [0, 1, 2].forEach(function (i) { var f = $("cp-w" + (i + 1)); $("cp-r" + (i + 1)).hidden = i >= s.count; f.min = ROOMS[s.room].min; f.max = ROOMS[s.room].max; if (document.activeElement !== f) f.value = s.len[i]; });
    $("cp-more").hidden = s.room === "closet";
    $("cp-foot").textContent = s.room === "kitchen" ? "Measure along the wall, with the spots for a fridge and stove. Floor and wall cabinets are counted together." : "Measure along the wall, only where cabinets go.";
    $("cp-price").textContent = usd(r.low) + " to " + usd(r.high);
    $("cp-under").textContent = "For " + r.feet + " ft of " + ROOMS[s.room].name.toLowerCase() + " cabinets. " + ROOMS[s.room].not;
    $("cp-product").value = "Price page: " + ROOMS[s.room].name;
    if (!keepUrl) try { history.replaceState(null, "", query(s)); } catch (e) { return draw(); }
    draw();
  }
  function set(o) { s = choices(o); show(); }
  function mark(id) { var b = $(id); if (b) b.click(); }
  function tools() {
    var mc = navigator.modelContext;
    if (!mc || typeof mc.registerTool !== "function") return;
    var props = {
      room: { type: "string", enum: Object.keys(ROOMS), description: "The room" },
      walls: { type: "array", items: { type: "number" }, minItems: 1, maxItems: 3, description: "Length in feet of each wall that gets cabinets: 1 wall, 2 for an L shape, 3 for a U shape" },
      finish: { type: "string", enum: Object.keys(FINISHES), description: "Finish. white, oak, walnut and black are for closets, the others for kitchens and vanities. It changes the drawing, not the range." }
    };
    var say = function (t) { return { content: [{ type: "text", text: t }] }; };
    mc.registerTool({ name: "get_cabinet_price_range", description: "Set the room, wall lengths and finish on this page and get the price range for the cabinets, in US dollars.", inputSchema: { type: "object", properties: props, required: ["room", "walls"] },
      execute: function (a) { mark("cp-ai-price"); set(a); var r = range(T, s); return say(words(s) + ": " + usd(r.low) + " to " + usd(r.high) + " for " + r.feet + " ft of cabinets. " + ROOMS[s.room].not + " This is a range, not a quote. Small rooms, glass doors and built-in lights can cost more. Link: https://thelocalcabinetry.com/cabinet-price/" + query(s)); } });
    mc.registerTool({ name: "fill_exact_price_form", description: "Fill in the form for a free exact price. It does not send the form: the person checks it and presses Send.", inputSchema: { type: "object", properties: { name: { type: "string" }, email: { type: "string" }, zip: { type: "string", description: "5-digit delivery ZIP code" }, note: { type: "string" } }, required: ["name", "email", "zip"] },
      execute: function (a) { mark("cp-ai-form"); ["name", "email", "zip", "note"].forEach(function (k) { if (a[k] != null) $("cp-" + k).value = k === "note" ? String(a[k]) : String(a[k]).slice(0, 120); }); $("cp-form").scrollIntoView({ block: "center" }); return say("The form is filled in, not sent. Ask the person to check it and press Send."); } });
  }
  function init() {
    if (!$("cp-form")) return;
    fetch("/cabinet-price/ranges.json").then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }).then(function (j) {
      T = j;
      var q = new URLSearchParams(location.search), given = q.has("room") || q.has("walls") || q.has("finish");
      s = choices({ room: q.get("room"), walls: q.get("walls") || "", shape: q.get("shape"), finish: q.get("finish") });
      show(!given);
      each("[data-room]", function (b) { b.addEventListener("click", function () { set({ room: b.getAttribute("data-room"), finish: s.finish }); }); });
      each("[data-count]", function (b) { b.addEventListener("click", function () { s.count = +b.getAttribute("data-count"); show(); }); });
      each("[data-finish]", function (b) { b.addEventListener("click", function () { s.finish = b.getAttribute("data-finish"); show(); }); });
      each("[data-step]", function (b) { b.addEventListener("click", function () { var i = +b.getAttribute("data-wall") - 1; s.len[i] = feet(s.len[i] + +b.getAttribute("data-step"), s.room); $("cp-w" + (i + 1)).value = s.len[i]; show(); }); });
      each(".cp-num", function (f, i) {
        f.addEventListener("input", function () { var n = feet(f.value, s.room); if (n != null && String(f.value).trim() !== "") { s.len[i] = n; show(); } });
        f.addEventListener("change", function () { f.value = s.len[i]; mark("cp-typed"); });
      });
      tools();
    }).catch(function (e) { console.error("cabinet-price: the prices did not load", e); $("cp-price").textContent = "The prices didn't load"; $("cp-under").textContent = "Reload the page, or send the form and we email you the price."; });
    $("cp-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var f = $("cp-form"), msg = $("cp-msg"), go = $("cp-send"), r = T && s ? range(T, s) : null, d = new FormData(f), note = String(d.get("message") || "").trim();
      d.delete("zip");
      d.set("message", [s ? words(s) : "", r ? "Shown on our price page: " + usd(r.low) + " to " + usd(r.high) : "", "ZIP " + $("cp-zip").value.trim(), note].filter(Boolean).join("\n"));
      go.disabled = true; msg.textContent = "Sending…";
      fetch("/api/inquiry", { method: "POST", body: d }).then(function (a) { return a.json(); }).then(function (a) {
        go.disabled = false;
        if (!a.ok) { msg.textContent = a.error || "That didn't send. Please try again."; return; }
        f.hidden = true; $("cp-done").hidden = false; $("cp-done").focus();
      }).catch(function () { go.disabled = false; msg.textContent = "That didn't send. Check your connection and try again, or write to info@thelocalcabinetry.com."; });
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})(typeof window !== "undefined" ? window : globalThis);
