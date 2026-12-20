// Runs duels across all CPU cores. Results come back in job order.
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import type { Job, JobResult } from './worker';

export async function runParallel(jobs: Job[], threads = availableParallelism()): Promise<JobResult[]> {
  const buckets: Job[][] = Array.from({ length: threads }, () => []);
  jobs.forEach((j, i) => buckets[i % threads].push(j));
  const results: JobResult[] = [];
  await Promise.all(buckets.filter((b) => b.length).map((b) => new Promise<void>((resolve, reject) => {
    const w = new Worker(new URL('./worker.ts', import.meta.url), { workerData: { jobs: b }, execArgv: ['--import', 'tsx'] });
    w.on('message', (r: JobResult) => results.push(r));
    w.on('error', reject);
    w.on('exit', () => resolve());
  })));
  return results.sort((a, b) => a.id - b.id);
}
