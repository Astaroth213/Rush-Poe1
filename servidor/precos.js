// Coletor de preços do Rush PoE 1.
// Roda só no GitHub (a cada 3 horas): faz poucas consultas ao poe.ninja, uma por categoria, com
// pausa entre elas, identificação com contato e ETag (If-None-Match). Grava um arquivo compacto
// que o programa baixa do GitHub; os computadores dos usuários nunca consultam o poe.ninja.
// Regras seguidas: https://poe.ninja/docs/api (somente endpoints de economia).
const fs = require('fs');
const UA = 'RushPoE1/1.0 (contato: https://github.com/Astaroth213/Rush-Poe1)';
const BASE = 'https://poe.ninja/poe1/api/economy/';
const OUT = process.argv[2] || 'precos.json';
const PREV = process.argv[3];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let prev = null;
try { if (PREV && fs.existsSync(PREV)) prev = JSON.parse(fs.readFileSync(PREV, 'utf8')); const c = PREV && PREV.replace(/\.json$/, '-cache.json'); if (prev && c && fs.existsSync(c)) Object.assign(prev, JSON.parse(fs.readFileSync(c, 'utf8'))); } catch { prev = null; }
const etags = {}, raw = {};
let pedidos = 0, iguais = 0;
async function get(path, key) {
  const h = { 'User-Agent': UA, Accept: 'application/json' };
  const old = prev && prev.etag && prev.etag[key];
  if (old && prev.part && prev.part[key]) h['If-None-Match'] = old;
  pedidos++;
  const r = await fetch(BASE + path, { headers: h });
  if (r.status === 304) { iguais++; etags[key] = old; return null; }
  if (r.status === 429) throw new Error('poe.ninja pediu para esperar (429); paro aqui');
  if (!r.ok) throw new Error(path + ' -> HTTP ' + r.status);
  const e = r.headers.get('etag'); if (e) etags[key] = e;
  return r.json();
}
const r1 = (x) => Math.round(x * 100) / 100;
(async () => {
  let lg = await get('leagues', 'leagues');
  if (!lg) lg = prev.part.leagues; raw.leagues = lg;
  const ligas = (Array.isArray(lg) ? lg : []).map((l) => l.id || l.name).filter(Boolean);
  const liga = ligas[0];
  if (!liga) throw new Error('lista de ligas vazia');
  const out = { liga, ligas, data: new Date().toISOString(), div: 0, cat: {}, gemas: [], unicos: [], fonte: 'poe.ninja' };
  const EX = [['Currency', 'Moedas'], ['Fragment', 'Fragmentos'], ['Essence', 'Essências'], ['Fossil', 'Fósseis'], ['Resonator', 'Ressonadores'], ['Oil', 'Óleos'], ['Scarab', 'Escaravelhos'], ['DeliriumOrb', 'Orbes de Delírio'], ['Omen', 'Presságios'], ['DivinationCard', 'Cartas de adivinhação']];
  for (const [t] of EX) {
    await sleep(3000);
    try {
      const d = await get('exchange/current/overview?league=' + encodeURIComponent(liga) + '&type=' + t, 'ex_' + t);
      if (!d) { out.cat[t] = prev.part['ex_' + t] || []; if (t === 'Currency') out.div = prev.div; raw['ex_' + t] = out.cat[t]; console.log('igual', t); if (out.cat[t].length) continue; }
      else {
      const names = {}; (d.items || (d.core && d.core.items) || []).forEach((i) => { names[i.id] = i.name; });
      if (d.core && d.core.items) d.core.items.forEach((i) => { names[i.id] = i.name; });
      if (t === 'Currency' && d.core && d.core.rates && d.core.rates.divine) out.div = r1(1 / d.core.rates.divine);
      out.cat[t] = (d.lines || []).filter((l) => names[l.id] && l.primaryValue > 0)
        .map((l) => [names[l.id], r1(l.primaryValue), l.sparkline && l.sparkline.totalChange != null ? Math.round(l.sparkline.totalChange) : null]);
      }
      if (!out.cat[t].length) {
        // Alguns tipos (ex.: Scarab) podem vir vazios no câmbio; tenta a lista de itens (1 consulta extra, só quando precisa)
        console.log('vazio no câmbio', t, d ? 'chaves: ' + Object.keys(d).join(',') + ' linhas: ' + (d.lines || []).length : '(cache)');
        await sleep(3000);
        const s2 = await get('stash/current/item/overview?league=' + encodeURIComponent(liga) + '&type=' + t, 'st2_' + t);
        const L2 = s2 ? (s2.lines || []) : ((prev && prev.part && prev.part['st2_' + t]) || []);
        if (s2) raw['st2_' + t] = L2.map((l) => ({ name: l.name, chaosValue: l.chaosValue, sparkLine: l.sparkLine }));
        out.cat[t] = L2.filter((l) => l.name && l.chaosValue > 0).map((l) => [l.name, r1(l.chaosValue), l.sparkLine && l.sparkLine.totalChange != null ? Math.round(l.sparkLine.totalChange) : null]);
      }
      raw['ex_' + t] = out.cat[t];
      console.log('ok', t, out.cat[t].length);
    } catch (e) { console.log('falhou', t, e.message); if (/429/.test(e.message)) break; }
  }
  const ST = ['UniqueWeapon', 'UniqueArmour', 'UniqueAccessory', 'UniqueFlask', 'UniqueJewel', 'SkillGem'];
  for (const t of ST) {
    await sleep(3000);
    try {
      const d = await get('stash/current/item/overview?league=' + encodeURIComponent(liga) + '&type=' + t, 'st_' + t);
      if (!d) { const p = prev.part['st_' + t]; if (t === 'SkillGem') out.gemas = p; else out.unicos.push(...p); raw['st_' + t] = p; console.log('igual', t); continue; }
      const L = d.lines || [];
      if (t === 'SkillGem') {
        const g = {};
        L.forEach((l) => { if (l.corrupted || !l.name || !(l.chaosValue > 0)) return; const x = g[l.name] || (g[l.name] = [l.name, Infinity, null]);
          x[1] = Math.min(x[1], l.chaosValue); if (l.gemLevel === 20 && l.gemQuality === 20) x[2] = r1(l.chaosValue); });
        out.gemas = Object.values(g).map((x) => [x[0], r1(x[1]), x[2]]);
        raw['st_' + t] = out.gemas;
      } else {
        const u = {};
        L.forEach((l) => { if (!l.name || !(l.chaosValue > 0) || (l.links && l.links >= 5)) return; const k = l.name;
          if (!u[k] || l.chaosValue < u[k][2]) u[k] = [l.name, l.baseType || '', r1(l.chaosValue), l.sparkLine && l.sparkLine.totalChange != null ? Math.round(l.sparkLine.totalChange) : null, (l.listingCount || l.count || 0) < 5 ? 1 : 0, t]; });
        out.unicos.push(...Object.values(u));
        raw['st_' + t] = Object.values(u);
      }
      console.log('ok', t, L.length);
    } catch (e) { console.log('falhou', t, e.message); if (/429/.test(e.message)) break; }
  }
  if (!out.div && prev) out.div = prev.div;
  const total = Object.values(out.cat).reduce((n, a) => n + a.length, 0) + out.gemas.length + out.unicos.length;
  if (total < 200) throw new Error('poucos preços (' + total + '); mantenho o arquivo anterior');
  fs.writeFileSync(OUT, JSON.stringify(out));
  // ETags e respostas guardadas à parte, só para a próxima coleta (o programa não baixa este arquivo)
  fs.writeFileSync(OUT.replace(/\.json$/, '-cache.json'), JSON.stringify({ etag: etags, part: raw }));
  console.log('Liga', liga, '| itens', total, '| consultas', pedidos, '| sem mudança (304)', iguais, '| 1 divine =', out.div, 'chaos');
})().catch((e) => { console.log('ERRO', e.message); process.exit(1); });
