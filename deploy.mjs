// Renders firestore.rules from the template + owners.json (kept out of git), then deploys.
// Usage: node deploy.mjs            -> rules + hosting
//        node deploy.mjs hosting    -> only hosting
import { readFileSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

const owners = JSON.parse(readFileSync('owners.json', 'utf8')).map((e) => String(e).trim().toLowerCase());
if (!owners.length || owners.some((e) => !/^[^@\s']+@[^@\s']+$/.test(e))) throw new Error('owners.json must be a list of emails');
const list = '[' + owners.map((e) => `'${e}'`).join(', ') + ']';
writeFileSync('firestore.rules', readFileSync('firestore.rules.template', 'utf8').replace('__OWNER_EMAILS__', list));

const only = process.argv[2] || 'firestore:rules,hosting';
execSync(`npx -y firebase-tools@latest deploy --only ${only} --project daftar-photographer --non-interactive`, { stdio: 'inherit' });
