import { readFileSync } from "node:fs";
import vm from "node:vm";

const html = readFileSync(new URL("./www/index.html", import.meta.url), "utf8");
const scripts = [...html.matchAll(/<script>([\\s\\S]*?)<\\/script>/g)];
if (scripts.length !== 1) throw new Error("Expected exactly one self-contained game script.");
new vm.Script(scripts[0][1], { filename: "www/index.html:inline-game.js" });
const chapters = [...html.matchAll(/\\{name:'[^']+'/g)].length;
if (chapters !== 10) throw new Error("Expected 10 campaign chapters; found " + chapters + ".");
for (const required of ["function endMonth()", "function trade(kind)", "function expandLand()", "function recruitArmy()", "function isClaimed(", "kingdomEmpireSaveV2"]) {
  if (!html.includes(required)) throw new Error("Missing required game system: " + required);
}
if (/<script[^>]+src=|<link[^>]+href=["']https?:/i.test(html)) throw new Error("The game must not depend on remote scripts or stylesheets.");
console.log("Game validation passed: JavaScript syntax, 10 chapters, economy, trade, territory, recruitment, local save, and offline asset checks.");
