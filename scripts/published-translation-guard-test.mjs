import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { auditCacheNames, auditDist, auditHtml, auditStructured, protectedNameRules, translationFlags } from './published-translation-guard.mjs';

const options = {
  protectedNames: protectedNameRules({ 'ابن بطوطة': 'Ibn Battuta', 'أبو نواس': 'Abu Nuwas', 'آل سعود': 'Al Saud', 'وزارة الثقافة': 'Ministry of Culture' })
};
assert.equal(options.protectedNames.length, 3);
// This title and its Arabic original are the exact pre-#159 cache values for
// key 2c3180a2bb1c55b4ed956bab4f7a56688c03dbf9, not a fabricated counterexample.
const capturedTitle = 'The trip of a son of a bitch across cultures and peoples.';
const source = 'رحلة ابن بطوطة عبر الثقافات والشعوب';
const fixedTitle = "Ibn Battuta's Journey Across Cultures and Peoples";
for (const bad of [
  capturedTitle, 'That was BITCH.', 'You are a b\u200Bitch.', 'ｂｉｔｃｈ', 'b&#105;tch', 'mother—fucker', 'an asshole'
]) assert.ok(translationFlags(bad, 'en').includes('target-insult-en'), 'listed EN case must fail');
for (const harmless of [
  'Scunthorpe · Dick Whittington · Dickson · Cockburn',
  'assistance, class, assignment, associate and compass',
  'Bitchfield and Hancock and shittake notation and shitake mushrooms',
  'Attend the founder’s lecture as the son of a merchant',
  'https://example.org/a/bitch',
  'A list of geographic boundary changes'
]) assert.deepEqual(translationFlags(harmless, 'en'), [], harmless);
for (const bad of ['你是个王八蛋。', '傻 逼', '她是狗娘養的。', '你他妈的', '聊天内容 狗杂种'])
  assert.ok(translationFlags(bad, 'zh-Hans').includes('target-insult-zh'));
assert.deepEqual(translationFlags('我们去看京剧、操作系统与蛋糕制作展。', 'zh-Hans'), []);
assert.ok(translationFlags('中文中出现fuck英词', 'zh').includes('target-insult-en'));
assert.ok(translationFlags('A traveler from Tangier', 'en', { ...options, source }).some(code => code.startsWith('protected-name:')));
assert.deepEqual(translationFlags(fixedTitle, 'en', { ...options, source }), []);
assert.ok(translationFlags('A singer', 'en', { ...options, source: 'الشاعر أبو نُواس' }).some(code => code.startsWith('protected-name:')));
assert.ok(translationFlags('Saudi family', 'en', { ...options, source: 'سيرة آل سعود' }).some(code => code.startsWith('protected-name:')));
assert.ok(translationFlags('Saudi family', 'en', { ...options, source: 'الشعراء وآل سعود' }).some(code => code.startsWith('protected-name:')));
assert.deepEqual(translationFlags('Abu Nuwas · Al Saud', 'en', { ...options, source: 'أبو نواس وآل سعود' }), []);
assert.deepEqual(translationFlags('伊本·白图泰的旅行', 'zh-CN', { ...options, source }), [], 'English glossary is not a Chinese transliteration oracle');

const knownBadHtml = `<!doctype html><html lang="en"><head><title>${capturedTitle}</title>
<meta property="og:description" content="${capturedTitle}"><script type="application/ld+json">${JSON.stringify({
  '@type': 'Event', name: capturedTitle
})}</script></head><body><h1>The trip of a son of a <em>bi</em>tch across cultures and peoples.</h1>
<img alt="${capturedTitle}"><script>const fixture = '${capturedTitle}';</script><pre>${capturedTitle}</pre></body></html>`;
const findings = auditHtml(knownBadHtml, 'en', 'bad.html', options);
assert.equal(findings.length, 5, 'title, social meta, JSON-LD, DOM, and alt must fail; code does not count');
assert.ok(findings.some(item => /structured/.test(item.location)));
assert.deepEqual(auditHtml(`<html><head><title>${fixedTitle}</title></head><body>
<h1>${fixedTitle}</h1><code>${capturedTitle}</code><pre>${capturedTitle}</pre><script>const fixture = '${capturedTitle}';</script>
<a href="https://example.org/a/bitch" title="Class lineup">Source</a>
<p>Formatting, Bitchfield and Cockburn</p></body></html>`, 'en', 'fixed.html', options), []);
assert.deepEqual(auditHtml('<p>bit</p><p>ch</p><div>mother</div><div>fuckerfield</div>', 'en', 'blocks.html', options), []);
assert.ok(auditStructured({ title: capturedTitle, title_original: source }, 'en', 'pair.json', options).length >= 2);
assert.deepEqual(auditStructured({ title: fixedTitle, title_original: source, identifier: capturedTitle }, 'en', 'pair.json', options), []);
assert.deepEqual(auditCacheNames({ entries: {
  bad: { source, source_lang: 'ar', target_lang: 'en', text: capturedTitle },
  good: { source, source_lang: 'ar', target_lang: 'en', text: fixedTitle },
  zh: { source, source_lang: 'ar', target_lang: 'zh-CN', text: '伊本·白图泰的旅行' }
} }, options).issues.map(row => row.code), ['target-insult-en', 'protected-name:ابن بطوطة']);

// Mutate a route and data payload with distinct pollutants so a misplaced
// locale glob or 'HTML only' gate cannot accidentally look green.
const testDist = fs.mkdtempSync(path.join(os.tmpdir(), 'evl-translation-guard-'));
try {
  for (const locale of ['en', 'zh-Hans', 'ar']) fs.mkdirSync(path.join(testDist, locale));
  fs.writeFileSync(path.join(testDist, 'en', 'known.html'), knownBadHtml);
  fs.writeFileSync(path.join(testDist, 'zh-Hans', 'index.html'), '<html lang="zh-CN"><body><p>不要使用傻逼这类称呼。</p></body></html>');
  fs.writeFileSync(path.join(testDist, 'zh-Hans', 'events-catalog.json'), JSON.stringify({ title: '你这个王八蛋' }));
  fs.writeFileSync(path.join(testDist, 'ar', 'index.html'), '<html lang="ar"><body><pre>content outside this locale guard</pre></body></html>');
  const { counts, issues } = auditDist(testDist, options);
  assert.equal(counts.en.html, 1);
  assert.equal(counts.zh.html, 1);
  assert.equal(counts.zh.json, 1);
  assert.equal(issues.filter(row => row.code === 'target-insult-zh').length, 2);
} finally {
  fs.rmSync(testDist, { recursive: true, force: true });
}

const root = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).scripts;
const siteChain = pkg['ci:site-gates'].split(/\s*&&\s*/);
assert.ok(siteChain.includes('npm run test:translation-guard'), 'shared hard site gate must invoke translation guard unconditionally');
assert.equal(pkg['test:translation-guard'].split(/\s*&&\s*/).at(-1), 'node scripts/published-translation-guard.mjs', 'build scan cannot be removed or softened');

function assertWorkflowBlocking(workflow, jobName, command, builder, publishJobName) {
  const jobs = workflow.slice(workflow.indexOf('\njobs:\n') + 1)
    .split(/\n(?= {2}[\w-]+:\s*\n)/).slice(1);
  const job = jobs.find(block => block.startsWith(`  ${jobName}:\n`));
  assert.ok(job, `Missing job ${jobName}`);
  assert.doesNotMatch(job.split('\n    steps:')[0], /^ {4}(?:continue-on-error|if):/m, 'build/guard job cannot be optional');
  const steps = job.split(/\n(?= {6}- )/).slice(1);
  const invoke = /^ *run: *(.+?)\s*$/m;
  const before = typeof builder === 'string' ? builder : null;
  const buildAt = steps.findIndex(step => invoke.exec(step)?.[1] === before);
  const runAt = steps.findIndex(step => invoke.exec(step)?.[1] === command);
  assert.ok(buildAt >= 0 && runAt > buildAt, `guard must be after builder in ${jobName}: ${builder} #${buildAt} → ${command} #${runAt}`);
  assert.doesNotMatch(steps[runAt], /^ {8}(?:continue-on-error|if):/m, 'guard must be a hard step with no skip condition');
  if (!publishJobName) return;
  const uploadAt = steps.findIndex(step => /uses:\s*actions\/upload-pages-artifact@/.test(step));
  assert.ok(uploadAt > runAt, 'guard must be before artifact upload');
  for (const step of steps.slice(uploadAt).filter(step => /uses:\s*actions\/(?:upload-pages-artifact|deploy-pages)@/.test(step))) {
    assert.doesNotMatch(step, /^ {8}if:/m, 'upload/publish must keep the default successful-steps prerequisite');
  }
  if (publishJobName === jobName) {
    assert.ok(steps.findIndex(step => /uses:\s*actions\/deploy-pages@/.test(step)) > uploadAt);
  } else {
    const deployJob = jobs.find(block => block.startsWith(`  ${publishJobName}:\n`));
    assert.ok(deployJob?.split('\n').includes(`    needs: ${jobName}`), 'deploy job must need the guarded build job');
    assert.doesNotMatch(deployJob, /^ {4}(?:continue-on-error|if):|^ {8}if:/m, 'deploy job cannot bypass success prerequisites');
  }
}

const workflowSpecs = [
  ['pr-verify.yml', 'verify', 'npm run ci:site-gates', 'npm run build'],
  ['deploy.yml', 'build', 'npm run ci:site-gates', 'npm run build', 'deploy'],
  ['source-sync.yml', 'sync-build-deploy', 'npm run ci:site-gates', 'npm run sources:sync', 'sync-build-deploy'],
  ['pages.yml', 'build-and-deploy', 'npm run test:translation-guard', 'npm run build', 'deploy']
];
const candidatePublishers = new Set(workflowSpecs.filter(spec => spec.length === 5).map(spec => spec[0]));
for (const entry of fs.readdirSync(path.join(root, '.github/workflows'))) {
  if (!/\.ya?ml$/.test(entry)) continue;
  const definition = fs.readFileSync(path.join(root, '.github/workflows', entry), 'utf8');
  if (/uses:\s*actions\/deploy-pages@/.test(definition)) {
    assert.ok(candidatePublishers.has(entry), `Uncovered GitHub Pages publisher: ${entry}`);
  }
}
for (const [file, ...args] of workflowSpecs) {
  const yaml = fs.readFileSync(path.join(root, '.github/workflows', file), 'utf8');
  assertWorkflowBlocking(yaml, ...args);
  const index = yaml.indexOf(`        run: ${args[1]}`);
  assert.ok(index >= 0);
  const softened = `${yaml.slice(0, index)}        continue-on-error: true\n${yaml.slice(index)}`;
  const skipped = `${yaml.slice(0, index)}        if: false\n${yaml.slice(index)}`;
  assert.throws(() => assertWorkflowBlocking(softened, ...args));
  assert.throws(() => assertWorkflowBlocking(skipped, ...args));
}
console.log('published translation fixtures, negatives and workflow mutation controls passed');
