import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

await import("../cabinet-price/price.js");
const C = globalThis.CabinetPrice;
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const T = JSON.parse(read("cabinet-price/ranges.json")), html = read("cabinet-price/index.html"), guide = read("cost-guide/index.html");

for (const [room, published] of [["kitchen", 99.99], ["vanity", 119.99], ["closet", 149.99]]) {
  assert.equal(T.rooms[room].low, published);
  assert.ok(guide.includes("$" + published), `${room}: the cost guide publishes $${published}`);
  assert.ok(T.rooms[room].high > published);
  for (let ft = C.ROOMS[room].min; ft <= C.ROOMS[room].max; ft += 0.5) {
    const r = C.range(T, C.choices({ room, walls: [ft] }));
    assert.ok(r.low > 0 && r.low < r.high, `${room} ${ft} ft`);
    assert.ok(Math.abs(r.low - ft * published) <= 50, `${room} ${ft} ft starts at the published price`);
    assert.ok(r.high >= ft * T.rooms[room].high);
  }
}
const first = C.range(T, C.choices({}));
assert.ok(html.includes(`<b id="cp-price">${C.usd(first.low)} to ${C.usd(first.high)}</b>`), `the page must show ${C.usd(first.low)} to ${C.usd(first.high)} before the script runs`);
assert.equal(C.range(T, C.choices({ walls: "13,12" })).low, 2500);

const s = C.choices({ room: "Kitchen", walls: "10,12.5,8", finish: "Navy Blue" });
assert.deepEqual([s.room, s.count, C.total(s), s.finish], ["kitchen", 3, 30.5, "navy-blue"]);
assert.equal(C.query(s), "?room=kitchen&walls=10,12.5,8&finish=navy-blue");
assert.deepEqual(C.choices(Object.fromEntries(new URLSearchParams(C.query(s)))), s);
assert.equal(C.choices({ room: "closet", finish: "shaker-white" }).finish, "white", "a closet never shows a kitchen door finish");
assert.equal(C.choices({ room: "kitchen", finish: "walnut" }).finish, "shaker-white");
assert.deepEqual(C.choices({ room: "constructor", walls: "999,x,-3", finish: "constructor" }), { room: "kitchen", count: 2, len: [40, 4, 8], finish: "shaker-white" });

for (const m of html.matchAll(/<button type="button" (?:data-room|data-count|data-finish)="[^>]*>/g)) assert.match(m[0], /data-track="price-/);
for (const f of Object.keys(C.FINISHES)) assert.ok(html.includes(`data-finish="${f}"`), f);
console.log("test-cabinet-price: OK");
