import assert from 'node:assert/strict';
import worker from './worker.mjs';
const size=3224587090;
const env={MODE:'r2',PUBLIC_ORIGIN:'https://marbleworld.github.io',RASTERS:{async list(){return {objects:[{key:'rasters/Firecon_Westwide_20261029.tif',size,etag:'v1'},{key:'rasters/Firecon_Westwide_20261030.tif',size,etag:'v2'},{key:'rasters/private.pdf',size:100,etag:'private'},{key:'rasters/sub/Firecon_Westwide_20261031.tif',size,etag:'private2'}],truncated:false}},async get(key,{range,onlyIf}){return {size,etag:onlyIf.etagMatches,body:new Response(new Uint8Array(range.length)).body}}}};
const call=(p,opts)=>worker.fetch(new Request('https://test.invalid'+p,opts),env);
let r=await call('/api/rasters');assert.equal(r.status,200);const {rasters}=await r.json();assert.equal(rasters.length,2);assert.ok(!JSON.stringify(rasters).includes('private'));const item=rasters[0];const p='/api/rasters/'+item.id+'?v='+item.eTag;
for(const start of [0,Math.floor(size/2)]){r=await call(p,{headers:{Range:`bytes=${start}-${start+32767}`}});assert.equal(r.status,206);assert.equal(r.headers.get('content-range'),`bytes ${start}-${start+32767}/${size}`);assert.equal((await r.arrayBuffer()).byteLength,32768);}
for(const range of [undefined,'bytes=0-','bytes=0-16777216','bytes=0-100,200-300','bytes=3224587090-3224587100']){r=await call(p,{headers:range?{Range:range}:{}});assert.equal(r.status,416);}
assert.equal((await call('/api/rasters/private.pdf?v=x')).status,404);
assert.equal((await call(p,{method:'POST'})).status,405);
assert.equal((await call('/api/rasters/'+item.id+'?v=wrong',{headers:{Range:'bytes=0-1'}})).status,409);
assert.equal((await call(p,{method:'HEAD'})).headers.get('content-length'),String(size));
assert.equal((await call(p,{method:'OPTIONS'})).status,204);
console.log('PASS: mock inventory, allowlist, 2 partial ranges, range rejection, read-only, revision, HEAD, CORS preflight.');
