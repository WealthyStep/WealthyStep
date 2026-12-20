import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";
import lighthouse from "lighthouse";

const BASE = process.env.LH_BASE_URL || "http://127.0.0.1:3099";
const PAGES = [
  { path: "/", runs: 5 },
  { path: "/goal-calculators/", runs: 5 },
  { path: "/services/investments/indian-investments/", runs: 3 },
  { path: "/knowledge/", runs: 3 },
  { path: "/knowledge/power-of-compounding-in-mutual-funds/", runs: 3 },
  { path: "/contact/", runs: 3 },
];

function median(arr) {
  const s = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 !== 0 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function summarize(values) {
  return {
    min: Number(Math.min(...values).toFixed(2)),
    median: Number(median(values).toFixed(2)),
    max: Number(Math.max(...values).toFixed(2)),
  };
}

async function runAudit(url, port, formFactor) {
  const config =
    formFactor === "desktop"
      ? {
          extends: "lighthouse:default",
          settings: {
            formFactor: "desktop",
            screenEmulation: { mobile: false, width: 1350, height: 940, deviceScaleFactor: 1, disabled: false },
            throttling: {
              rttMs: 40,
              throughputKbps: 10240,
              cpuSlowdownMultiplier: 1,
              requestLatencyMs: 0,
              downloadThroughputKbps: 0,
              uploadThroughputKbps: 0,
            },
            throttlingMethod: "simulate",
          },
        }
      : {
          extends: "lighthouse:default",
          settings: {
            formFactor: "mobile",
            throttlingMethod: "simulate",
          },
        };

  const result = await lighthouse(
    url,
    {
      port,
      output: "json",
      logLevel: "error",
    },
    config
  );

  const lhr = result.lhr;
  const jsSummary = (lhr.audits["resource-summary"]?.details?.items || []).find(
    (x) => x.resourceType === "script"
  );
  return {
    performance: Math.round((lhr.categories.performance?.score || 0) * 100),
    accessibility: Math.round((lhr.categories.accessibility?.score || 0) * 100),
    bestPractices: Math.round((lhr.categories["best-practices"]?.score || 0) * 100),
    seo: Math.round((lhr.categories.seo?.score || 0) * 100),
    lcpMs: Math.round(lhr.audits["largest-contentful-paint"]?.numericValue || 0),
    cls: Number((lhr.audits["cumulative-layout-shift"]?.numericValue || 0).toFixed(4)),
    tbtMs: Math.round(lhr.audits["total-blocking-time"]?.numericValue || 0),
    fcpMs: Math.round(lhr.audits["first-contentful-paint"]?.numericValue || 0),
    siMs: Math.round(lhr.audits["speed-index"]?.numericValue || 0),
    ttfbMs: Math.round(lhr.audits["server-response-time"]?.numericValue || 0),
    jsExecutionMs: Math.round(lhr.audits["bootup-time"]?.numericValue || 0),
    jsTransferKB: Number(((jsSummary?.transferSize || 0) / 1024).toFixed(1)),
  };
}

async function main() {
  const report = {
    timestamp: new Date().toISOString(),
    note: "Laboratory Lighthouse measurements (simulated throttling). Field INP/CrUX data is unavailable in local production mode.",
    pages: {},
  };

  for (const entry of PAGES) {
    const p = entry.path;
    const numRuns = entry.runs;
    report.pages[p] = { runsPerMode: numRuns };
    const browser = await chromium.launch({
      headless: true,
      args: ["--remote-debugging-port=9222", "--no-sandbox"],
    });
    try {
      for (const mode of ["mobile", "desktop"]) {
        const runs = [];
        for (let i = 0; i < numRuns; i++) {
          const metrics = await runAudit(`${BASE}${p}`, 9222, mode);
          runs.push(metrics);
        }
        report.pages[p][mode] = {
          performance: summarize(runs.map((r) => r.performance)),
          accessibility: summarize(runs.map((r) => r.accessibility)),
          bestPractices: summarize(runs.map((r) => r.bestPractices)),
          seo: summarize(runs.map((r) => r.seo)),
          lcpMs: summarize(runs.map((r) => r.lcpMs)),
          cls: summarize(runs.map((r) => r.cls)),
          tbtMs: summarize(runs.map((r) => r.tbtMs)),
          fcpMs: summarize(runs.map((r) => r.fcpMs)),
          siMs: summarize(runs.map((r) => r.siMs)),
          ttfbMs: summarize(runs.map((r) => r.ttfbMs)),
          jsExecutionMs: summarize(runs.map((r) => r.jsExecutionMs)),
          jsTransferKB: summarize(runs.map((r) => r.jsTransferKB)),
        };
        const m = report.pages[p][mode];
        console.log(
          `[LH ${mode}] ${p} -> Perf:${m.performance.median} A11y:${m.accessibility.median} BP:${m.bestPractices.median} SEO:${m.seo.median} LCP:${m.lcpMs.median}ms TBT:${m.tbtMs.median}ms JS:${m.jsTransferKB.median}KB (${m.jsExecutionMs.median}ms)`
        );
      }
    } finally {
      await browser.close();
    }
  }

  const outPath = path.join(process.cwd(), "docs", "seo", "lighthouse-report.json");
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
