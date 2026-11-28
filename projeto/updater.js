// Atualiza os dados do jogo (gemas, atributos, bancada, essências, áreas) a partir
// dos repositórios públicos do Path of Building Community (MIT) e Exile Leveling (MIT).
const POB = 'https://raw.githubusercontent.com/PathOfBuildingCommunity/PathOfBuilding/dev/src/Data/';
const EL = 'https://raw.githubusercontent.com/HeartofPhos/exile-leveling/main/common/data/json/';
const ELR = 'https://raw.githubusercontent.com/HeartofPhos/exile-leveling/main/common/data/routes/';
const BASE_FILES = ['amulet','axe','belt','body','boots','bow','claw','dagger','gloves','helmet','mace','quiver','ring','shield','staff','sword','wand'];
const CLS = ['Marauder','Witch','Scion','Ranger','Duelist','Shadow','Templar'];
const strip = (n) => String(n || '').replace(/ Support$/, '').trim();
const strs = (s) => [...String(s).matchAll(/"([^"]*)"/g)].map((m) => m[1]);
const reF = (body, k) => { const m = body.match(new RegExp(k + ' = "([^"]*)"')); return m ? m[1] : null; };

function parseGemsLua(src) {
  const E = {};
  for (const m of src.matchAll(/\["([^"]+)"\] = \{([\s\S]*?)\n\t\},/g)) {
    const key = m[1], body = m[2];
    const rq = {}; for (const k of ['reqStr', 'reqDex', 'reqInt']) { const x = body.match(new RegExp(k + ' = (\\d+)')); rq[k] = x ? +x[1] : 0; }
    const mx = Math.max(rq.reqStr, rq.reqDex, rq.reqInt);
    const col = mx === 0 ? 'W' : rq.reqStr === mx ? 'R' : rq.reqDex === mx ? 'G' : 'B';
    E[key] = { name: reF(body, 'name'), gameId: reF(body, 'gameId'), variant: reF(body, 'variantId') || '', sup: /support = true/.test(body), vaal: /vaal = true/.test(body), tags: reF(body, 'tagString') || '', col };
  }
  return E;
}

function buildGemList(gemsLua, elGems) {
  const E = parseGemsLua(gemsLua);
  const reqByName = {}, reqById = {};
  for (const [k, v] of Object.entries(elGems)) { reqById[k] = v.required_level; if (!/Royale/.test(k)) reqByName[strip(v.name)] = v.required_level; }
  const out = [], seen = new Set();
  for (const [key, e] of Object.entries(E)) {
    const n = strip(e.name); if (!n || seen.has(n)) continue;
    let kind = 0, base = '';
    if (n.startsWith('Awakened ')) { kind = 3; base = strip(n.slice(9)); }
    else if (['Empower', 'Enlighten', 'Enhance'].includes(n.split(' ')[0])) kind = 4;
    else if (e.vaal || n.startsWith('Vaal ')) { kind = 2; base = n.startsWith('Vaal ') ? n.slice(5) : ''; }
    else if (/Alt[A-Z]?$/.test(e.variant) && E[e.gameId]) { const b = strip(E[e.gameId].name); if (b && b !== n) { kind = 1; base = b; } }
    let r = reqByName[n];
    if (r == null) r = reqById[key];
    if (r == null && e.gameId) r = reqById[e.gameId];
    if (r == null && base) r = reqByName[base];
    if (kind === 3) r = r == null ? 72 : r;
    if (kind === 1 || kind === 2) { const rb = reqByName[base]; if (rb != null) r = rb; }
    seen.add(n); out.push([n, r == null ? null : r, e.sup ? 1 : 0, kind, base, e.tags, e.col]);
  }
  return out.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
}

function buildGemSrc(quests, elGems) {
  const out = {};
  for (const v of Object.values(quests)) {
    const act = parseInt(v.act, 10); if (!(act >= 1 && act <= 10)) continue;
    for (const o of Object.values(v.reward_offers || {})) for (const t of ['quest', 'vendor']) for (const [gid, info] of Object.entries(o[t] || {})) {
      if (!elGems[gid]) continue; let m = 0;
      for (const c of info.classes || []) { const i = CLS.indexOf(c); if (i >= 0) m |= 1 << i; }
      if (!m) continue;
      const npc = t === 'quest' ? o.quest_npc : info.npc;
      (out[strip(elGems[gid].name).toLowerCase()] ||= []).push([act, v.name, npc || '', t === 'quest' ? 0 : 1, m]);
    }
  }
  for (const k in out) out[k].sort((a, b) => a[0] - b[0] || a[3] - b[3]);
  return out;
}

function buildBench(areas) {
  const B = [];
  for (const v of Object.values(areas)) { const a = parseInt(v.act, 10); if (a <= 10) for (const r of v.crafting_recipes || []) B.push([a, v.name, r]); }
  return B.sort((x, y) => x[0] - y[0] || (x[1] < y[1] ? -1 : 1) || (x[2] < y[2] ? -1 : 1));
}

function buildAreas(areas) {
  const o = {};
  for (const [id, v] of Object.entries(areas)) o[id] = [parseInt(v.act, 10), v.name, v.is_town_area ? 1 : 0];
  return o;
}

function buildCraft(baseSrcs, modExplicit, modMaster, essence) {
  const SKIP = new Set(['Flask', 'Jewel', 'Graft', 'Tincture', 'Fishing Rod', 'Wickerman', 'Abyss Jewel', 'Cluster Jewel']);
  const bases = [];
  for (const src of baseSrcs) for (const m of src.matchAll(/itemBases\["([^"]+)"\] = \{([\s\S]*?)\n\}/g)) {
    const body = m[2], t = body.match(/\btype = "([^"]+)"/); if (!t || SKIP.has(t[1]) || /hidden = true/.test(body)) continue;
    const tg = body.match(/tags = \{([\s\S]*?)\}/), tags = tg ? [...tg[1].matchAll(/(\w+) = true/g)].map((x) => x[1]) : [];
    const rl = body.match(/req = \{[^}]*level = (\d+)/);
    bases.push([m[1], t[1], rl ? +rl[1] : 1, tags]);
  }
  bases.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const alltags = new Set(bases.flatMap((b) => b[3]));
  const mods = {};
  for (const m of modExplicit.matchAll(/^\t\["([^"]+)"\] = \{ (.*?) \},?$/gm)) {
    const body = m[2], ty = body.match(/type = "(Prefix|Suffix)"/); if (!ty) continue;
    const head = body.split('statOrder')[0], aff = head.match(/affix = "([^"]*)"/);
    let texts = strs(head).filter((x) => x !== ty[1]); if (aff) { const i = texts.indexOf(aff[1]); if (i >= 0) texts.splice(i, 1); }
    const wk = body.match(/weightKey = \{(.*?)\}/), wv = body.match(/weightVal = \{(.*?)\}/);
    const keys = wk ? strs(wk[1]) : [], vals = wv ? (wv[1].match(/-?\d+/g) || []).map(Number) : [];
    const g = body.match(/group = "([^"]+)"/), lv = body.match(/level = (\d+)/);
    mods[m[1]] = { t: ty[1], g: g ? g[1] : m[1], l: lv ? +lv[1] : 1, x: texts.join(' / '), w: keys.map((k, i) => [k, vals[i]]) };
  }
  const W = new Map(), wl = [], spawn = [];
  for (const v of Object.values(mods)) {
    if (!v.w.some(([k, val]) => val > 0 && alltags.has(k))) continue;
    const sig = JSON.stringify(v.w); if (!W.has(sig)) { W.set(sig, wl.length); wl.push([v.w.map((p) => p[0]), v.w.map((p) => p[1])]); }
    spawn.push([v.t === 'Prefix' ? 0 : 1, v.g, v.l, v.x, W.get(sig)]);
  }
  const TY = new Map(), tyl = [], bench = [];
  for (const m of modMaster.matchAll(/^\t\{ (.*?) \},?$/gm)) {
    const body = m[1], ty = body.match(/type = "(Prefix|Suffix)"/); if (!ty) continue;
    const head = body.split('statOrder')[0], aff = head.match(/affix = "([^"]*)"/), mt = head.match(/modTags = \{(.*?)\}/);
    const tagsL = mt ? new Set(strs(mt[1])) : new Set();
    const texts = strs(head).filter((x) => x !== ty[1] && x !== (aff && aff[1]) && !tagsL.has(x));
    const tp = body.match(/types = \{(.*?)\}, \}/) || body.match(/types = \{(.*?)\}/);
    const types = tp ? [...tp[1].matchAll(/\["([^"]+)"\] = true/g)].map((x) => x[1]).sort() : [];
    if (!types.length || !texts.length) continue;
    const sig = types.join('|'); if (!TY.has(sig)) { TY.set(sig, tyl.length); tyl.push(types); }
    const g = body.match(/group = "([^"]+)"/), lv = body.match(/level = (\d+)/);
    bench.push([ty[1] === 'Prefix' ? 0 : 1, g ? g[1] : '', lv ? +lv[1] : 1, texts.join(' / '), TY.get(sig)]);
  }
  const ess = {};
  for (const m of essence.matchAll(/\["[^"]+"\] = \{ name = "([^"]+)", type = (\d+), tier = (\d+), mods = \{(.*?)\}, \}/g)) {
    for (const x of m[4].matchAll(/\["([^"]+)"\] = "([^"]+)"/g)) { const mm = mods[x[2]]; if (mm) (ess[x[1]] ||= []).push([m[1], +m[3], mm.g, mm.x, mm.l]); }
  }
  return { bases, mods: spawn, w: wl, bench, bt: tyl, ess };
}

// get(url) -> Promise<string>
async function atualizar(get, log = () => {}) {
  const txt = async (u) => { log('Baixando ' + u.split('/').pop()); return await get(u); };
  const json = async (u) => JSON.parse(await txt(u));
  const [gemsLua, elGems, quests, areas, modExplicit, modMaster, essence] = await Promise.all([
    txt(POB + 'Gems.lua'), json(EL + 'gems.json'), json(EL + 'quests.json'), json(EL + 'areas.json'),
    txt(POB + 'ModExplicit.lua'), txt(POB + 'ModMaster.lua'), txt(POB + 'Essence.lua')]);
  const baseSrcs = await Promise.all(BASE_FILES.map((f) => txt(POB + 'Bases/' + f + '.lua')));
  const routes = await Promise.all([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => txt(ELR + 'act-' + n + '.txt')));
  const qn = {}; for (const [k, v] of Object.entries(quests)) qn[k] = v.name;
  log('Processando dados');
  const data = { gl: buildGemList(gemsLua, elGems), gs: buildGemSrc(quests, elGems), bench: buildBench(areas), areas: buildAreas(areas), craft: buildCraft(baseSrcs, modExplicit, modMaster, essence), routes, qn, date: new Date().toISOString() };
  if (data.gl.length < 300 || data.craft.mods.length < 500 || Object.keys(data.areas).length < 100 || data.routes.some((r) => !/\{enter\|/.test(r))) throw new Error('Dados incompletos; atualização cancelada.');
  return data;
}

module.exports = { atualizar, buildGemList, buildGemSrc, buildBench, buildAreas, buildCraft };
