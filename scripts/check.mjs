import { spawn } from 'node:child_process';

function run(script) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, ['run', script], {
      stdio: 'inherit',
    });
    child.on('error', (error) => {
      console.error(`Could not start bun run ${script}:`, error.message);
      resolve(1);
    });
    child.on('close', (code) => resolve(code ?? 1));
  });
}

// Run the static checks side by side before the tests.
const staticChecks = ['lint', 'format:check', 'type-check'];
const staticResults = await Promise.all(staticChecks.map((script) => run(script)));

if (staticResults.some((code) => code !== 0)) process.exit(1);

if ((await run('test')) !== 0) process.exit(1);
