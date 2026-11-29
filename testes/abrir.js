// Abre a página num Chrome de verdade, imitando o programa (com e sem o .exe novo),
// e falha se aparecer qualquer erro ou se a página não terminar de carregar.
// Uso: node testes/abrir.js <caminho-do-chrome>
const path = require('path');
const puppeteer = require('puppeteer-core');
const arquivo = 'file://' + path.join(__dirname, '..', 'Rush_PoE1.html');
const base = `window.poeApp={onLog(cb){window.__l=cb},onCmd(){},status(){return Promise.resolve({ok:true})},pickLog(){},toggleOverlay(){},cmd(){},
getClip(){return Promise.resolve(false)},setClip(o){return Promise.resolve(o)},onItem(){},dataSync(){return null},updateData(){},installPage(){},resetPage(){},
pageCustom(){return false},checkUpdate(){return Promise.resolve({ok:true,nova:false,atual:'0'})},onPageUpdated(){}`;
const novo = `,overlayOpts(){return Promise.resolve({})},overlayGet(){return Promise.resolve({op:0.9,ct:false})},onOvCt(){},appVersion(){return '99.0.0'},installUpdate(){return Promise.resolve({ok:false})},onInstProg(){}`;
const casos = [
  ['navegador (sem programa)', ''],
  ['programa antigo', base + '};'],
  ['programa novo', base + novo + '};'],
];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.argv[2], headless: true, args: ['--no-sandbox'] });
  let erros = 0;
  for (const [nome, stub] of casos) for (const hash of ['', '#overlay']) {
    const pg = await b.newPage();
    const e = [];
    pg.on('pageerror', (x) => e.push(String(x.message || x)));
    if (stub) await pg.evaluateOnNewDocument(stub);
    await pg.goto(arquivo + hash, { waitUntil: 'load' });
    await new Promise((r) => setTimeout(r, 1200));
    const pronto = await pg.evaluate(() => !!window.__rushReady);
    const rotulo = nome + (hash ? ' / overlay' : '');
    if (!pronto) e.push('a página não terminou de carregar');
    if (e.length) { erros++; console.log('ERRO em ' + rotulo + ': ' + e.join(' | ')); } else console.log('ok: ' + rotulo);
    await pg.close();
  }
  await b.close();
  if (erros) process.exit(1);
})().catch((x) => { console.log('ERRO: ' + x.message); process.exit(1); });
