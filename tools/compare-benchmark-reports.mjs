#!/usr/bin/env node
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {compareBenchmarkReports} from './lib/compare-benchmark-reports.mjs';
const args=process.argv.slice(2),out=args.find(x=>x.startsWith('--out='))?.slice(6),inputs=args.filter(x=>!x.startsWith('--out='));
if(inputs.length!==2||args.filter(x=>x.startsWith('--out=')).length>1||inputs.some(x=>x.startsWith('--')))throw Error('Usage: node tools/compare-benchmark-reports.mjs baseline.json candidate.json [--out=comparison.json]');
const raw=await Promise.all(inputs.map(path=>readFile(path))),reports=raw.map(bytes=>JSON.parse(bytes));
const result=compareBenchmarkReports(...reports);
result.artifacts=raw.map((bytes,i)=>({role:i?'candidate':'baseline',path:inputs[i],bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')}));
const json=JSON.stringify(result,null,2)+'\n';
if(out){if(inputs.includes(out))throw Error('Output must not replace an input report');await writeFile(out,json,{flag:'wx'});}else process.stdout.write(json);
if(!result.eligibleForPerformanceReview)process.exitCode=2;
