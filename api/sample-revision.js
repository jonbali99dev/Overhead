import {createHash} from 'node:crypto';

export default async function handler(req, res) {
 if (req.method !== 'GET') {
  res.setHeader('Allow', 'GET');
  return res.status(405).json({error: 'GET only'});
 }

 try {
  const response = await fetch('https://sampleroastery.cargo.site/', {
   signal: AbortSignal.timeout(8000),
   headers: {'Cache-Control': 'no-cache'}
  });
  if (!response.ok) throw new Error('Cargo unavailable');
  const html = await response.text();
  if (!html.includes('window.__PRELOADED_STATE__=')) throw new Error('Unexpected Cargo response');
  const revision = createHash('sha256').update(html).digest('hex');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=30');
  return res.status(200).json({revision});
 } catch {
  res.setHeader('Cache-Control', 'no-store');
  return res.status(503).json({error: 'Menu revision unavailable'});
 }
}
