// BoM Marine Wind Warning Summary for Western Australia (product IDW20100), parsed into days and areas.
// BoM licence: personal use or use within your organisation only.
const SRC = "https://reg.bom.gov.au/fwo/IDW20100.txt";
const MONTHS = ["january","february","march","april","may","june","july","august","september","october","november","december"];

function parse(txt) {
  const text = txt.replace(/\r/g, "");
  const issued = (/Issued at ([^\n]+)/.exec(text) || [])[1] || null;
  const year = +((/Issued at [^\n]*?(\d{4})/.exec(text) || [])[1] || new Date().getUTCFullYear());
  const issuedMonth = MONTHS.findIndex(m => new RegExp(m, "i").test(issued || ""));
  const days = [];
  const parts = text.split(/\n(?=Wind Warnings for )/);
  for (const part of parts) {
    const h = /^Wind Warnings for ([A-Za-z]+) (\d{1,2}) ([A-Za-z]+)/.exec(part);
    if (!h) continue;
    const mi = MONTHS.indexOf(h[3].toLowerCase());
    const y = issuedMonth === 11 && mi === 0 ? year + 1 : year;          // a summary issued in late December can cover early January
    const date = mi < 0 ? null : y + "-" + String(mi + 1).padStart(2, "0") + "-" + String(+h[2]).padStart(2, "0");
    const body = part.split(/\n\s*\n/)[0];                                // this day's block ends at the first blank line
    const warnings = [];
    const re = /([A-Z][A-Za-z ]*? Warning) for the following areas?:\s*([\s\S]*?)(?=\n[A-Z][A-Za-z ]*? Warning for the following|$)/g;
    let m;
    while ((m = re.exec(body))) {
      const areas = m[2].replace(/\n/g, " ").replace(/\s+and\s+/g, ", ").split(",").map(s => s.trim().replace(/\.$/, "")).filter(Boolean);
      warnings.push({ type: m[1].trim(), areas });
    }
    days.push({ label: h[1] + " " + h[2] + " " + h[3], date, warnings });
  }
  return { issued, days };
}

module.exports = async (req, res) => {
  try {
    const r = await fetch(SRC, { headers: { "User-Agent": "passage-planner (personal boating trip planner)" } });
    if (!r.ok) throw new Error("BoM answered " + r.status);
    const out = parse(await r.text());
    res.setHeader("Cache-Control", "s-maxage=600, stale-while-revalidate=1800");
    res.status(200).json(Object.assign({ source: "Bureau of Meteorology IDW20100", fetched: new Date().toISOString() }, out));
  } catch (e) {
    res.status(502).json({ error: String(e.message || e) });
  }
};
module.exports.parse = parse;
