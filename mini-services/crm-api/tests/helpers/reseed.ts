/**
 * Test-only database reseed utility.
 *
 * Runs the canonical seed script (prisma/seed.ts) as a child process,
 * resetting the database to its initial state. No HTTP endpoint required.
 *
 * Usage (in test files):
 *   import { reseedDatabase } from '../helpers/reseed';
 *   beforeAll(() => { reseedDatabase(); });
 */
import { spawnSync } from 'bun';
import path from 'path';

export function reseedDatabase(): void {
  // tests/helpers/ → tests/ → mini-services/crm-api
  const crmApiDir = path.resolve(__dirname, '..', '..');

  const proc = spawnSync(['bun', 'run', 'prisma/seed.ts'], {
    cwd: crmApiDir,
    stdout: 'pipe',
    stderr: 'pipe',
  });

  if (proc.exitCode !== 0) {
    const stderr = new TextDecoder().decode(proc.stderr);
    throw new Error(
      `Database reseed failed (exit code ${proc.exitCode}):\n${stderr}`,
    );
  }
}
