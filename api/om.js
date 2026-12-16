// Forecast relay: fetches Open-Meteo on the app's behalf and lets Vercel's edge keep the answer,
// so a phone on a shared mobile connection is not held to that connection's request allowance.
const ALLOW = [
  /^https:\/\/api\.open-meteo\.com\/v1\/(forecast|elevation)\?[\w\-.,%=&:+]+$/,
  /^https:\/\/marine-api\.open-meteo\.com\/v1\/marine\?[\w\-.,%=&:+]+$/
];
module.exports = async (req, res) => {
  const u = String((req.query && req.query.u) || "");
  if (req.method !== "GET" || u.length > 6000 || !ALLOW.some(r => r.test(u))) {
    res.status(400).json({ error: true, reason: "Not a forecast address this relay serves." });
    return;
  }
  try {
    const r = await fetch(u, { headers: { "User-Agent": "passage-planner (personal use)" } });
    const body = await r.text();
    res.status(r.status);
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    // terrain heights never change; forecasts are reused for 30 minutes; refusals are never kept
    res.setHeader("Cache-Control", !r.ok ? "no-store" : /\/elevation\?/.test(u) ? "public, s-maxage=2592000, max-age=86400" : "public, s-maxage=1800, max-age=0");
    res.send(body);
  } catch (e) {
    res.status(502).json({ error: true, reason: "The forecast service could not be reached from the relay." });
  }
};
