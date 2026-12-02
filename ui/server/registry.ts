import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { relative } from 'node:path';
import fg from 'fast-glob';
import type { TestEntry } from '../src/types';

const REPO_ROOT = fileURLToPath(new URL('../..', import.meta.url));

interface RegistryEntry { id: number; title: string }

async function loadRegistry(): Promise<RegistryEntry[]> {
  const mod = await import(`${REPO_ROOT}/specs/registry.ts?ts=${Date.now()}`);
  return mod.registry as RegistryEntry[];
}

const TEST_CALL = /\btest\(\s*(\d+)\s*,\s*['"]([a-z0-9_-]+)['"]/g;

async function scanSpecs(): Promise<Map<number, { category: string; file: string }>> {
  const files = await fg('specs/**/*.spec.ts', { cwd: REPO_ROOT, absolute: true });
  const map = new Map<number, { category: string; file: string }>();
  await Promise.all(files.map(async (abs) => {
    const src = await readFile(abs, 'utf8');
    const rel = relative(REPO_ROOT, abs);
    for (const match of src.matchAll(TEST_CALL)) {
      const id = Number(match[1]);
      const category = match[2];
      if (!map.has(id)) map.set(id, { category, file: rel });
    }
  }));
  return map;
}

export async function listTests(): Promise<TestEntry[]> {
  const [registry, scanned] = await Promise.all([loadRegistry(), scanSpecs()]);
  const out: TestEntry[] = [];
  for (const r of registry) {
    const s = scanned.get(r.id);
    if (!s) continue;
    out.push({ id: r.id, title: r.title, category: s.category, file: s.file });
  }
  return out.sort((a, b) => a.id - b.id);
}
