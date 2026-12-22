// Pornește aplicația cu date izolate, completează prin interfață și salvează capturi + PDF în smoke-out/.
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import electron from 'electron';

rmSync('smoke-out', { recursive: true, force: true });
const child = spawn(electron, ['scripts/smoke-main.cjs'], { stdio: 'inherit' });
const timer = setTimeout(() => child.kill(), 60_000);
child.on('close', (code) => {
  clearTimeout(timer);
  process.exit(code ?? 1);
});
