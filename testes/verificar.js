// Verificação automática antes de cada atualização chegar ao programa.
// Uso: node testes/verificar.js [pasta-dados-exile-leveling]
const fs = require('fs');
const path = require('path');
const raiz = path.join(__dirname, '..');
let erros = 0;
const falha = (m) => { erros++; console.log('ERRO: ' + m); };
const ok = (m) => console.log('ok: ' + m);

// 1. Página: título, versão e script sem erro de sintaxe
const html = fs.readFileSync(path.join(raiz, 'Rush_PoE1.html'), 'utf8');
if (!/<title>Rush PoE 1<\/title>/.test(html)) falha('título da página mudou (o programa recusaria a atualização)');
const mv = (html.match(/<meta name="rush-version" content="([\d.]+)">/) || [])[1];
if (!mv) falha('página sem a versão (meta rush-version)');
if (html.length > 15 * 1024 * 1024) falha('página maior que 15 MB (o programa recusaria)');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
if (!scripts.length) falha('página sem script');
scripts.forEach((s, i) => { try { new Function(s); } catch (e) { falha('script ' + (i + 1) + ' com erro de sintaxe: ' + e.message); } });
ok('página lida, versão ' + mv);

// 2. versao.json: formato e versão igual à da página
let info = null;
try { info = JSON.parse(fs.readFileSync(path.join(raiz, 'versao.json'), 'utf8')); } catch (e) { falha('versao.json inválido: ' + e.message); }
if (info) {
  if (!/^\d+\.\d+\.\d+$/.test(info.version || '')) falha('versao.json sem "version" no formato 1.2.3');
  if (info.version !== mv) falha(`versao.json diz ${info.version}, a página diz ${mv}`);
  if (!Array.isArray(info.notas)) falha('versao.json sem a lista "notas"');
  if (info.exe_minimo && !/^\d+\.\d+\.\d+$/.test(info.exe_minimo)) falha('exe_minimo fora do formato 1.2.3');
  if (info.version === mv) ok('versao.json confere');
}

// 3. Cópia em projeto/ igual à da raiz e package.json válido
const cp = path.join(raiz, 'projeto', 'Rush_PoE1.html');
if (fs.existsSync(cp)) { const pv = (fs.readFileSync(cp, 'utf8').match(/<meta name="rush-version" content="([\d.]+)">/) || [])[1]; if (!pv || cmp(pv, mv) < 0) falha('projeto/Rush_PoE1.html mais antiga que a página da raiz'); }
try {
  const pk = JSON.parse(fs.readFileSync(path.join(raiz, 'projeto', 'package.json'), 'utf8'));
  if (info && info.exe_minimo && pk.version !== info.exe_minimo && cmp(pk.version, info.exe_minimo) < 0) falha('package.json mais antigo que exe_minimo');
} catch (e) { falha('projeto/package.json inválido: ' + e.message); }
function cmp(a, b) { a = a.split('.').map(Number); b = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) - (b[i] || 0); return 0; }

// 4. Rota: dados embutidos e nomes das áreas
const s = scripts.find((x) => x.includes('const A=[')) || '';
let A = null;
try { A = eval(s.slice(s.indexOf('const A=[') + 8, s.indexOf('];\nconst COL=') + 1)); } catch (e) { falha('não consegui ler a rota (const A): ' + e.message); }
if (A) {
  if (A.length !== 10) falha('a rota deveria ter 10 atos, tem ' + A.length);
  A.forEach((a, i) => { if (!a.s || !a.s.length) falha('ato ' + (i + 1) + ' sem passos'); if (!/^data:image\/jpeg;base64,/.test(a.img || '')) falha('ato ' + (i + 1) + ' sem mapa embutido'); });
  const trials = A.map((a) => a.s.filter((x) => x[2] === 't').length);
  const soma = (l) => l.reduce((x, i) => x + trials[i], 0);
  if (soma([0, 1, 2]) !== 6) falha('provações dos atos 1 a 3 deveriam ser 6');
  if (soma([5, 6]) !== 3) falha('provações dos atos 6 e 7 deveriam ser 3');
  if (soma([7, 8, 9]) !== 3) falha('provações dos atos 8 a 10 deveriam ser 3');
  ok('rota com 10 atos e 12 provações');
  const dados = process.argv[2];
  if (dados && fs.existsSync(path.join(dados, 'json', 'areas.json'))) {
    const areas = JSON.parse(fs.readFileSync(path.join(dados, 'json', 'areas.json'), 'utf8'));
    const nk = (x) => x.toLowerCase().replace(/[’`]/g, "'").replace(/^the\s+/, '').replace(/\s+level\s+(\d+)$/, ' $1').replace(/\s+/g, ' ').trim();
    const nk2 = (x) => nk(x).replace(/\s+\d+$/, '');
    let n = 0;
    A.forEach((a, ai) => {
      const nomes = Object.values(areas).filter((v) => v.act === ai + 1).map((v) => v.name);
      a.s.forEach((st) => st[1].split(' / ').forEach((parte) => {
        n++;
        if (!nomes.some((m) => nk(m) === nk(parte) || nk2(m) === nk2(parte) || nk(m).startsWith(nk(parte)))) falha(`ato ${ai + 1} passo ${st[0]}: "${parte}" não existe nesse ato`);
      }));
    });
    ok(n + ' nomes de área conferidos com o Exile Leveling');
  } else console.log('(aviso) dados do Exile Leveling não informados; nomes das áreas não conferidos');
}

if (erros) { console.log(`\n${erros} problema(s). A atualização não deve ser liberada.`); process.exit(1); }
console.log('\nTudo certo.');
