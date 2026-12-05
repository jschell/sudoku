// Runs the benchmark off the main thread for bench.html.
import { runBench } from './bench-core.js';

self.onmessage = async (e) => {
  try {
    const report = await runBench({ ...e.data, onProgress: (text) => self.postMessage({ type: 'progress', text }) });
    self.postMessage({ type: 'done', report });
  } catch (err) {
    self.postMessage({ type: 'error', message: String(err?.message ?? err) });
  }
};
