import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const tokensCss = readFileSync(resolve(__dirname, './tokens.css'), 'utf8');
const componentsCss = readFileSync(resolve(__dirname, './components.css'), 'utf8');

function findCustomPropertyCycles(block: string): string[] {
  const withoutComments = block.replace(/\/\*[\s\S]*?\*\//g, '');
  const declarations = new Map<string, string>();
  for (const match of withoutComments.matchAll(/(--[a-zA-Z0-9-]+)\s*:\s*([^;]+);/g)) {
    declarations.set(match[1], match[2].trim());
  }

  const cycles: string[] = [];
  for (const [start] of declarations) {
    const visit = (name: string, stack: string[]) => {
      const value = declarations.get(name);
      if (!value) return;
      for (const ref of value.matchAll(/var\(\s*(--[a-zA-Z0-9-]+)/g)) {
        const target = ref[1];
        const idx = stack.indexOf(target);
        if (idx !== -1) {
          cycles.push(`${stack.slice(idx).join(' -> ')} -> ${target}`);
          return;
        }
        if (declarations.has(target)) {
          visit(target, [...stack, target]);
        }
      }
    };
    visit(start, [start]);
  }
  return cycles;
}

describe('Admin design tokens and dashboard typography specificity', () => {
  it('has no circular custom-property references in :root or dark theme', () => {
    const rootBlock = tokensCss.match(/:root\s*\{([\s\S]*?)\n\}/)?.[1] ?? '';
    const darkBlock = tokensCss.match(/\[data-theme="dark"\]\s*\{([\s\S]*?)\n\}/)?.[1] ?? '';

    expect(rootBlock.length).toBeGreaterThan(0);
    expect(darkBlock.length).toBeGreaterThan(0);
    expect(findCustomPropertyCycles(rootBlock)).toEqual([]);
    expect(findCustomPropertyCycles(darkBlock)).toEqual([]);
  });

  it('keeps dashboard container p and h2 defaults at zero specificity so Tailwind utilities apply', () => {
    expect(componentsCss).toContain(':where(.dashboard-container h2)');
    expect(componentsCss).toContain(':where(.dashboard-container p)');
    expect(componentsCss).not.toMatch(/^\.dashboard-container\s+p\s*\{/m);
    expect(componentsCss).not.toMatch(/^\.dashboard-container\s+h2\s*\{/m);
  });
});
