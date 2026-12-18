export function downloadIdentity(report,downloadTime=new Date()) {
 const backend=report.configuration?.backend??(report.pairedGeneration?'paired':report.rows?.find(r=>r.kind==='generate')?.backend??'js');
 const token=({'js':'js','wasm-uniqueness':'wasm','paired':'paired'})[backend];
 const mode=report.configuration?.mode??report.mode;
 if(!token||!['quick','full'].includes(mode))throw RangeError('Report requires a known backend and workload');
 const started=new Date(report.date),valid=typeof report.date==='string'&&report.date.length>0&&Number.isFinite(started.getTime());
 const date=valid?started:downloadTime;
 if(!Number.isFinite(date.getTime()))throw RangeError('No valid filename timestamp');
 const timestamp=date.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
 return {filename:`sudoku-device-benchmark-${token}-${mode}-${timestamp}.json`,timestampSource:valid?'run-start':'download-time',timestamp:date.toISOString()};
}
