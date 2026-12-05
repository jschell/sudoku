#!/usr/bin/env node
// Usage: node tools/bench.mjs [--full] [--seed=bench] [--out=bench-node.json]
import { writeFileSync } from 'node:fs';
import os from 'node:os';
import { runBench } from '../js/bench-core.js';

const args = process.argv.slice(2);
const opt = (name, dflt) => args.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? dflt;
const profile = args.includes('--full') ? 'full' : 'quick';
const env = { runtime: `node ${process.version}`, platform: `${os.platform()} ${os.arch()}`, cpu: os.cpus()[0]?.model ?? 'unknown' };
const report = await runBench({ profile, seed: opt('seed', 'bench'), env, onProgress: (t) => { if (process.stderr.isTTY) process.stderr.write(`\r${t.padEnd(40)}`); } });
if (process.stderr.isTTY) process.stderr.write('\n');
const json = JSON.stringify(report, null, 2);
const out = opt('out', null);
if (out) writeFileSync(out, json + '\n');
console.log(json);
