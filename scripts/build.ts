import { build, context } from 'esbuild';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

function buildRest02() {
  const result = spawnSync('dotnet', ['build', 'REST02\\InfoGuard.Rest.slnx'], {
    stdio: 'inherit'
  });

  if (result.status !== 0) {
    throw new Error(`REST02 build failed with exit code ${result.status ?? 1}`);
  }
}

const main = async () => {
  const watch = process.argv.includes('--watch');

  rmSync('dist', { recursive: true, force: true });
  mkdirSync('dist', { recursive: true });

  const options = {
    entryPoints: {
      background: 'src/background.ts',
      content: 'src/content/main.ts',
      options: 'src/options.ts'
    },
    bundle: true,
    outdir: 'dist',
    format: 'iife',
    target: 'chrome110',
    sourcemap: true,
    logLevel: 'info'
  } satisfies Parameters<typeof build>[0];

  cpSync('public', 'dist', { recursive: true });

  if (watch) {
    const ctx = await context(options);
    await ctx.watch();
    console.log('Watching src/ ... (files in public/ are copied once; rerun build after changing them)');
    return;
  }

  await build(options);
  buildRest02();
  console.log('Built extension to dist/ and REST02 successfully.');
};

void main();
