// Local only. Feed the complete stdout of diversity.js and grid-sim.js.
const fs = require("node:fs"), assert = require("node:assert/strict");
const read = file => JSON.parse(fs.readFileSync(file, "utf8"));
const raw = read(process.argv[2]), grid = read(process.argv[3]);
const {poolsByEra} = require("../../games/auctionData");
const report = read("audit/phase4/simulation.json");
const previous = read("audit/phase3/simulation.json");
assert.equal(grid.completed, 100000);
assert.equal(grid.first+grid.second+grid.draw,grid.completed);
assert.equal(Object.keys(raw.cells).length,960);
assert.equal(raw.seed,report.seed);
const result={grid,seed:raw.seed,settings:Object.keys(raw.cells).length,auctions:{}};
for(const [era,pool] of Object.entries(poolsByEra)) {
 const d=raw.diversity[era], s=report[era], prior=previous[era];
 assert.equal(s.games,50000);
 assert.equal(s.reach,pool.length);
 assert.equal(s.complete,s.squads);
 assert.equal(raw.modes[era].spend,s.spend);
 assert.equal(s.failed+s.duplicates+s.illegal+s.negative+s.invalidAccepted+s.shortages,0);
 const tiers={}, budgets={}, onlyReserve=[];
 for (const p of pool) {
   const {shown=0,fallback=0}=d.players[p.id];
   assert(shown+fallback>0,p.name);
   if(!shown) onlyReserve.push(p.id);
   const t=tiers[p.tier]??={profiles:0,offers:0,awards:0};
   t.profiles++; t.offers+=shown;t.awards+=fallback;
 }
 for (const [key,cell] of Object.entries(raw.cells)) {
   const [n,mode,amount,format]=key.split("/");
   if(mode!==era)continue;
   const b=budgets[amount+" "+format]??={games:0,spend:0,available:0};
   b.games+=cell.games;b.spend+=cell.spend;b.available+=cell.games*n*amount;
   b.utilization=b.spend/b.available;
 }
 assert.equal(Object.values(budgets).reduce((n,b)=>n+b.spend,0),s.spend);
 const compare=m=>({overlap:m.overlap,eliteRepeat:m.topRepeat,averageScore:m.avgScore,spend:m.spend/m.budgets,fallbackRate:m.penalties/m.picks});
 result.auctions[era]={games:s.games,complete:s.complete,failed:s.failed,invalidAccepted:s.invalidAccepted,duplicates:s.duplicates,negative:s.negative,illegal:s.illegal,shortages:s.shortages,reach:s.reach,display:s.display,onlyReserve,prior:compare(prior),now:compare(s),tiers,budgets};
}
fs.writeFileSync("audit/phase4/simulation-results.json",JSON.stringify(result,null,2)+"\n");
