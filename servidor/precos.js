// Baixa os preços do poe.ninja UMA vez (rodado pelo GitHub a cada 3 horas) e grava um arquivo
// compacto. O programa lê esse arquivo do GitHub: o poe.ninja nunca recebe consultas dos usuários.
// Regras do poe.ninja (poe.ninja/docs/api): identificação com contato, respeitar o cache, pouco volume.
const fs = require('fs');
const UA = 'RushPoE1/1.0 (contato: https://github.com/Astaroth213/Rush-Poe1)';
const BASE = 'https://poe.ninja/poe1/api/economy/';
const DEBUG = process.env.DEBUG === '1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(path) {
  const r = await fetch(BASE + path, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
  if (!r.ok) throw new Error(path + ' -> HTTP ' + r.status);
  return r.json();
}
const show = (t, o) => console.log('### ' + t + '\n' + JSON.stringify(o, null, 1).slice(0, 2500));
(async () => {
  const lg = await get('leagues');
  show('leagues', lg);
  const list = Array.isArray(lg) ? lg : lg.leagues || lg.items || [];
  const first = list[0] || {};
  const league = typeof first === 'string' ? first : first.name || first.id || first.displayName;
  console.log('LIGA', league);
  const EX = ['Currency', 'Fragment', 'Essence', 'Fossil', 'Scarab', 'Oil', 'DivinationCard'];
  const ST = ['UniqueWeapon', 'UniqueArmour', 'UniqueAccessory', 'UniqueFlask', 'UniqueJewel', 'SkillGem', 'DivinationCard'];
  for (const t of EX) {
    await sleep(2500);
    try { const d = await get('exchange/current/overview?league=' + encodeURIComponent(league) + '&type=' + t);
      const ls = d.lines || d.items || [];
      console.log('EX', t, 'keys', Object.keys(d), 'n', ls.length); if (DEBUG && t === 'Currency') { show('EX Currency top', Object.fromEntries(Object.entries(d).map(([k, v]) => [k, Array.isArray(v) ? v.slice(0, 2) : v]))); }
    } catch (e) { console.log('EX', t, 'ERRO', e.message); }
  }
  for (const t of ST) {
    await sleep(2500);
    try { const d = await get('stash/current/item/overview?league=' + encodeURIComponent(league) + '&type=' + t);
      const ls = d.lines || d.items || [];
      console.log('ST', t, 'keys', Object.keys(d), 'n', ls.length); if (DEBUG && (t === 'UniqueArmour' || t === 'SkillGem')) show('ST ' + t + ' top', Object.fromEntries(Object.entries(d).map(([k, v]) => [k, Array.isArray(v) ? v.slice(0, 2) : v])));
    } catch (e) { console.log('ST', t, 'ERRO', e.message); }
  }
})().catch((e) => { console.log('ERRO GERAL', e.message); process.exit(1); });
