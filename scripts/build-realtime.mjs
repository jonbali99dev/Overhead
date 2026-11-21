import {build} from 'esbuild';
await build({stdin:{contents:"export {RealtimeClient} from '@supabase/realtime-js';",resolveDir:process.cwd(),sourcefile:'realtime-entry.js'},outfile:'public/vendor/realtime.js',bundle:true,format:'esm',platform:'browser',target:'es2022',minify:true,legalComments:'eof'});
