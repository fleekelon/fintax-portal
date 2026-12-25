// Emit an offline, single-document counterpart to the seven web routes.
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../',import.meta.url));
const built = await build({
  root, configFile:false, publicDir:false, logLevel:'error', base:'./', plugins:[react()],
  define:{ 'process.env.NODE_ENV':JSON.stringify('production') },
  worker:{format:'es'},
  build:{
    write:false, target:'es2022', minify:'esbuild', cssCodeSplit:false, modulePreload:false,
    lib:{ entry:join(root,'src/toolbox/main.tsx'), formats:['iife'],name:'FinTaxToolbox' },
    rollupOptions:{output:{inlineDynamicImports:true}},
  },
});
const output = (Array.isArray(built)?built[0]:built).output;
const scripts=output.filter(o=>o.type==='chunk');
const styles=output.filter(o=>o.fileName.endsWith('.css'));
if(scripts.length!==1||styles.length!==1||output.length!==2)throw Error('Unexpected external asset: '+output.map(o=>o.fileName));
const css=String(styles[0].source);
let code=scripts[0].code.replace(/<\/script/gi,'<\\/script');
if(code.includes('ima_qr.png'))throw Error('Knowledge base QR must be embedded');
const notice=await readFile(join(root,'public/toolbox-notices.txt'),'utf8');
const html=[
  '<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8">',
  '<meta name="viewport" content="width=device-width, initial-scale=1">',
  '<meta http-equiv="Content-Security-Policy" content="default-src \x27none\x27; script-src \x27unsafe-inline\x27 blob:; img-src data: blob:; style-src \x27unsafe-inline\x27; connect-src \x27none\x27; worker-src blob:; frame-src \x27self\x27 about:; base-uri \x27none\x27">',
  '<title>FinTax · 免费工具箱</title><style id="base-css">', css, '</style></head>',
  '<body><div id="root" data-tool="tools"></div><script id="entry-js">\n',
  '/*!\n', notice.replaceAll('*/','* /'), '\n*/\n',code,'\n</script></body></html>',
].join('');
await mkdir(join(root,'dist-offline'),{recursive:true});
await writeFile(join(root,'dist-offline','FinTax-免费工具箱.html'),html);
console.log('Offline toolbox ready:', Buffer.byteLength(html),'bytes');
