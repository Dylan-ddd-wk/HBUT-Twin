// Re-encode imagery from the original masters. The full-detail WebGL map stays unchanged.
process.env.HBUT_COMPACT='1';
await import('./media.mjs');
await import('../build.mjs');
