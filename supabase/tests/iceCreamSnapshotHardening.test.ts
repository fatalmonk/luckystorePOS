import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const migration = readFileSync(
  resolve(
    import.meta.dirname,
    '../migrations/20261220000027_harden_ice_cream_snapshot_store_visibility_and_args.sql',
  ),
  'utf8',
);

const visibilityTest = readFileSync(
  resolve(import.meta.dirname, './ice_cream_snapshot_visibility_and_args_test.sql'),
  'utf8',
);

describe('Ice Cream snapshot RPC hardening migration', () => {
  it('requires an explicit JSON boolean true for both storefront RPCs', () => {
    const publicPredicate = `COALESCE(metadata @> '{"is_public_storefront":true}'::jsonb, false)`;

    expect(migration.split(publicPredicate)).toHaveLength(3);
  });

  it('rejects NULL and non-contract pagination arguments', () => {
    expect(migration).toMatch(/p_limit IS DISTINCT FROM 1000/);
    expect(migration).toMatch(/p_offset IS DISTINCT FROM 0/);
    expect(migration).toMatch(/p_limit integer DEFAULT 1000/);
    expect(migration).toMatch(/p_offset integer DEFAULT 0/);
  });

  it('keeps the delegated catalog query fixed at the safe 1000/0 bounds', () => {
    expect(migration).toMatch(
      /search_storefront_catalog_v2\([\s\S]*?COALESCE\(p_item_ids, ARRAY\[\]::uuid\[\]\),\s*1000,\s*0\s*\)/,
    );
  });

  it('includes SQL regression cases for metadata types, isolation and count boundaries', () => {
    expect(visibilityTest).toContain(`'{"is_public_storefront":"true"}'::jsonb`);
    expect(visibilityTest).toContain(`'{"is_public_storefront":null}'::jsonb`);
    expect(visibilityTest).toContain('generate_series(2, 1000)');
    expect(visibilityTest).toContain('generate_series(1, 1001)');
    expect(visibilityTest).toContain('NULL, 0');
    expect(visibilityTest).toContain('1000, NULL');
    expect(visibilityTest).toContain('ROLLBACK;');
  });
});
