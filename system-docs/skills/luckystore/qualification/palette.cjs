// Browser-effective semantic palette contract, including negative fixtures.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const postcss = require('postcss');
const tailwindcss = require('tailwindcss');
const repo = process.argv[2];
const revision = process.argv[3];
if (!repo) throw new Error('Usage: node palette.cjs <repo> [revision]');
const cssPath = 'apps/admin_web/src/styles/tokens.css';
const css = revision
  ? execFileSync('git', ['-C', repo, 'show', revision + ':' + cssPath], {encoding: 'utf8'})
  : fs.readFileSync(path.join(repo, cssPath), 'utf8');
const skill = fs.readFileSync(path.join(__dirname, '../skills/lucky-store-design-system/SKILL.md'), 'utf8');
const section = skill.split('## Color Tokens (Semantic)')[1].split('## Typography')[0];
const rows = [...section.matchAll(/\| `(--color-[\w-]+)` \| `((?:bg|text|border)-[\w-]+)` \| `([^`]+)` \|/g)]
  .map(([, name, className, value]) => [name, className, value]);
const documentedClasses = rows.map(([, className]) => className);
assert.equal(rows.length, 28);
assert.equal(new Set(rows.map(([name]) => name)).size, 28);
const dark = [
  ['--color-success-default','#5ec98a'], ['--color-danger-default','#f47c7a'],
  ['--color-warning-default','#f5b84e'], ['--color-border-strong','#4a423b']
];
async function mismatches(page, rows, theme) {
  return page.evaluate(({rows, theme}) => {
    const root = document.documentElement;
    if (theme) root.dataset.theme = theme;
    else delete root.dataset.theme;
    const probe = document.createElement('span');
    document.body.append(probe);
    const canonical = value => {
      probe.style.color = '';
      probe.style.color = value;
      return probe.style.color ? getComputedStyle(probe).color : null;
    };
    const failures = [];
    for (const row of rows) {
      const [name, expected] = row.length === 2 ? row : [row[0], row[2]];
      const raw = getComputedStyle(root).getPropertyValue(name).trim();
      const actual = canonical(raw);
      if (!raw || actual === null || actual !== canonical(expected)) {
        failures.push({name, raw, actual, expected});
      }
    }
    probe.remove();
    return failures;
  }, {rows, theme});
}
(async () => {
  const configPath = path.resolve(repo, 'apps/admin_web/tailwind.config.js');
  const { default: config } = await import(pathToFileURL(configPath).href);
  const generated = await postcss([tailwindcss({
    ...config, content: [{raw: documentedClasses.map(name => `<div class="${name}"></div>`).join('\n')}]
  })]).process('@tailwind utilities;', {from: undefined});
  for (const name of documentedClasses) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const rule = generated.css.match(new RegExp(`\\.${escaped}\\s*\\{([^}]*)\\}`));
    assert.ok(rule, `Tailwind does not generate ${name}`);
    const row = rows.find(([, className]) => className === name);
    assert.match(rule[1], new RegExp(`var\\(${row[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\)`),
      `${name} is wired to the wrong CSS variable`);
  }
  const browser = await chromium.launch({executablePath: process.env.CHROME_PATH, headless: true, args: ['--disable-background-networking']});
  try {
    const context = await browser.newContext();
    await context.route(/^https?:/, route => route.abort());
    const page = await context.newPage();
    await page.setContent('<!doctype html><html><head></head><body></body></html>');
    await page.addStyleTag({content: css});
    const lightFailures = await mismatches(page, rows, null);
    const darkFailures = await mismatches(page, dark, 'dark');
    assert.deepEqual({lightFailures, darkFailures}, {lightFailures: [], darkFailures: []});
    // Verify the aliases used by existing components, not only the documented names.
    const aliases = [
      ['--color-success','#1e5c3a'], ['--warm-success','#1e5c3a'],
      ['--color-success-dark','#1e5c3a'],
      ['--color-danger','#a32624'], ['--warm-danger','#a32624'],
      ['--color-warning','#8c4200'], ['--warm-warning','#8c4200'],
      ['--warm-border-strong','#d6d3d1']
    ];
    assert.deepEqual(await mismatches(page, aliases, null), []);
    const darkAliases = aliases.map(([name]) => [name, name.includes('success') ? '#5ec98a' : name.includes('danger') ? '#f47c7a' : name.includes('warning') ? '#f5b84e' : '#4a423b']);
    assert.deepEqual(await mismatches(page, darkAliases, 'dark'), []);
    for (const [name, , value] of rows) {
      const TEST_MUTATION = '#123456';
      const ALT_MUTATION = '#654321';
      const replacement = value.toLowerCase() === TEST_MUTATION ? ALT_MUTATION : TEST_MUTATION;
      await page.evaluate(({name,replacement}) => {
        document.documentElement.removeAttribute('data-theme');
        document.documentElement.style.setProperty(name, replacement);
      }, {name,replacement});
      assert.ok((await mismatches(page, rows, null)).some(f => f.name === name), 'Mutation not rejected: ' + name);
      await page.evaluate(name => document.documentElement.style.removeProperty(name), name);
    }
    for (const [name] of dark) {
      await page.evaluate(name => document.documentElement.style.setProperty(name, 'var(' + name + ')'), name);
      assert.ok((await mismatches(page, rows, null)).some(f => f.name === name), 'Cycle not rejected: ' + name);
      await page.evaluate(name => document.documentElement.style.removeProperty(name), name);
    }
    assert.deepEqual(await mismatches(page, rows, null), []);
    console.log(`Generated Tailwind utilities: ${documentedClasses.length}/${documentedClasses.length}; computed light palette: 28/28; dark affected tokens: 4/4; light/dark aliases: 16/16; color mutations: 28/28 rejected; cycles: 4/4 rejected`);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
