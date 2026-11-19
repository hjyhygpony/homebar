import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE_URL = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const ROUTES = ["/ingredients", "/cocktails", "/shopping-list", "/menus", "/diy"];
const SHOT_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "screenshots", "qa");

const results = [];
let failed = false;

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();

const consoleErrors = [];
page.on("console", (msg) => {
  if (msg.type() === "error") consoleErrors.push(msg.text());
});
page.on("pageerror", (err) => consoleErrors.push("pageerror: " + err.message));

for (const route of ROUTES) {
  consoleErrors.length = 0;
  const errors = [];
  let status = null;

  try {
    const resp = await page.goto(BASE_URL + route, { waitUntil: "load", timeout: 30000 });
    status = resp ? resp.status() : null;
    await page.waitForTimeout(500);
  } catch (e) {
    const msg = String(e.message || e).split("\n")[0];
    errors.push("导航失败: " + msg);
    results.push({ route, ok: false, errors });
    failed = true;
    console.log("FAIL " + route);
    errors.forEach((x) => console.log("   - " + x));
    continue;
  }

  if (status !== 200) errors.push("HTTP " + status);

  const overflow = await page.evaluate(() => {
    const offenders = [];
    const doc = document.documentElement;
    if (doc.scrollWidth > doc.clientWidth + 1) {
      offenders.push("document " + doc.scrollWidth + ">" + doc.clientWidth);
    }
    const w = window.innerWidth;
    for (const el of document.querySelectorAll("*")) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && (r.right > w + 1 || r.left < -1)) {
        const id = el.id ? "#" + el.id : "";
        const cls = typeof el.className === "string" ? el.className.trim().slice(0, 30) : "";
        offenders.push(el.tagName.toLowerCase() + id + (cls ? "." + cls : "") + " right=" + Math.round(r.right) + " left=" + Math.round(r.left));
      }
      if (offenders.length >= 10) break;
    }
    return offenders;
  });
  if (overflow.length) errors.push("横向溢出: " + overflow.join(" | "));

  try {
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const serious = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    for (const v of serious) { const targets = v.nodes.map((n) => n.target.join(" ")).join(" ; "); errors.push("axe[" + v.impact + "] " + v.id + ": " + v.nodes.length + "处 -> " + targets); }
  } catch (e) {
    errors.push("axe 失败: " + e.message);
  }

  if (consoleErrors.length) errors.push("控制台: " + consoleErrors.join(" | "));

  fs.mkdirSync(SHOT_DIR, { recursive: true });
  const shotFile = path.join(SHOT_DIR, route.replace(/^\//, "").replace(/\//g, "_") + ".png");
  try {
    await page.screenshot({ path: shotFile, fullPage: true });
  } catch {}

  const ok = errors.length === 0;
  if (!ok) failed = true;
  results.push({ route, status, ok, errors, screenshot: shotFile });
  console.log((ok ? "PASS" : "FAIL") + " " + route + (status ? " (HTTP " + status + ")" : ""));
  errors.forEach((e) => console.log("   - " + e));
}

await browser.close();
console.log("\n" + (failed ? "VISUAL-CHECK FAILED" : "VISUAL-CHECK PASSED"));
process.exit(failed ? 1 : 0);