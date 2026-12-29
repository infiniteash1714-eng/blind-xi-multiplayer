// Export the effective auction route, including the shared local grid cache.
const {poolsByEra} = require("../../games/auctionData");
const routes = require("../../data/portrait-routes.json");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const normalized = s => s.normalize("NFD").toLowerCase().replace(/[^a-z0-9]/g,"");
const rows = [["era","id","name","status","route","creditedSubject","author","license","terms","source"]];
const subjects = new Map();
for (const [era, players] of Object.entries(poolsByEra)) {
  let local = 0;
  for (const p of players) {
    const url = routes.keys.auction[p.id] || p.photo?.url;
    if (!url) {
      rows.push([era,p.id,p.name,"initials","","","","","",""]);
      continue;
    }
    const {author, license, link, source} = p.photo || {};
    const credit = routes.credits[url] || [p.name,author,license,link,source];
    assert(/^\/(face|portraits|auction|grid-photo)\//.test(url) && credit.length === 5 && credit.every(Boolean), p.id);
    assert.equal(normalized(credit[0]), normalized(p.name), p.id);
    if (subjects.has(url)) assert.equal(subjects.get(url),normalized(p.name),url);
    subjects.set(url,normalized(p.name));
    rows.push([era,p.id,p.name,"local",url,...credit]);
    local++;
  }
  console.log(era,local,"local",players.length-local,"initials");
}
console.log(subjects.size,"distinct routes");
const csv = rows.map(row=>row.map(s=>'"'+s.replaceAll('"','""')+'"').join(",")).join("\n");
fs.writeFileSync("audit/phase4/portrait-coverage.csv", csv+"\n");
