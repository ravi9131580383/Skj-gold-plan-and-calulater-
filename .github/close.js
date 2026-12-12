// MCX बंद होने के समय का भाव निकालकर close.json में लिखता है (GitHub Actions से)
global.window = {}; global.localStorage = { getItem: () => null, setItem: () => {} };
require("../mkt.js");
const fs = require("fs"), M = window.SKJ_MKT, OZ = 31.1034768;
const j = async (u) => { const r = await fetch(u, { headers: { "User-Agent": "skj-close" } }); if (!r.ok) throw new Error(u + " " + r.status); return r.json(); };
const t = async (f) => { try { const v = await f(); return v > 0 ? v : 0; } catch (e) { console.log("x", e.message); return 0; } };
(async () => {
  const m = M.state(Date.now());
  if (m.open) { console.log("market open — nothing to do"); return; }
  let old = {}; try { old = JSON.parse(fs.readFileSync("close.json", "utf8")); } catch (e) {}
  if (old.k === m.key && old.src === "candle" && !process.env.FORCE) { console.log("already saved", old); return; }
  const s = new Date(m.close - 45 * 60000).toISOString(), e = new Date(m.close).toISOString();
  const cand = await t(async () => { const a = await j(`https://api.exchange.coinbase.com/products/PAXG-USD/candles?granularity=300&start=${s}&end=${e}`);
    const c = a.filter((x) => x[0] * 1000 <= m.close).sort((x, y) => y[0] - x[0])[0]; return c ? +c[4] : 0; });
  const paxNow = await t(async () => +(await j("https://api.coinbase.com/v2/prices/PAXG-USD/spot")).data.amount);
  const xauNow = await t(async () => +(await j("https://api.gold-api.com/price/XAU")).price);
  const xagNow = await t(async () => +(await j("https://api.gold-api.com/price/XAG")).price);
  let fx = await t(async () => +(await j("https://api.frankfurter.dev/v1/latest?base=USD&symbols=INR")).rates.INR);
  if (!fx) fx = await t(async () => +(await j("https://open.er-api.com/v6/latest/USD")).rates.INR);
  console.log({ cand, paxNow, xauNow, xagNow, fx });
  if (!fx) throw new Error("no fx");
  let xau = 0, src = "";
  if (cand && paxNow && xauNow) { xau = xauNow * cand / paxNow; src = "candle"; }
  else if (cand) { xau = cand; src = "candle"; }
  else if (xauNow) { xau = xauNow; src = "now"; }
  if (!xau) throw new Error("no gold price");
  const k = cand && paxNow ? cand / paxNow : 1;
  const out = { k: m.key, ig: +(xau * fx / OZ).toFixed(4), is: xagNow ? +(xagNow * k * fx / OZ).toFixed(5) : (old.is || 0), ts: m.close, src, at: Date.now() };
  fs.writeFileSync("close.json", JSON.stringify(out) + "\n");
  console.log("saved", out);
})().catch((e) => { console.error(e); process.exit(1); });
