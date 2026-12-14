import assert from 'node:assert/strict';
import worker from './worker.mjs';
const size=3224587090, env={MODE:'graph',TENANT_ID:'mock',CLIENT_ID:'mock',CLIENT_SECRET:'mock',DRIVE_ID:'mock',FOLDER_ID:'mock'};
let badRange=false, tokens=0, reads=0;
globalThis.fetch=async (url,options)=>{const u=new URL(url);if(u.hostname==='login.microsoftonline.com'){tokens++;return Response.json({access_token:'mock-token',expires_in:3600});}assert.equal(options.headers.Authorization,'Bearer mock-token');if(u.pathname.endsWith('/children'))return Response.json({value:[{id:'mock-item',name:'Firecon_Westwide_20261030.tif',size,file:{},eTag:'rev1'},{id:'private',name:'private.txt',size:50,file:{},eTag:'rev2'}]});if(u.pathname.endsWith('/contentStream')){reads++;const [a,b]=options.headers.Range.slice(6).split('-').map(Number);assert.equal(options.headers['If-Match'],'rev1');return new Response(new Uint8Array(b-a+1),{status:badRange?200:206,headers:{'Content-Range':`bytes ${a}-${b}/${size}`,'Content-Length':String(b-a+1)}});}throw Error('Unexpected upstream URL');};
const call=(p,opts)=>worker.fetch(new Request('https://test.invalid'+p,opts),env);
const {rasters}=await (await call('/api/rasters')).json();assert.equal(rasters.length,1);assert.ok(!JSON.stringify(rasters).includes('mock-item'));const p='/api/rasters/'+rasters[0].id+'?v='+rasters[0].eTag;
for(const start of [0,Math.floor(size/2)]){const r=await call(p,{headers:{Range:`bytes=${start}-${start+32767}`}});assert.equal(r.status,206);assert.equal((await r.arrayBuffer()).byteLength,32768);}
badRange=true;assert.equal((await call(p,{headers:{Range:'bytes=0-32767'}})).status,502);assert.equal(tokens,1);assert.equal(reads,3);
console.log('PASS: mocked Graph server authentication, folder inventory, token reuse, bounded reads, non-206 rejection.');
