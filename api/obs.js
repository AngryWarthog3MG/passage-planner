// Latest BoM weather station readings for the Perth coast.
// Source: Bureau of Meteorology product IDW60920 (WA observations, updated every 10 minutes).
// BoM licence: personal use or use within your organisation only. Publishing to others needs a BoM Registered User agreement.
const SRC = "https://reg.bom.gov.au/fwo/IDW60920.xml";
const BOX = { latMin: -32.75, latMax: -31.25, lonMin: 115.2, lonMax: 115.95 };
const attr = (s, n) => { const m = new RegExp('(?:^|\\s)' + n + '="([^"]*)"').exec(s); return m ? m[1] : null; };
const elem = (body, type) => { const m = new RegExp('<element\\b[^>]*\\btype="' + type + '"[^>]*>([^<]*)<').exec(body); return m ? m[1].trim() : null; };
const num = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };

function parse(xml) {
  const out = [];
  const re = /<station\b([^>]*)>([\s\S]*?)<\/station>/g;
  let m;
  while ((m = re.exec(xml))) {
    const lat = num(attr(m[1], "lat")), lon = num(attr(m[1], "lon"));
    if (lat === null || lon === null || lat < BOX.latMin || lat > BOX.latMax || lon < BOX.lonMin || lon > BOX.lonMax) continue;
    const p = /<period\b([^>]*)>([\s\S]*?)<\/period>/.exec(m[2]);
    if (!p) continue;
    const wind = num(elem(p[2], "wind_spd")), gust = num(elem(p[2], "wind_gust_spd"));
    if (wind === null) continue;
    out.push({ name: attr(m[1], "stn-name") || attr(m[1], "description") || "Station", lat, lon, time: attr(p[1], "time-local"),
      wind, gust: gust === null ? wind : gust, dir: elem(p[2], "wind_dir"), deg: num(elem(p[2], "wind_dir_deg")) });
  }
  return out;
}

module.exports = async (req, res) => {
  try {
    const r = await fetch(SRC, { headers: { "User-Agent": "passage-planner (personal boating trip planner)" } });
    if (!r.ok) throw new Error("BoM answered " + r.status);
    const stations = parse(await r.text());
    res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");
    res.status(200).json({ source: "Bureau of Meteorology IDW60920", fetched: new Date().toISOString(), stations });
  } catch (e) {
    res.status(502).json({ error: String(e.message || e) });
  }
};
module.exports.parse = parse;
