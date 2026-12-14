import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const licenses = ['three', '@fontsource/barlow-condensed', '@fontsource/noto-sans-kr']
writeFileSync(
  'dist/licenses.txt',
  licenses
    .map((pkg) => pkg + '\n' + readFileSync('node_modules/' + pkg + '/LICENSE', 'utf8'))
    .join('\n\n'),
)
const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile())
  .map((e) => './' + (e.parentPath + '/' + e.name).replaceAll('\\', '/').replace(/^dist\//, ''))
  .sort()
const hash = createHash('sha256').update(readFileSync('tools/cache.mjs'))
for (const file of files) hash.update(file).update(readFileSync('dist/' + file))
const version = 'rally-' + hash.digest('hex').slice(0, 14)
writeFileSync(
  'dist/sw.js',
  `
const version='${version}'
const files=${JSON.stringify(files)}
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(version).then(cache=>cache.addAll(files.map(f=>new Request(f,{cache:'reload'})))))
})
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('rally-')&&k!==version).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))
})
self.addEventListener('fetch',event=>{
  const r=event.request
  if(r.method!=='GET'||!r.url.startsWith(self.registration.scope))return
  event.respondWith(caches.open(version).then(async c=>
    await c.match(r.mode==='navigate'?'./index.html':r,{ignoreVary:true})||fetch(r)))
})
`,
)
console.log(files.length + '개 파일을 오프라인 목록에 등록했습니다.')
