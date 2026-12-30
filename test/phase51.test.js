"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { label, lines } = require("../public/xi.js");

test("XI keeps preferred labels, particles, suffixes and mononyms", () => {
  for (const [name, expected] of [
    ["Virgil van Dijk", "van Dijk"],
    ["Micky van de Ven", "van de Ven"],
    ["Son Heung-min", "Son Heung-min"],
    ["Vinícius Júnior", "Vinícius Júnior"],
    ["Kylian Mbappe\u0301", "Mbappé"],
    ["Rodri", "Rodri"],
    ["Trent Alexander-Arnold", "Alexander-Arnold"],
    ["Jørgen Strand Larsen", "Strand Larsen"],
    ["李刚仁", "李刚仁"],
  ])
    assert.equal(label(Object.freeze({ name })), expected);
  assert.equal(
    label({ name: "Full Name", displayName: "Preferred" }),
    "Preferred",
  );
  assert.equal(label({ name: "Full Name", shortName: "Known" }), "Known");
});

test("XI covers all eleven original slots exactly once in formation order", () => {
  const roles = "GK RB CB CB LB DM CM AM RW LW ST".split(" ");
  assert.deepEqual(
    lines.map((row) => row.map((i) => roles[i]).join(" ")),
    ["LW ST RW", "CM DM AM", "LB CB CB RB", "GK"],
  );
  assert.equal(new Set(lines.flat()).size, 11);
});

test("All playbooks have six sections and distinct scoring and victory rules", () => {
  const source = fs.readFileSync(require.resolve("../public/club.js"), "utf8");
  const guides = vm.runInNewContext(source + "\nplaybook");
  for (const [key, score, win] of [
    ["xi", /80 points/, /11 positions/],
    ["higher", /one life/, /last manager/],
    ["who", /500, 400, 300, 200 and 100/, /most points/],
    ["ttt", /once per board/, /12 consecutive misses/],
    ["auction", /70%/, /remaining cash/],
  ]) {
    assert.equal(guides[key].length, 6);
    assert.ok(guides[key].every((x) => x.trim()));
    assert.match(guides[key][2], score);
    assert.match(guides[key][3], win);
  }
});
