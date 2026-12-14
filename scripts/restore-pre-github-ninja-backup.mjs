#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const backupRoot = path.join(root, '.backups', 'pre-github-ninja-archive');
const manifestPath = path.join(backupRoot, 'RESTORE_MANIFEST.json');

if (!fs.existsSync(manifestPath)) {
  console.error('Restore point not found at:', backupRoot);
  process.exit(1);
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
console.log(`Restoring checkpoint "${manifest.checkpointName}" (${manifest.createdAt})...`);

for (const item of manifest.items) {
  const srcPath = path.join(backupRoot, item);
  const destPath = path.join(root, item);
  if (!fs.existsSync(srcPath)) continue;
  fs.rmSync(destPath, { recursive: true, force: true });
  fs.cpSync(srcPath, destPath, { recursive: true });
  console.log(`  restored -> ${item}`);
}

console.log('Restore complete. Run "npm run build" or restart dev server if running.');
