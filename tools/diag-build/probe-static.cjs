'use strict';
/*
 * LINGUA AI — static analysis probe (read-only).
 * Emits a single JSON line on stdout. Never emits secret values.
 */
const fs = require('fs');
const path = require('path');
const { createRequire } = require('module');

const root = path.resolve(process.argv[2] || process.cwd());
const out = { ok: true, root: root };
const SKIP_DIRS = new Set(['node_modules', '.next', '.git', '.data', '.lingua-backups', 'dist', 'build', 'coverage', 'out', '.turbo', '.vercel', '.arena']);
const NODE_BUILTINS = new Set(['fs', 'path', 'os', 'crypto', 'url', 'util', 'events', 'stream', 'zlib', 'buffer', 'child_process', 'http', 'https', 'net', 'tls', 'dns', 'timers', 'assert', 'module', 'process', 'string_decoder', 'querystring', 'readline', 'worker_threads', 'perf_hooks', 'v8', 'vm', 'inspector', 'async_hooks', 'cluster', 'constants', 'domain', 'dgram', 'punycode']);

function safeRead(p, maxBytes) {
  try {
    const st = fs.statSync(p);
    if (!st.isFile()) return null;
    const lim = maxBytes || 1500000;
    const fd = fs.openSync(p, 'r');
    const buf = Buffer.alloc(Math.min(st.size, lim));
    const n = fs.readSync(fd, buf, 0, buf.length, 0);
    fs.closeSync(fd);
    return buf.slice(0, n).toString('utf8');
  } catch (e) { return null; }
}
function exists(p) { try { return fs.statSync(p).isFile(); } catch (e) { return false; } }
function walk(dir, acc, maxFiles) {
  acc = acc || []; maxFiles = maxFiles || 25000;
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return acc; }
  for (const e of entries) {
    if (acc.length >= maxFiles) break;
    const abs = path.join(dir, e.name);
    const rel = path.relative(root, abs).split(path.sep).join('/');
    if (e.isDirectory()) { if (SKIP_DIRS.has(e.name)) continue; walk(abs, acc, maxFiles); }
    else if (e.isFile()) {
      let size = 0; try { size = fs.statSync(abs).size; } catch (x) {}
      acc.push({ rel: rel, abs: abs, size: size, ext: path.extname(e.name).toLowerCase() });
    }
  }
  return acc;
}
function lineOf(text, idx) { return text.slice(0, idx).split('\n').length; }
function stripStringsAndComments(t) {
  return t
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1 ')
    .replace(/`(?:\\[\s\S]|[^`\\])*`/g, '``')
    .replace(/'(?:\\[\s\S]|[^'\\\n])*'/g, "''")
    .replace(/"(?:\\[\s\S]|[^"\\\n])*"/g, '""');
}

try {
  const allFiles = walk(root, [], 25000);
  const relSet = new Set(allFiles.map(function (f) { return f.rel; }));

  // ---------- summary ----------
  const srcFiles = allFiles.filter(function (f) { return f.rel.indexOf('src/') === 0 && /\.(ts|tsx)$/.test(f.rel); });
  const testFiles = allFiles.filter(function (f) { return f.rel.indexOf('tests/') === 0 && /\.(ts|tsx)$/.test(f.rel); });
  const scriptFiles = allFiles.filter(function (f) { return f.rel.indexOf('scripts/') === 0 && /\.(ts|js)$/.test(f.rel); });
  const extCounts = {};
  for (const f of allFiles) { extCounts[f.ext || '(none)'] = (extCounts[f.ext || '(none)'] || 0) + 1; }
  const textCache = new Map();
  function text(rel) {
    if (textCache.has(rel)) return textCache.get(rel);
    const full = path.join(root, rel);
    const t = safeRead(full, 2000000);
    textCache.set(rel, t);
    return t;
  }
  let locSource = 0;
  for (const f of srcFiles) { const t = text(f.rel); if (t) locSource += t.split('\n').length; }
  let locTests = 0;
  for (const f of testFiles) { const t = text(f.rel); if (t) locTests += t.split('\n').length; }
  out.summary = {
    totalFiles: allFiles.length,
    srcFileCount: srcFiles.length,
    testFileCount: testFiles.length,
    scriptFileCount: scriptFiles.length,
    locSource: locSource,
    locTests: locTests,
    extCounts: extCounts,
    largestSrc: srcFiles.slice().sort(function (a, b) { return b.size - a.size; }).slice(0, 8).map(function (f) { return { file: f.rel, kb: Math.round(f.size / 1024) }; }),
    publicImages: allFiles.filter(function (f) { return f.rel.indexOf('public/') === 0 && /\.(png|jpe?g|gif|webp|svg)$/i.test(f.rel); }).length,
    publicAudio: allFiles.filter(function (f) { return f.rel.indexOf('public/') === 0 && /\.(mp3|wav|ogg|m4a|aac|opus)$/i.test(f.rel); }).length,
    pageFiles: allFiles.filter(function (f) { return f.rel.indexOf('src/app/') === 0 && /page\.tsx$/.test(f.rel); }).length,
    apiRouteFiles: allFiles.filter(function (f) { return f.rel.indexOf('src/app/api/') === 0 && /route\.ts$/.test(f.rel); }).length,
    componentFiles: allFiles.filter(function (f) { return f.rel.indexOf('src/components/') === 0 && /\.tsx$/.test(f.rel); }).length
  };

  out.files = allFiles.slice(0, 500).map(function (f) {
    let loc = 0;
    if (/\.(ts|tsx|js|jsx|mjs|cjs|mts|css|md|ps1|yml|yaml|json)$/i.test(f.rel) && f.size < 400000) { const t = text(f.rel); if (t) loc = t.split('\n').length; }
    return { rel: f.rel, size: f.size, ext: f.ext, loc: loc };
  });

  // ---------- package.json & deps ----------
  const pkgRaw = safeRead(path.join(root, 'package.json'), 200000);
  let pkg = null;
  try { pkg = JSON.parse(pkgRaw || '{}'); } catch (e) { pkg = null; }
  out.package = null;
  if (pkg) {
    const deps = Object.assign({}, pkg.dependencies || {});
    const devDeps = Object.assign({}, pkg.devDependencies || {});
    const pkgRel = path.join(root, 'package.json');
    const req = createRequire(pkgRel);
    const depReport = [];
    let nativeOk = null; let nativeError = '';
    const names = Object.keys(deps).concat(Object.keys(devDeps));
    for (const name of names) {
      const rec = { name: name, declared: deps[name] || devDeps[name], kind: deps[name] ? 'dep' : 'dev', installed: false, version: null, mismatch: false };
      try {
        const pj = safeRead(path.join(root, 'node_modules', name, 'package.json'), 100000);
        if (pj) { rec.installed = true; try { rec.version = JSON.parse(pj).version || null; } catch (e2) {} }
      } catch (e) {}
      if (rec.installed && rec.version && rec.declared) {
        const want = String(rec.declared).replace(/^[~^=v\s]+/, '');
        if (/^\d/.test(want) && want.indexOf('.') > 0 && rec.version.indexOf(want.split('.').slice(0, 2).join('.')) !== 0) rec.mismatch = true;
      }
      if (name === 'better-sqlite3') {
        try {
          const Database = req('better-sqlite3');
          const testDb = new Database(':memory:');
          testDb.prepare('SELECT 1 AS x').get();
          testDb.close();
          nativeOk = true;
        } catch (e3) { nativeOk = false; nativeError = String(e3 && e3.message || e3).slice(0, 200); }
      }
      depReport.push(rec);
    }
    out.package = {
      exists: true, name: pkg.name || null, version: pkg.version || null,
      scripts: pkg.scripts || {}, dependencies: deps, devDependencies: devDeps,
      hasEngines: !!pkg.engines, engines: pkg.engines || null,
      depCount: Object.keys(deps).length, devDepCount: Object.keys(devDeps).length,
      lockfile: exists(path.join(root, 'package-lock.json')),
      deps: depReport, nativeOk: nativeOk, nativeError: nativeError
    };
  } else {
    out.package = { exists: false };
  }

  // ---------- configs ----------
  function stripJsonComments(s) {
    let o = ''; let i = 0; let inStr = false;
    while (i < s.length) {
      const ch = s.charAt(i);
      if (inStr) {
        o += ch;
        if (ch === '\\') { if (i + 1 < s.length) { o += s.charAt(i + 1); } i += 2; continue; }
        if (ch === '"') inStr = false;
        i++; continue;
      }
      if (ch === '"') { inStr = true; o += ch; i++; continue; }
      if (ch === '/' && s.charAt(i + 1) === '/') { while (i < s.length && s.charAt(i) !== '\n') i++; continue; }
      if (ch === '/' && s.charAt(i + 1) === '*') { i += 2; while (i < s.length && !(s.charAt(i) === '*' && s.charAt(i + 1) === '/')) i++; i += 2; continue; }
      o += ch; i++;
    }
    return o;
  }
  const tsconfigPath = path.join(root, 'tsconfig.json');
  const tsconfigRaw = safeRead(tsconfigPath, 200000);
  let tsconfig = null;
  if (tsconfigRaw) { try { tsconfig = JSON.parse(stripJsonComments(tsconfigRaw)); } catch (e) { tsconfig = null; } }
  const compOpts = tsconfig && tsconfig.compilerOptions ? tsconfig.compilerOptions : {};
  const aliasAt = compOpts.paths && compOpts.paths['@/*'];
  out.configs = {
    files: {
      'package.json': exists(path.join(root, 'package.json')),
      'tsconfig.json': exists(tsconfigPath),
      'next.config.ts': exists(path.join(root, 'next.config.ts')),
      'next.config.js': exists(path.join(root, 'next.config.js')),
      'next.config.mjs': exists(path.join(root, 'next.config.mjs')),
      'tailwind.config.ts': exists(path.join(root, 'tailwind.config.ts')),
      'tailwind.config.js': exists(path.join(root, 'tailwind.config.js')),
      'postcss.config.mjs': exists(path.join(root, 'postcss.config.mjs')),
      'vitest.config.mts': exists(path.join(root, 'vitest.config.mts')),
      'vitest.config.ts': exists(path.join(root, 'vitest.config.ts')),
      '.env.example': exists(path.join(root, '.env.example')),
      '.env': exists(path.join(root, '.env')),
      '.env.local': exists(path.join(root, '.env.local')),
      '.env.production': exists(path.join(root, '.env.production')),
      'Dockerfile': exists(path.join(root, 'Dockerfile')),
      'docker-compose.yml': exists(path.join(root, 'docker-compose.yml')),
      '.dockerignore': exists(path.join(root, '.dockerignore')),
      '.gitignore': exists(path.join(root, '.gitignore')),
      'README.md': exists(path.join(root, 'README.md')),
      'src/app/error.tsx': exists(path.join(root, 'src/app/error.tsx')),
      'src/app/not-found.tsx': exists(path.join(root, 'src/app/not-found.tsx')),
      'src/app/global-error.tsx': exists(path.join(root, 'src/app/global-error.tsx')),
      'src/app/loading.tsx': exists(path.join(root, 'src/app/loading.tsx'))
    },
    tsconfigValid: !!tsconfig,
    tsconfigStrict: compOpts.strict === true,
    tsconfigNoEmit: compOpts.noEmit === true,
    aliasAtMapped: Array.isArray(aliasAt) && aliasAt.length > 0,
    aliasAtTargets: Array.isArray(aliasAt) ? aliasAt : [],
    moduleResolution: compOpts.moduleResolution || null,
    eslintConfig: ['eslint.config.js', 'eslint.config.mjs', 'eslint.config.cjs', 'eslint.config.ts', '.eslintrc', '.eslintrc.js', '.eslintrc.cjs', '.eslintrc.json', '.eslintrc.yml'].some(function (n) { return exists(path.join(root, n)); }),
    eslintDep: !!(pkg && ((pkg.devDependencies && (pkg.devDependencies.eslint)) || (pkg.dependencies && pkg.dependencies.eslint))),
    nextConfigFile: ['next.config.ts', 'next.config.js', 'next.config.mjs'].filter(function (n) { return exists(path.join(root, n)); }),
    gitignoreHasEnv: false, gitignoreHasData: false
  };
  const gi = text('.gitignore');
  if (gi) {
    out.configs.gitignoreHasEnv = /(^|\n)\s*\.env/.test(gi);
    out.configs.gitignoreHasData = /(^|\n)\s*\/?\.data/.test(gi);
  }

  // ---------- imports resolution ----------
  function resolveLocal(fromRel, spec) {
    const clean = spec.split('?')[0].split('#')[0];
    let base;
    if (clean.indexOf('@/') === 0) base = path.join(root, 'src', clean.slice(2));
    else base = path.resolve(path.dirname(path.join(root, fromRel)), clean);
    const cands = [base, base + '.ts', base + '.tsx', base + '.js', base + '.jsx', base + '.mjs', base + '.cjs', base + '.json', base + '.css', path.join(base, 'index.ts'), path.join(base, 'index.tsx'), path.join(base, 'index.js')];
    for (const c of cands) { if (exists(c)) return true; }
    return false;
  }
  const codeFiles = srcFiles.concat(testFiles).concat(scriptFiles);
  const unresolved = [];
  const externalUsed = new Set();
  const importSpecs = [];
  const reImport = /(?:import\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?|export\s+(?:type\s+)?(?:\*|\{[\s\S]*?\})\s+from\s+|require\s*\(\s*|import\s*\(\s*)['"]([^'"]+)['"]/g;
  for (const f of codeFiles) {
    const t = text(f.rel);
    if (!t) continue;
    let m;
    reImport.lastIndex = 0;
    while ((m = reImport.exec(t)) !== null) {
      const spec = m[1];
      if (!spec) continue;
      if (spec.indexOf('@/') === 0 || spec.indexOf('./') === 0 || spec.indexOf('../') === 0) {
        importSpecs.push({ file: f.rel, spec: spec });
        if (!resolveLocal(f.rel, spec)) unresolved.push({ file: f.rel, line: lineOf(t, m.index), spec: spec });
      } else if (spec.charAt(0) !== '/') {
        let pkgName = spec;
        if (pkgName.indexOf('@') === 0) { const parts = pkgName.split('/'); pkgName = parts.slice(0, 2).join('/'); } else { pkgName = pkgName.split('/')[0]; }
        if (pkgName.indexOf('node:') === 0) pkgName = pkgName.slice(5);
        if (!NODE_BUILTINS.has(pkgName) && pkgName !== 'server-only' && pkgName !== 'client-only') externalUsed.add(pkgName);
      }
    }
  }
  const declaredAll = new Set(Object.keys((pkg && pkg.dependencies) || {}).concat(Object.keys((pkg && pkg.devDependencies) || {})));
  out.imports = {
    checked: importSpecs.length,
    unresolved: unresolved.slice(0, 40),
    unresolvedCount: unresolved.length,
    externalMissing: Array.from(externalUsed).filter(function (n) { return !declaredAll.has(n); }).sort()
  };

  // ---------- API routes ----------
  const routeFiles = allFiles.filter(function (f) { return f.rel.indexOf('src/app/api/') === 0 && /route\.ts$/.test(f.rel); });
  const apiRoutes = [];
  for (const f of routeFiles) {
    const t = text(f.rel) || '';
    const rp = f.rel.replace(/^src\/app\/api\//, '').replace(/\/route\.ts$/, '');
    const methods = [];
    const mre = /export\s+(?:const|async\s+function|function)\s+(GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD)\b/g;
    let mm; while ((mm = mre.exec(t)) !== null) methods.push(mm[1]);
    apiRoutes.push({
      route: '/api/' + rp, file: f.rel, methods: methods,
      wrapped: /withAuth|withPublic/.test(t),
      authType: /withAuth/.test(t) ? 'withAuth' : (/withPublic/.test(t) ? 'withPublic' : 'none'),
      usesDb: /@\/lib\/db|from ['"]\.\.\/.*\/db|getDb\(/.test(t),
      nodeRuntime: /runtime\s*=\s*['"]nodejs['"]/.test(t),
      adminRole: /roles\s*:\s*\[[^\]]*['"]admin['"]/.test(t),
      teacherRole: /roles\s*:\s*\[[^\]]*['"]teacher['"]/.test(t),
      usesFeatureGuard: /withAuth|withPublic/.test(t)
    });
  }
  out.apiRoutes = apiRoutes;
  const routeRegexes = apiRoutes.map(function (r) {
    const segs = r.route.split('/').map(function (s) { return s.indexOf('[') === 0 ? '[^/]+' : s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('/');
    return new RegExp('^' + segs + '/?$');
  });

  // ---------- API references in client code ----------
  const refMap = new Map();
  const refScanFiles = srcFiles.filter(function (f) { return !/\/route\.ts$/.test(f.rel) && f.rel.indexOf('src/app/api/') !== 0; });
  const reRef = /['"`](\/api\/[A-Za-z0-9_\-\/${}?&=.#]*)/g;
  for (const f of refScanFiles) {
    const t = text(f.rel); if (!t) continue;
    let m; reRef.lastIndex = 0;
    while ((m = reRef.exec(t)) !== null) {
      let u = m[1].split('?')[0].split('#')[0];
      if (u.indexOf('${') >= 0 || u.indexOf('{{') >= 0) continue; // dynamic parts can't be matched statically
      u = u.replace(/\/+$/, '');
      if (!u || u === '/api') continue;
      const key = u;
      if (!refMap.has(key)) refMap.set(key, { path: key, file: f.rel, line: lineOf(t, m.index) });
    }
  }
  const apiRefs = Array.from(refMap.values());
  const apiRefsUnmatched = apiRefs.filter(function (r) {
    if (routeRegexes.some(function (rx) { return rx.test(r.path); })) return false;
    if (apiRoutes.some(function (rt) { return rt.route.indexOf(r.path + '/') === 0; })) return false; // prefix (feature-flag style)
    if (r.file === 'src/lib/api.ts') return false; // FEATURE_PREFIXES table
    return true;
  });
  out.apiRefs = { total: apiRefs.length, unmatched: apiRefsUnmatched.slice(0, 25), unmatchedCount: apiRefsUnmatched.length };

  // ---------- pages & hrefs ----------
  const pageDirs = allFiles.filter(function (f) { return f.rel.indexOf('src/app/') === 0 && /page\.tsx$/.test(f.rel); }).map(function (f) {
    let p = f.rel.replace(/^src\/app\//, '').replace(/\/?page\.tsx$/, '');
    const segs = p ? p.split('/').filter(function (s) { return s && !(s.indexOf('(') === 0 && s.lastIndexOf(')') === s.length - 1); }) : [];
    return '/' + segs.join('/');
  });
  const pageRoutes = pageDirs.map(function (p) { return p === '/' ? '/' : p.replace(/\/+$/, ''); });
  const pageRx = pageRoutes.map(function (p) {
    const segs = p.split('/').map(function (s) { return s.indexOf('[') === 0 ? '[^/]+' : s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('/');
    return new RegExp('^' + (segs || '/') + '/?$');
  });
  const hrefs = new Map();
  const reHref = /(?:href\s*=\s*["'`]|router\.(?:push|replace)\(\s*["'`])(\/[^"'`#?$]*)/g;
  for (const f of srcFiles) {
    if (f.rel.endsWith('route.ts')) continue;
    const t = text(f.rel); if (!t) continue;
    let m; reHref.lastIndex = 0;
    while ((m = reHref.exec(t)) !== null) {
      const after = t.charAt(m.index + m[0].length);
      if (after === '$' || after === '{') continue;
      let h = m[1].replace(/\/+$/, ''); if (!h) h = '/';
      if (h.indexOf('/api') === 0 || h.indexOf('/_next') === 0 || h.indexOf('//') === 0) continue;
      if (!hrefs.has(h)) hrefs.set(h, { href: h, file: f.rel, line: lineOf(t, m.index) });
    }
  }
  const hrefList = Array.from(hrefs.values());
  const missingHrefs = hrefList.filter(function (h) { return !pageRx.some(function (rx) { return rx.test(h.href); }); });
  out.pages = { count: pageRoutes.length, routes: pageRoutes.slice(0, 60), hrefCount: hrefList.length, missingHrefs: missingHrefs.slice(0, 25), missingHrefsCount: missingHrefs.length };

  // ---------- dead exports ----------
  const allCodeTexts = new Map();
  for (const f of codeFiles) { const t = text(f.rel); if (t) allCodeTexts.set(f.rel, t); }
  const deadExports = [];
  for (const f of srcFiles) {
    if (f.rel.indexOf('src/lib/') !== 0) continue;
    const t = text(f.rel); if (!t) continue;
    const re = /^(?:export\s+)(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/gm;
    let m;
    while ((m = re.exec(t)) !== null) {
      const name = m[1];
      const word = new RegExp('\\b' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'g');
      let total = 0;
      for (const [rel2, tt] of allCodeTexts) { const mm2 = tt.match(word); if (mm2) total += mm2.length; }
      if (total <= 1) deadExports.push({ file: f.rel, name: name, line: lineOf(t, m.index) });
    }
  }
  out.deadExports = { count: deadExports.length, items: deadExports.slice(0, 50) };

  // ---------- markers ----------
  const todos = []; let tsIgnore = 0; let tsExpect = 0; let eslintDisable = 0; let debuggerCount = 0;
  const consoleApi = []; let consoleClient = 0; let evalCount = 0;
  for (const f of srcFiles.concat(testFiles)) {
    const t = text(f.rel); if (!t) continue;
    const lines = t.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i];
      if (/\b(TODO|FIXME|XXX|HACK)\b/.test(ln)) { if (todos.length < 40) todos.push({ file: f.rel, line: i + 1, kind: (ln.match(/\b(TODO|FIXME|XXX|HACK)\b/) || [''])[0] }); }
      if (/@ts-ignore\b/.test(ln)) tsIgnore++;
      if (/@ts-expect-error\b/.test(ln)) tsExpect++;
      if (/eslint-disable/.test(ln)) eslintDisable++;
      if (/\bdebugger\b/.test(ln)) debuggerCount++;
      if (f.rel.indexOf('src/app/api/') === 0 && /console\.(log|warn)\(/.test(ln)) { if (consoleApi.length < 25) consoleApi.push({ file: f.rel, line: i + 1 }); }
      if (f.rel.indexOf('src/app/') === 0 && !f.rel.endsWith('route.ts') && f.rel.indexOf('src/app/api/') !== 0 && /console\.(log|warn)\(/.test(ln)) consoleClient++;
      if (/\beval\s*\(|new Function\s*\(/.test(ln)) evalCount++;
    }
  }
  out.markers = { todoCount: todos.length, todos: todos.slice(0, 25), tsIgnore: tsIgnore, tsExpect: tsExpect, eslintDisable: eslintDisable, debuggerCount: debuggerCount, consoleApi: consoleApi, consoleClient: consoleClient, evalCount: evalCount };


  // suspicious / leftover / experimental files
  const suspicious = [];
  for (const f of allFiles) {
    const rel = f.rel;
    if (/\.(bak|old|orig|tmp|swp|save)$/i.test(rel) || /(^|\/)(copy|backup|backup-|draft|scratch|debug[-_]|test[-_]tmp|\.DS_Store)/i.test(rel)) { if (suspicious.length < 25) suspicious.push(rel); }
  }
  const notImpl = [];
  for (const f of srcFiles) {
    const t = text(f.rel); if (!t) continue;
    const lines = t.split('\n');
    for (let i = 0; i < lines.length; i++) { if (/not implemented|notImplemented|throw new Error\(\s*['"]TODO/i.test(lines[i])) { if (notImpl.length < 20) notImpl.push({ file: f.rel, line: i + 1 }); } }
  }
  out.markers.suspiciousFiles = suspicious;
  out.markers.notImplemented = notImpl;
  out.markers.consoleClientCount = consoleClient;

  // ---------- secrets (values are NEVER emitted) ----------
  const secretPatterns = [
    { kind: 'private-key', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
    { kind: 'openai-key', re: /\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_\-]{20,}/ },
    { kind: 'anthropic-key', re: /\bsk-ant-[A-Za-z0-9_\-]{20,}/ },
    { kind: 'google-api-key', re: /\bAIza[0-9A-Za-z_\-]{25,}/ },
    { kind: 'github-token', re: /\bgh[pousr]_[A-Za-z0-9]{25,}/ },
    { kind: 'aws-access-key', re: /\bAKIA[0-9A-Z]{16}\b/ },
    { kind: 'jwt-literal', re: /eyJ[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{6,}/ },
    { kind: 'password-literal', re: /\bpassword\s*[:=]\s*['"][^'"\s]{4,}['"]/i },
    { kind: 'seed-hash-call', re: /\bhash\(\s*['"][^'"]{4,}['"]\s*\)/ },
    { kind: 'secret-literal', re: /\b(?:secret|api[_-]?key|token)\s*[:=]\s*['"][A-Za-z0-9_\-]{16,}['"]/i }
  ];
  const scanFiles = allFiles.filter(function (f) { return /\.(ts|tsx|js|mjs|cjs|json|md|yml|yaml|example|env|toml|txt)$/i.test(f.rel) && f.rel !== 'package-lock.json' && f.size < 1500000 && f.rel.indexOf('.next/') !== 0; });
  const secretHits = [];
  for (const f of scanFiles) {
    const t = text(f.rel); if (!t) continue;
    const lines = t.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i];
      for (const sp of secretPatterns) {
        if (sp.re.test(ln)) {
          if (secretHits.length < 80) secretHits.push({ kind: sp.kind, file: f.rel, line: i + 1 });
        }
      }
    }
  }
  // fallback secret in code (AUTH_SECRET || '...') — report location/length only
  let fallbackSecret = null;
  const authTsRel = 'src/lib/auth.ts';
  const authTs = text(authTsRel);
  if (authTs) {
    const m = authTs.match(/AUTH_SECRET[^\n]*\|\|[^\n]*?['"]([^'"]+)['"]/);
    if (m) fallbackSecret = { file: authTsRel, line: lineOf(authTs, m.index), length: m[1].length };
  }
  // default secret in .env.example
  let envExampleDefault = false; let envExampleHasAuthKey = false;
  const envEx = text('.env.example');
  if (envEx && authTs) {
    const m2 = authTs.match(/AUTH_SECRET[^\n]*\|\|[^\n]*?['"]([^'"]+)['"]/);
    const line = envEx.match(/^AUTH_SECRET\s*=\s*(.+)$/m);
    if (line) { envExampleHasAuthKey = true; if (m2 && line[1].trim().replace(/^['"]|['"]$/g, '') === m2[1]) envExampleDefault = true; }
  }
  out.secrets = { hits: secretHits.slice(0, 60), hitCount: secretHits.length, fallbackSecret: fallbackSecret, envExampleDefault: envExampleDefault, envExampleHasAuthKey: envExampleHasAuthKey };

  // ---------- SQL template interpolation ----------
  const sqlInterp = [];
  for (const f of srcFiles) {
    if (f.rel.indexOf('src/app/api/') !== 0 && f.rel.indexOf('src/lib/') !== 0) continue;
    const t = text(f.rel); if (!t) continue;
    const re = /\.(?:prepare|exec|query)\s*\(\s*`([\s\S]*?)`/g;
    let m;
    while ((m = re.exec(t)) !== null) {
      if (/\$\{/.test(m[1])) {
        if (sqlInterp.length < 30) sqlInterp.push({ file: f.rel, line: lineOf(t, m.index), snippet: m[1].replace(/\s+/g, ' ').replace(/\$\{[^}]*\}/g, '${…}').slice(0, 80) });
      }
    }
  }
  out.sqlInterp = { count: sqlInterp.length, items: sqlInterp };

  // ---------- performance heuristics ----------
  const syncFsInApi = [];
  for (const f of srcFiles) {
    if (f.rel.indexOf('src/app/api/') !== 0) continue;
    const t = text(f.rel); if (!t) continue;
    const lines = t.split('\n');
    for (let i = 0; i < lines.length; i++) { if (/\b(readFileSync|writeFileSync|existsSync|readdirSync|statSync|execSync|mkdirSync)\b/.test(lines[i])) syncFsInApi.push({ file: f.rel, line: i + 1 }); }
  }
  const prepareInLoop = [];
  for (const f of srcFiles) {
    const t = text(f.rel); if (!t) continue;
    if (/\.(forEach\s*\(|map\s*\()[\s\S]{0,800}?\.prepare\s*\(/.test(t) || /for\s*\([^)]*\)\s*\{[\s\S]{0,800}?\.prepare\s*\(/.test(t)) prepareInLoop.push(f.rel);
  }
  const moduleMaps = [];
  for (const f of srcFiles) {
    const t = text(f.rel); if (!t) continue;
    const re = /^(?:export\s+)?const\s+(\w+)\s*=\s*new\s+(Map|Set)\b/gm;
    let m;
    while ((m = re.exec(t)) !== null) moduleMaps.push({ file: f.rel, line: lineOf(t, m.index), name: m[1], capped: /\.size\s*[>≥]|\.delete\(|\.clear\(/.test(t) });
  }
  const setIntervals = [];
  for (const f of srcFiles) {
    const t = text(f.rel); if (!t) continue;
    if (/setInterval\s*\(/.test(t)) setIntervals.push({ file: f.rel, hasClear: /clearInterval/.test(t) });
  }
  out.perf = { syncFsInApi: syncFsInApi.slice(0, 20), syncFsInApiCount: syncFsInApi.length, prepareInLoopFiles: prepareInLoop.slice(0, 15), prepareInLoopCount: prepareInLoop.length, moduleMaps: moduleMaps.slice(0, 10), setIntervals: setIntervals.slice(0, 10) };

  // ---------- frontend heuristics ----------
  const useClientMisses = [];
  let dangerous = [];
  for (const f of srcFiles) {
    if (!f.rel.endsWith('.tsx')) continue;
    const t = text(f.rel); if (!t) continue;
    if (/dangerouslySetInnerHTML/.test(t)) dangerous.push({ file: f.rel, line: lineOf(t, t.indexOf('dangerouslySetInnerHTML')) });
    const stripped = stripStringsAndComments(t);
    const hasClient = /^\s*(?:\/\*[\s\S]*?\*\/\s*|\/\/[^\n]*\n\s*)*['"]use client['"]/.test(t);
    const usesHooks = /\buse(?:State|Effect|LayoutEffect|Ref|Memo|Callback|Reducer|Context|Router|SearchParams|Pathname|Params)\s*(?:<[^>()]*>)?\s*\(/.test(stripped) || /\b(window|document|localStorage|sessionStorage|navigator)\s*\./.test(stripped);
    if (usesHooks && !hasClient) useClientMisses.push({ file: f.rel });
  }
  const layoutRel = 'src/app/layout.tsx';
  const layoutT = text(layoutRel) || '';
  out.frontend = {
    useClientMisses: useClientMisses.slice(0, 20),
    useClientMissCount: useClientMisses.length,
    dangerously: dangerous.slice(0, 10),
    layoutHasLang: /<html[^>]*\blang=/.test(layoutT),
    layoutHasDir: /<html[^>]*\bdir=/.test(layoutT),
    layoutLangFa: /<html[^>]*\blang=["']fa["']/.test(layoutT),
    layoutDirRtl: /<html[^>]*\bdir=["']rtl["']/.test(layoutT),
    hasErrorPage: exists(path.join(root, 'src/app/error.tsx')),
    hasNotFoundPage: exists(path.join(root, 'src/app/not-found.tsx')),
    hasGlobalError: exists(path.join(root, 'src/app/global-error.tsx')),
    hasLoading: exists(path.join(root, 'src/app/loading.tsx'))
  };

  // ---------- docs ----------
  const readme = text('README.md') || '';
  const docsFiles = allFiles.filter(function (f) { return f.rel.indexOf('docs/') === 0 && /\.md$/i.test(f.rel); }).map(function (f) { return f.rel; });
  const roadmapT = text('docs/production-roadmap.md') || '';
  out.docs = {
    readmeExists: !!readme, readmeLines: readme ? readme.split('\n').length : 0,
    readmeHasRun: /npm run dev|npm install|npm ci/i.test(readme),
    readmeHasBuild: /npm run build/i.test(readme),
    readmeHasEnvDoc: /AUTH_SECRET/.test(readme),
    readmeHasAppPublicUrl: /APP_PUBLIC_URL/.test(readme),
    readmeMentionsDocsDir: /docs\//.test(readme),
    readmeMentionsDocker: /docker\s*compose|Dockerfile/i.test(readme),
    readmeMentionsPsScripts: /LinguaAI-[A-Za-z-]+\.ps1/i.test(readme),
    docsFiles: docsFiles,
    standaloneDocExists: exists(path.join(root, 'docs/standalone-deployment.md')),
    roadmapMentionsSigning: /signing\.ts/.test(roadmapT),
    signingFileExists: exists(path.join(root, 'src/lib/signing.ts')),
    roadmapExists: exists(path.join(root, 'docs/production-roadmap.md'))
  };

  // ---------- schema/migrations ----------
  const migrateT = text('src/lib/db/migrate.ts') || '';
  const migrationVersions = [];
  const mvRe = /version\s*:\s*(\d+)\s*,/g; let mvv;
  while ((mvv = mvRe.exec(migrateT)) !== null) migrationVersions.push(Number(mvv[1]));
  const schemaT = text('src/lib/db/schema.ts') || '';
  const schemaTables = [];
  const stRe = /CREATE TABLE IF NOT EXISTS\s+([a-z_][a-z0-9_]*)/gi; let stm;
  while ((stm = stRe.exec(schemaT)) !== null) schemaTables.push(stm[1]);
  out.dbSchema = { migrationVersions: migrationVersions, maxMigration: migrationVersions.length ? Math.max.apply(null, migrationVersions) : 0, schemaTableCount: schemaTables.length, schemaTables: schemaTables };

  // ---------- engine signals ----------
  const es = {};
  function hasFile(rel) { return exists(path.join(root, rel)); }
  function countMatches(rel, re, flags) {
    const t = text(rel); if (!t) return 0;
    const r = new RegExp(re, flags || 'g'); const m = t.match(r); return m ? m.length : 0;
  }
  const curriculumT = text('src/content/curriculum.ts') || '';
  const sectionKinds = {};
  const skRe = /add\(\s*'([a-z_]+)'/g; let skm;
  while ((skm = skRe.exec(curriculumT)) !== null) sectionKinds[skm[1]] = (sectionKinds[skm[1]] || 0) + 1;
  const scenT = text('src/lib/ai/scenarios.ts') || '';
  const errT = text('src/lib/ai/errors.ts') || '';
  es.files = {
    srs: hasFile('src/lib/learning/srs.ts'), mastery: hasFile('src/lib/learning/mastery.ts'), level: hasFile('src/lib/learning/level.ts'),
    planner: hasFile('src/lib/learning/planner.ts'), engine: hasFile('src/lib/learning/engine.ts'), review: hasFile('src/lib/learning/review.ts'),
    lessonGrading: hasFile('src/lib/learning/lesson-grading.ts'), lessonSessions: hasFile('src/lib/learning/lesson-sessions.ts'),
    pronunciationScoring: hasFile('src/lib/audio/pronunciation.ts'), tutor: hasFile('src/lib/ai/tutor.ts'), provider: hasFile('src/lib/ai/provider.ts'),
    conversation: hasFile('src/lib/ai/conversation.ts'), conversationServer: hasFile('src/lib/ai/conversation-server.ts'), scenarios: hasFile('src/lib/ai/scenarios.ts'),
    errors: hasFile('src/lib/ai/errors.ts'), placementEngine: hasFile('src/content/placement.ts'), speech: hasFile('src/lib/speech.ts'),
    persianVoice: hasFile('src/lib/persian-voice.ts'), pictureCard: hasFile('src/components/picture-card.tsx'), emoji: hasFile('src/lib/emoji.ts'),
    resetApi: hasFile('src/app/api/level/reset/route.ts'), placementApi: hasFile('src/app/api/placement/submit/route.ts')
  };
  es.counts = {
    scenarioIds: (scenT.match(/^\s{4}id:\s*'[a-z0-9-]+'/gm) || []).length,
    errorRuleCodes: (errT.match(/^\s+code:\s*'[a-z0-9-]+'/gm) || []).length,
    placementStages: (function () { const t = text('src/content/placement.ts') || ''; const set = new Set(); const re = /stage:\s*'([a-z]+)'/g; let m2; while ((m2 = re.exec(t)) !== null) set.add(m2[1]); return set.size; })(),
    placementQuestions: (function () { const t = text('src/content/placement.ts') || ''; return (t.match(/\{\s*id:\s*'p[a-z]\d+'/g) || []).length; })(),
    grammarSlugs: countMatches('src/content/grammar.ts', "^\\s{4}slug:\\s*'", 'gm'),
    grammarTopics: 0,
    storyIds: countMatches('src/content/stories.ts', "^\\s{4}id:\\s*'", 'gm'),
    lessonIds: countMatches('src/content/curriculum.ts', "^\\s{4}id:\\s*'[a-z0-9-]+'", 'gm'),
    unitIds: (function () { const t = text('src/content/curriculum.ts') || ''; const blk = (t.match(/export const UNITS[\s\S]*?\n\];/) || [''])[0]; return (blk.match(/id:\s*'[^']+'/g) || []).length; })(),
    courseIds: (function () { const t = text('src/content/curriculum.ts') || ''; const blk = (t.match(/export const COURSES[\s\S]*?\n\];/) || [''])[0]; return (blk.match(/id:\s*'[^']+'/g) || []).length; })(),
    achievementConditions: countMatches('src/content/gamification.ts', 'conditionKind:', 'g'),
    plans: countMatches('src/content/gamification.ts', 'priceToman:', 'g'),
    pronunciationItems: countMatches('src/content/pronunciation.ts', "^\\s*\\{\\s*id:\\s*'", 'gm'),
    sectionKinds: sectionKinds,
    listeningSections: sectionKinds['listen_choose'] || 0,
    imageChooseSections: sectionKinds['image_choose'] || 0,
    buildSentenceSections: sectionKinds['build_sentence'] || 0,
    vocabCards: sectionKinds['vocab_card'] || 0,
    speakSections: sectionKinds['speak'] || 0
  };
  // vocabulary levels + image keys + emoji coverage
  const vocabT = text('src/content/vocabulary.ts') || '';
  const vocabLevels = {}; const imgKeys = new Set(); let vocabEntries = 0;
  const vLines = vocabT.split('\n');
  for (const ln of vLines) {
    const sm = ln.match(/^\s*v\(\s*'((?:[^'\\]|\\.)*)'\s*,\s*'((?:[^'\\]|\\.)*)'\s*,\s*'((?:[^'\\]|\\.)*)'\s*,\s*'((?:[^'\\]|\\.)*)'\s*,\s*'((?:[^'\\]|\\.)*)'\s*,\s*'((?:[^'\\]|\\.)*)'\s*,\s*'(A1|A2|B1|B2|C1|C2)'\s*,\s*'((?:[^'\\]|\\.)*)'\s*,\s*'((?:[^'\\]|\\.)*)'/);
    if (sm) { vocabEntries++; const lvl = sm[7]; vocabLevels[lvl] = (vocabLevels[lvl] || 0) + 1; imgKeys.add(sm[9].toLowerCase()); }
  }
  const emojiT = text('src/lib/emoji.ts') || '';
  const emojiKeys = new Set();
  const emRe = /(?:'([A-Za-z0-9 _-]+)'|([A-Za-z0-9_]+))\s*:\s*'[^']+'/g; let emm;
  while ((emm = emRe.exec(emojiT)) !== null) { const k = (emm[1] || emm[2] || '').trim().toLowerCase(); if (k && k !== 'record' && k !== 'image_emoji') emojiKeys.add(k); }
  let imgCovered = 0; imgKeys.forEach(function (k) { if (emojiKeys.has(k)) imgCovered++; });
  es.content = {
    vocabEntries: vocabEntries, vocabLevels: vocabLevels, vocabImageKeys: imgKeys.size, emojiKeys: emojiKeys.size, emojiCoverage: imgKeys.size ? Math.round((imgCovered / imgKeys.size) * 100) : 0,
    imagesInPublic: out.summary.publicImages
  };
  // flags
  const levelT = text('src/lib/learning/level.ts') || '';
  const profileT = text('src/app/(app)/profile/page.tsx') || '';
  const speechT = text('src/lib/speech.ts') || '';
  const tutorT = text('src/lib/ai/tutor.ts') || '';
  const providerT = text('src/lib/ai/provider.ts') || '';
  const convT = text('src/lib/ai/conversation.ts') || '';
  const convSrvT = text('src/lib/ai/conversation-server.ts') || '';
  const errorsT = text('src/lib/ai/errors.ts') || '';
  const pronT = text('src/lib/audio/pronunciation.ts') || '';
  const plannerT = text('src/lib/learning/planner.ts') || '';
  const practiceRouteT = text('src/app/api/practice/route.ts') || '';
  const allSrcText = Array.from(new Set(Array.from(allCodeTexts.values()))).join('\n');
  const nativeLogicHits = srcFiles.filter(function (f) { if (f.rel.indexOf('src/lib/') !== 0 && f.rel.indexOf('src/app/api/') !== 0) return false; const t = text(f.rel) || ''; return /native_language|nativeLanguage/.test(t); }).map(function (f) { return f.rel; });
  es.flags = {
    hasResetLevel: /resetLearnerLevel/.test(levelT) && es.files.resetApi && /api\/level\/reset/.test(profileT),
    hasProofBasedLevel: /PROMOTION_RULES/.test(levelT) && /assessLevel/.test(levelT),
    hasSrs: /scheduleCard/.test(text('src/lib/learning/srs.ts') || ''),
    hasMasteryEma: /updateMastery/.test(text('src/lib/learning/mastery.ts') || ''),
    hasAdaptivePlanner: /buildDailyPlan/.test(plannerT) && /predictDifficulties/.test(plannerT),
    hasAdaptivePractice: /getSkillLevels|weakest/i.test(practiceRouteT),
    practiceSkills: (practiceRouteT.match(/skillMap[\s\S]{0,600}/) || [''])[0],
    hasPlacementEvaluate: /evaluatePlacement/.test(text('src/content/placement.ts') || ''),
    hasPlacementServerGrading: /evaluatePlacement/.test(text('src/app/api/placement/submit/route.ts') || ''),
    hasLessonServerGrading: /gradeLessonSections/.test(text('src/lib/learning/lesson-grading.ts') || ''),
    hasReviewReceipts: /createReviewReceipt|gradeReviewCard/.test(text('src/lib/learning/review.ts') || ''),
    hasTutor: /askTutor/.test(tutorT) && es.files.tutor,
    hasTutorContext: /buildTutorContext/.test(tutorT),
    hasLocalTutorEngine: /localTutorReply/.test(tutorT),
    hasLLMProvider: /openai|anthropic/i.test(providerT) && /fetchWithTimeout|fetch\(/.test(providerT),
    hasLLMFallback: /localTutorReply|fallback|localConversationReply/i.test(convSrvT + tutorT),
    hasConversationScoring: /scoreUtterance/.test(convT),
    hasConversationReport: /buildConversationReport/.test(convSrvT),
    hasErrorRules: /detectErrors/.test(errorsT) && /autoCorrect/.test(errorsT),
    hasErrorPersistence: /error_patterns/.test(errorsT),
    hasPronunciationScoring: /scorePronunciation/.test(pronT),
    hasPronunciationPersianTips: /PERSIAN_SOUND_TIPS/.test(pronT),
    hasBrowserSpeechRecognition: /SpeechRecognition|webkitSpeechRecognition|recognitionSupported/.test(speechT),
    hasBrowserTts: /speechSynthesis|speak\(/.test(speechT),
    hasServerStt: /whisper|deepgram|speech-to-text|azure\.com\/.*speech/i.test(allSrcText),
    hasAudioFiles: out.summary.publicImages > 0,
    hasTranslationFade: /hideTranslation|fadeTranslation|translationLevel|hidePersianByLevel|gradualTranslation|translationFade|reduceTranslation/i.test(allSrcText),
    hasManualTranslationToggle: /نمایش ترجمه|پنهان کردن ترجمه/.test(text('src/app/(app)/lessons/[id]/page.tsx') || '') || /showFa/.test(text('src/app/(app)/stories/[id]/page.tsx') || ''),
    hasPersianVoice: /speakPersian/.test(text('src/lib/persian-voice.ts') || '') || /speakPersian/.test(speechT),
    hasNativeLanguageLogic: nativeLogicHits.length > 0,
    nativeLanguageLogicFiles: nativeLogicHits,
    hasEmojiIllustrations: /emojiFor/.test(text('src/components/picture-card.tsx') || ''),
    hasPictureCard: es.files.pictureCard,
    hasQuickPrompts: /quickPrompts|TUTOR_QUICK_PROMPTS/.test(tutorT + (text('src/app/api/tutor/route.ts') || '')),
    hasPersianGrammarContent: /explanationFa/.test(text('src/content/grammar.ts') || '') && /commonErrors/.test(text('src/content/grammar.ts') || ''),
    hasTests: { learning: hasFile('tests/learning.test.ts'), level: hasFile('tests/level.test.ts'), grading: hasFile('tests/grading.test.ts') },
    hasFeatureFlags: /guardRequestPath/.test(text('src/lib/api.ts') || ''),
    hasRateLimit: /enforceRateLimit/.test(text('src/lib/api.ts') || '')
  };
  es.practiceRouteHasReading = /reading\s*:\s*\[\s*'reading'\s*\]/.test(practiceRouteT);
  out.engine = es;

  // ---------- security static ----------
  const authT = text('src/lib/auth.ts') || '';
  const mwT = text('src/middleware.ts') || '';
  const apiT = text('src/lib/api.ts') || '';
  const nextCfgT = text('next.config.ts') || '';
  out.security = {
    auth: {
      file: authTsRel,
      hasCookieHttpOnly: /httpOnly\s*:\s*true/.test(authT),
      hasSameSiteNone: /sameSite\s*:\s*['"]none['"]/.test(authT),
      hasSameSiteLax: /sameSite\s*:\s*['"]lax['"]/.test(authT),
      hasSecure: /secure\s*:\s*(true|https)/.test(authT),
      hasPartitioned: /partitioned\s*:\s*(true|https)/.test(authT),
      hasBearer: /bearer/i.test(authT),
      hasXTokenHeader: /x-lingua-token/i.test(authT),
      hasQueryToken: /lingua_token/.test(authT),
      hasTokenVersion: /token_version/.test(authT),
      hasBcrypt: /bcrypt/.test(authT),
      sessionDays: (function () { const m = authT.match(/SESSION_DAYS\s*=\s*(\d+)/); return m ? Number(m[1]) : null; })(),
      hasJwtExpiry: /setExpirationTime/.test(authT)
    },
    middleware: { hasJwtVerify: /jwtVerify/.test(mwT), guardsAdmin: /\/api\/admin/.test(mwT), guardsTeacher: /\/api\/teacher/.test(mwT), corsWildcard: /Access-Control-Allow-Origin['"]\s*[:=]\s*['"]\*['"]/.test(mwT) || /'Access-Control-Allow-Origin'\s*:\s*'\*'/.test(mwT), allowsCredentials: /Access-Control-Allow-Credentials/i.test(mwT) },
    api: { hasNoStore: /no-store/.test(apiT), hasRateLimit: /rateLimit/.test(apiT), hasGuardRequestPath: /guardRequestPath/.test(apiT), rateBucketsInMemory: /new Map<|buckets\s*=\s*new Map/.test(apiT) || /const buckets = new Map/.test(apiT) },
    nextConfig: {
      frameAncestors: /frame-ancestors/.test(nextCfgT),
      nosniff: /nosniff/.test(nextCfgT),
      referrerPolicy: /Referrer-Policy/i.test(nextCfgT),
      permissionsPolicy: /Permissions-Policy/i.test(nextCfgT),
      poweredByHeaderFalse: /poweredByHeader\s*:\s*false/.test(nextCfgT),
      htmlNoCache: /no-cache/.test(nextCfgT)
    },
    // routes returning SELECT * FROM users need manual check that password_hash is not serialized
    selectStarUsers: srcFiles.filter(function (f) { return f.rel.indexOf('src/app/api/') === 0 && /SELECT \* FROM users/.test(text(f.rel) || ''); }).map(function (f) { return f.rel; })
  };

  // password_hash leak check for SELECT * FROM users routes
  out.security.selectStarUsersDetail = out.security.selectStarUsers.map(function (rel) {
    const t = text(rel) || '';
    const idx = t.lastIndexOf('return ok');
    const tail = idx >= 0 ? t.slice(idx) : '';
    const tail2 = tail.split('\n').slice(0, 90).join('\n');
    return { file: rel, selectStar: true, passwordHashInResponseBlock: /password_hash/.test(tail2) };
  });



  // ---------- extra signals ----------
  const logoutT = text('src/app/api/auth/logout/route.ts') || '';
  const allSrcJoined = Array.from(new Set(Array.from(allCodeTexts.values()))).join('\n');
  const pkgRawJoined = (() => { try { return fs.readFileSync(path.join(root, 'package.json'), 'utf8'); } catch (e) { return ''; } })();
  const wsMatch = allSrcJoined.match(/WebSocket|socket\.io|\bwss?:\/\//g) || [];
  const wsInPkg = /"(ws|socket\.io|socket\.io-client|engine\.io)"/.test(pkgRawJoined);
  const absFetch = [];
  for (const f of srcFiles) {
    if (f.rel.indexOf('src/app/api/') === 0) continue;
    const t = text(f.rel); if (!t) continue;
    const re = /fetch\(\s*['"`]https?:\/\//g; let m;
    while ((m = re.exec(t)) !== null) { if (absFetch.length < 10) absFetch.push({ file: f.rel, line: lineOf(t, m.index) }); }
  }
  const signals = {
    wsUsageCount: wsMatch.length, wsInDeps: wsInPkg,
    absoluteFetchInClient: absFetch,
    logoutClearsCookie: /clearSessionCookie/.test(logoutT),
    hasClearSessionCookieFn: /function clearSessionCookie|clearSessionCookie\s*=/.test(authT),
    passwordResetEmail: /nodemailer|sendgrid|postmark|resend\.com|smtp\.|sendMail/i.test(allSrcJoined),
    paymentGateway: /zarinpal|idpay|pay\.ir|stripe|payment_gateway|paymentGateway/i.test(allSrcJoined),
    certificatePdf: /jspdf|pdfkit|pdf-lib|certificate\.pdf|گواهی پایان/i.test(allSrcJoined),
    mediaUpload: /S3Client|aws-sdk|@aws-sdk|supabase\.storage|cloudinary/i.test(allSrcJoined),
    envExampleHasSecretDefault: out.secrets.envExampleDefault
  };
  out.signals = signals;
  out.engine.flags.hasPasswordResetEmail = signals.passwordResetEmail;
  out.engine.flags.hasPaymentGateway = signals.paymentGateway;

  console.log(JSON.stringify(out));
} catch (err) {
  console.log(JSON.stringify({ ok: false, error: String(err && err.stack || err).slice(0, 600) }));
}
