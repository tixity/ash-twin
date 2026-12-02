import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { relative } from 'node:path';
import fg from 'fast-glob';
import picomatch from 'picomatch';
import type { Project } from '../src/types';

const REPO_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const TEST_CALL = /\btest\(\s*(\d+)\s*,\s*['"]([a-z0-9_-]+)['"]/g;

interface ScannedSpec { file: string; ids: number[] }

async function scanSpecs(): Promise<ScannedSpec[]> {
  const abs = await fg('specs/**/*.spec.ts', { cwd: REPO_ROOT, absolute: true });
  return Promise.all(abs.map(async (p) => {
    const src = await readFile(p, 'utf8');
    const file = relative(REPO_ROOT, p).replace(/^specs\//, '');
    const ids: number[] = [];
    for (const m of src.matchAll(TEST_CALL)) ids.push(Number(m[1]));
    return { file, ids };
  }));
}

export async function listProjects(): Promise<Project[]> {
  const mod = await import(`${REPO_ROOT}/playwright.config.ts?ts=${Date.now()}`);
  const cfg = mod.default;
  const rawProjects = (cfg?.projects ?? []) as Array<{
    name: string;
    testMatch?: string | string[];
    metadata?: { tenant?: string; env?: string };
  }>;
  const specs = await scanSpecs();

  return rawProjects.map((p) => {
    const meta = p.metadata ?? {};
    const [tenantFromName, envFromName] = p.name.split('-');
    const patterns = Array.isArray(p.testMatch) ? p.testMatch
                   : p.testMatch ? [p.testMatch] : [];
    const isMatch  = picomatch(patterns);
    const matched  = new Set<number>();
    for (const s of specs) {
      if (isMatch(s.file)) for (const id of s.ids) matched.add(id);
    }
    return {
      name:            p.name,
      tenant:          meta.tenant ?? tenantFromName ?? p.name,
      env:             meta.env ?? envFromName ?? '',
      matchedTestIds:  [...matched].sort((a, b) => a - b),
    };
  });
}
