import {writeFile} from 'node:fs/promises';
const deployment={environment:process.env.VERCEL_ENV||'local',release:process.env.VERCEL_GIT_COMMIT_SHA||'local'};
await writeFile(new URL('../public/deployment.js',import.meta.url),`export const deployment=${JSON.stringify(deployment)};\n`);
