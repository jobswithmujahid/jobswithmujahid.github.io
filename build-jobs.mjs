import fs from "node:fs";
const URL = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
const KEY = process.env.SUPABASE_SECRET_KEY || "";
if (!URL || !KEY) { console.error("Missing SUPABASE_URL or SUPABASE_SECRET_KEY"); process.exit(1); }
const headers = { apikey: KEY };
if (KEY.startsWith("eyJ")) headers.Authorization = "Bearer " + KEY;

async function getAll(table, cols, filter) {
  let rows = [], from = 0;
  const step = 250;
  while (true) {
    let part;
    for (let attempt = 1; ; attempt++) {
      const r = await fetch(`${URL}/rest/v1/${table}?select=${cols}&${filter}`, {
        headers: { ...headers, "Range-Unit": "items", Range: `${from}-${from + step - 1}` },
      });
      if (r.ok) { part = await r.json(); break; }
      const msg = `${table}: ${r.status} ${await r.text()}`;
      if (attempt >= 3) throw new Error(msg);
      console.warn("Retrying after error:", msg.slice(0, 200));
      await new Promise(res => setTimeout(res, 1500 * attempt));
    }
    rows = rows.concat(part);
    if (part.length < step) break;
    from += step;
  }
  return rows;
}

// ---- category rules (keeps categories consistent whichever agent wrote the job) ----
const CATEGORIES=["Heavy Equipment Operators","Drivers (All Vehicles)","Riggers & Lifting","Mechanics & Equipment Maintenance","Electricians & Instrument Technicians","Welders, Fitters & Fabricators","Scaffolding, Painting & Insulation","Shutdown & Industrial Services","Drilling & Well Operations","Construction Trades","General Labour & Helpers","Foremen & Supervisors","HSE & Safety","QA/QC & Inspection","Engineers","Planning, Cost & Quantity Surveying","Surveying","Geology & Mining Specialists","Design, Drafting & BIM","Document Control & Administration","HR & Training","Finance & Accounting","Procurement, Warehouse & Storekeeping","Logistics & Fleet","IT & Digital","Sales, Marketing & Business Development","Management","Camp, Catering & Facility Services","Hospitality, Tourism & Marine","Education & Teaching","Legal, Compliance & Governance","Medical & Healthcare","Security","Plant & Process Operators","Other Professions"];
const RULES=[
["Finance & Accounting",/\b(accountant|accounting|accounts (payable|receivable)|finance|financial|treasury|tax|payroll|auditor|audit|credit|debt|invest(ment|or)s?|capital markets|billing)\b/i],
["IT & Digital",/\b(software|developer|\.net|full-?stack|devops|cyber\w*|information security|network (engineer|administrator)|it (support|service|technician|specialist)|service desk|helpdesk|data (analyst|analytics|architect|scientist|engineer|management|governance|reporting)|database|sap|servicenow|erp|cloud|aiml|llm|digital|power bi|smart city|pmis|digital (engineer|specialist)|business (system|systems) analyst|systems? (administrator|analyst)|scrum)\b/i],
["Procurement, Warehouse & Storekeeping",/\b(buyer|procurement|purchasing|storekeeper|store ?keeper|warehouse|expedit(er|ing)|inventory|materials? (controller|coordinator|master)|supply chain)\b/i],
["Planning, Cost & Quantity Surveying",/\b(cost (controller|engineer|control)|planner|project controls?|pmo|proposal|estimation|(?<!capital |ngl |transport |network |strategic |power systems )planning (engineer|manager|specialist|lead|incharge|section manager)|scheduler|scheduling|quantity surveyor|qs|estimator|estimating|project cost|cost specialist|reporting (specialist|analyst)|contracts?)\b/i],
["Logistics & Fleet",/\b(logistics?|dispatcher|fleet|transport (coordinator|supervisor)|shipping|freight)\b/i],
["HSE & Safety",/\b(hse|hsse|hseq|ehs|e&s|health and safety|h&s|safety|fire (watch|fighter)|wpr|work permit|environmental (officer|specialist|engineer))\b/i],
["QA/QC & Inspection",/\b(qa\/?qc|qc|quality (control|assurance|engineer|inspector|specialist|lead|manager)|inspector|inspection|ndt)\b/i],
["HR & Training",/\b(hr|human resources?|recruit(er|ment)|talent|training|trainer|learning)\b/i],
["Sales, Marketing & Business Development",/\b(sales|marketing|public relations|communications?|business develop(e)?ment|key account|copywriter|customer (success|service)|account manager|wholesales?|outdoor sales)\b/i],
["Design, Drafting & BIM",/\b(draftsman|drafter|drafting|cad (operator|designer)|bim|architect|graphic designer|designer|creative design|landscape|design (manager|head|director|lead)|head of [a-z ]*design)\b/i],
["Surveying",/\b(surveyor|survey (engineer|technician)|geomatics|land survey)\b/i],
["Geology & Mining Specialists",/\b(geolog(ist|ical)|mining engineer|mine (planner|planning|manager)|geotechnical|exploration|drill (and|&) blast|sedimentologist|reservoir geologist)\b/i],
["Drilling & Well Operations",/\b(driller|drilling|well (intervention|operations)|rigless|workover|drill (mechanic|rig))\b/i],
["Riggers & Lifting",/\b(rigger|banksman|signalman|rigging)\b/i],
["Drivers (All Vehicles)",/\b(driver|chauffeur)\b/i],
["Mechanics & Equipment Maintenance",/\b(mechanic|tire technician|tyre|workshop|auto electrician|lube|service technician|maintenance technician)\b/i],
["Electricians & Instrument Technicians",/\b(electrician|instrument(ation)? technician|pcst|hvac technician|cable technician|electrical technician|technician,? sagman|sagman technician)\b/i],
["Welders, Fitters & Fabricators",/\b(welder|fitter|fabricator|pipe ?fitter|machinist|lathe|millwright|boilermaker)\b/i],
["Scaffolding, Painting & Insulation",/\b(scaffold(er|ing)?|painter|painting|blasting|coating (supervisor|incharge|technician|foreman)|insulat(or|ion)|fireproofing)\b/i],
["Shutdown & Industrial Services",/\b(hydro-?jett(er|ing)|high pressure jetting|water jetting|super sucker|bolt torque|breathing apparatus|n2 technician|tank clean|steam boiler)\b/i],
["Heavy Equipment Operators",/\b(excavator|bulldozer|dozer|loader|grader|roller|compactor|backhoe|skid ?steer|crane|boom truck|boom lift|manlift|man lift|forklift|telehandler|dump truck|haul truck|paver|heavy equipment)\b/i],
["Plant & Process Operators",/\b(operators?|pcos|boiler|control room)\b/i],
["Construction Trades",/\b(mason|carpenter|steel fixer|plumber|tiler|plasterer|shuttering|bricklayer|joiner|rebar)\b/i],
["General Labour & Helpers",/\b(helper|labou?rer|labou?r|truck assistant|cleaner|general worker)\b/i],
["Hospitality, Tourism & Marine",/\b(divemaster|dive operations|boat captain|water sport|adventure|openwater|guest|hotel|hospitality|reception and retail|concierge|lifeguard|chef|sous chef|waiter|waitress|restaurant|barista|bartender|catering|front office)\b/i],
["Camp, Catering & Facility Services",/\b(camp boss|housekeeping|cook|kitchen|facilit(y|ies)|fm|building administrator|janitor|laundry|steward|biscat)\b/i],
["Document Control & Administration",/\b(document controller|document control|doc(ument)? management|secretary|receptionist|clerk|data entry|executive assistant|personal assistant|administrative|office (assistant|administrator)|administrator|archivist|writer|editor)\b/i],
["Security",/\b(security|guard|surveillance)\b/i],
["Foremen & Supervisors",/\b(foreman|supervisor|superintendent|team leader|incharge|in-charge|charge ?hand)\b/i],
["Education & Teaching",/\b(teacher|school principal|instructional designer|curator|lecturer|academic|instructor)\b/i],
["Legal, Compliance & Governance",/\b(counsel|legal|lawyer|compliance|governance|grc|litigation|paralegal)\b/i],
["Management",/\b(project manager|construction manager|general manager|operations manager|manager|director|head of|vice president|deputy)\b/i],
["Engineers",/\b(engineer|engineers|engineering|expert|rolling stock|scada|hydraulic|modell?er|traction|gis|manufacturing)\b/i],
["Document Control & Administration",/\b(coordinator|intern)\b/i],
["Medical & Healthcare",/\b(doctor|physician|nurse|medical|paramedic|pharmacist|clinic|healthcare|dentist)\b/i],
];
function classify(title,agentCat){
  const t=String(title||"");
  for(const [cat,rx] of RULES) if(rx.test(t)) return cat;
  return CATEGORIES.includes(agentCat)?agentCat:"Other Professions";
}


// ---- "Saudi National" / "UAE National" in a title means the job is for citizens only ----
const ONLY = { saudi: "Saudi nationals only", uae: "UAE citizens only", emirati: "UAE citizens only", omani: "Omani nationals only", kuwaiti: "Kuwaiti nationals only", qatari: "Qatari nationals only", bahraini: "Bahraini nationals only" };
function detectOnly(title, agentValue) {
  const m = (String(agentValue || "") + " | " + String(title || "")).match(/\b(saudi|uae|emirati|omani|kuwaiti|qatari|bahraini)\s*(national|citizen)s?\b/i);
  return m ? ONLY[m[1].toLowerCase()] : "";
}
function fnv(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const stripHtml = t => String(t || "").replace(/<br\s*\/?>|<\/(p|li|div)>/gi, "\n").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/[ \t]+\n/g, "\n").trim();
const nm = s => /^(not\s*mention(ed)?|unknown|n\/?a|-+)$/i.test(String(s || "").trim()) ? "" : String(s || "").trim();
const nkey = s => String(s || "").toLowerCase().replace(/\(.*?\)/g, "").replace(/&/g, "and").replace(/\b(ltd|llc|limited|co|company|inc|group|holding|holdings)\b\.?/g, "").replace(/[^a-z0-9]/g, "");

let rows;
try {
  rows = await getAll("jobs", "job_key,title,company,city,country,category,min_exp,restricted_to,apply_url,description", "status=eq.active&order=id.asc");
} catch (e) {
  console.warn("Could not load descriptions, trying without them:", e.message.slice(0, 300));
  try { rows = await getAll("jobs", "job_key,title,company,city,country,category,min_exp,restricted_to,apply_url", "status=eq.active&order=id.asc"); }
  catch (e2) { console.error(e2.message); process.exit(1); }
}
if (rows.length === 0) { console.log("No active jobs found. Keeping the old files."); process.exit(0); }

const KNOWN_LOGOS = {"Alfanar": "logo-alfanar.png", "Jac Rijk Al-Rushaid": "logo-jac-rijk.png", "EPSA": "logo-epsa.png", "ABIS (Al Barrak Industrial Services)": "logo-abis.png", "Bechtel": "logo-bechtel.png", "Saipem": "logo-saipem.png", "Maaden": "logo-maaden.png", "Saudi Aramco": "logo-aramco.png", "SABIC": "logo-sabic.png", "Red Sea Global": "logo-redsea.png", "Worley": "logo-worley.png", "AMAK": "logo-amak.png", "Nesma & Partners": "logo-nesma.png", "Tamimi": "logo-tamimi.png", "Darkstone": "logo-darkstone.png", "Almarai": "logo-almarai.png", "Bahri": "logo-bahri.png", "BAFCO": "logo-bafco.png", "Careem": "logo-careem.png", "AMHEC": "logo-amhec.png", "Yamama Cement": "logo-yamama.png", "AL-AYUNI Investment & Contracting Co.": "logo-al-ayuni.png", "Arabian Construction Company": "logo-arabian-construction.png", "Six Construct": "logo-six-construct.png", "Mubarak Marine": "logo-mubarak-marine.png", "Gulf Drilling International Ltd. (GDI)": "logo-gdi.png", "DOPET": "logo-dopet.png", "SADAFCO": "logo-sadafco.png", "Nakilat SvitzerWijsmuller (NSW)": "logo-nsw.png", "EGA": "logo-ega.png", "Larsen & Toubro": "logo-larsen-toubro.png", "SAPAC": "logo-sapac.png", "NMDC Group": "logo-nmdc.png", "Parsons": "logo-parsons.png", "Galfar Qatar": "logo-galfar.png", "Savola Group": "logo-savola.png", "Al Ain Farms": "logo-al-ain-farms.png", "Milaha": "logo-milaha.png", "JAL International": "logo-jal.png", "SPCC (Southern Province Cement Company)": "logo-spcc.png"};
const DEFAULT_KW = {"Larsen & Toubro": "lnt, l&t, l and t, larsen, toubro", "Saudi Aramco": "aramco, saudi aramco", "Maaden": "ma'aden, maaden", "ABIS (Al Barrak Industrial Services)": "abis, albarrak, al barrak", "Jac Rijk Al-Rushaid": "jac rijk, rushaid, alrushaid", "Red Sea Global": "rsg, red sea", "Gulf Drilling International Ltd. (GDI)": "gdi, gulf drilling", "Nakilat SvitzerWijsmuller (NSW)": "nsw, nakilat, svitzer", "SPCC (Southern Province Cement Company)": "spcc, southern province cement", "EGA": "emirates global aluminium, ega", "AL-AYUNI Investment & Contracting Co.": "ayuni, alayuni, al ayuni", "Yamama Cement": "yamama, yamamah", "Nesma & Partners": "nesma", "Tamimi": "abdul mohsen al tamimi, al tamimi", "AMAK": "amak, al masane al kobra", "AMHEC": "amhec, arabian machinery", "DOPET": "dopet, doha petroleum", "SADAFCO": "sadafco, saudia dairy", "Arabian Construction Company": "acc, arabian construction", "Al Ain Farms": "al ain farms", "NMDC Group": "nmdc", "DP World": "dpw, dp world", "ACWA Power": "acwa", "Power International Holding": "pih, power international"};
let companies = [];
async function loadCompanies() {
  let rows;
  try { rows = await getAll("companies", "name,logo_url,careers_url,keywords", "active=eq.true&order=name.asc"); }
  catch (e) { rows = await getAll("companies", "name,logo_url,careers_url", "active=eq.true&order=name.asc"); }   // keywords column not added yet
  return rows.map(c => ({ name: c.name, logo: c.logo_url || KNOWN_LOGOS[c.name] || "", url: c.careers_url || "", kw: [DEFAULT_KW[c.name], c.keywords].filter(Boolean).join(", ") }));
}
try { companies = await loadCompanies(); } catch (e) { console.warn("Companies table not readable, continuing without it:", e.message); }
// ---- copy logos that live elsewhere (e.g. Supabase Storage) into this repo, so visitors load them from GitHub ----
async function syncLogos(list) {
  fs.mkdirSync("logos", { recursive: true });
  let src = {};
  try { src = JSON.parse(fs.readFileSync("logos/_sources.json", "utf8")); } catch {}
  const EXT = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/svg+xml": "svg", "image/gif": "gif" };
  for (const c of list) {
    if (!/^https?:\/\//i.test(c.logo)) continue;
    const slug = String(c.name).toLowerCase().replace(/\(.*?\)/g, "").replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "company";
    const existing = fs.readdirSync("logos").find(f => f.startsWith(slug + "."));
    if (existing && src[slug] === c.logo) { c.logo = "logos/" + existing; continue; }
    try {
      const r = await fetch(c.logo);
      const ext = EXT[(r.headers.get("content-type") || "").split(";")[0].trim()];
      if (!r.ok || !ext) throw new Error("status " + r.status + (ext ? "" : ", not an image"));
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length > 400000) throw new Error("file is over 400 KB");
      if (existing && !existing.endsWith("." + ext)) fs.unlinkSync("logos/" + existing);
      fs.writeFileSync(`logos/${slug}.${ext}`, buf);
      src[slug] = c.logo; c.logo = `logos/${slug}.${ext}`;
    } catch (e) {
      console.warn("Logo copy failed for", c.name, "-", e.message);
      if (existing) c.logo = "logos/" + existing;   // keep the older copy; otherwise the original link stays
    }
  }
  fs.writeFileSync("logos/_sources.json", JSON.stringify(src));
}
await syncLogos(companies);

const canon = new Map(companies.map(c => [nkey(c.name), c.name]));

// same company + same title + same link = one listing (different link or ID = a different job)
const groups = new Map();
for (const j of rows) {
  const company = canon.get(nkey(j.company)) || j.company;
  const rec = { ...j, company, city: nm(j.city), country: nm(j.country), description: stripHtml(j.description), only: detectOnly(j.title, j.restricted_to) };
  const gk = [company, j.title, j.apply_url || j.job_key].map(x => String(x || "").trim().toLowerCase().replace(/\s+/g, " ")).join("|");
  const g = groups.get(gk);
  if (!g) groups.set(gk, { rep: rec, n: 1 });
  else { g.n++; if (rec.description.length > g.rep.description.length) g.rep.description = rec.description; }
}

const SHARDS = 32, shards = Array.from({ length: SHARDS }, () => ({}));
const clean = t => String(t || "").replace(/\s+/g, " ").trim();
const jobs = [];
for (const { rep: j, n } of groups.values()) {
  const d = clean(j.description);
  jobs.push({
    id: j.job_key, title: j.title, company: j.company, city: j.city || "", country: j.country || "",
    category: classify(j.title, j.category), min_exp: j.min_exp || 0, only: j.only, apply_url: j.apply_url,
    snippet: d.length > 150 ? d.slice(0, 150).trim() + "…" : d, ...(n > 1 ? { openings: n } : {}),
  });
  if (j.description) shards[fnv(j.job_key) % SHARDS][j.job_key] = j.description;
}

fs.mkdirSync("d", { recursive: true });
shards.forEach((s, i) => fs.writeFileSync(`d/${i}.json`, JSON.stringify(s)));
fs.writeFileSync("jobs.json", JSON.stringify({ updated: new Date().toISOString(), companies, jobs }));
console.log("Wrote", jobs.length, "listings from", rows.length, "postings,", companies.length, "companies");
