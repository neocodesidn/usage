import test from 'node:test';import assert from 'node:assert/strict';import {authorized,loadAccounts,extractMetrics,checkAccount,checkEndpoint} from '../lib/monitor.js';
const key='inferway_live_test', token='a'.repeat(64);
test('admin fails closed',()=>{assert.equal(authorized('Bearer '+token,token),true);assert.equal(authorized('Bearer wrong',token),false);assert.equal(authorized('Bearer short','short'),false)});
test('duplicate keys rejected',()=>{assert.throws(()=>loadAccounts(JSON.stringify([{id:'a',name:'a',key},{id:'b',name:'b',key}])))});
test('only numeric known metrics, no secrets',()=>{assert.deepEqual(extractMetrics({data:{total_tokens:4,api_key:key,balance:'1.25',secret:{tokens:10}}}),[{path:'data.total_tokens',value:4},{path:'data.balance',value:1.25}])});
test('denied access is not zero',async()=>{assert.deepEqual(await checkEndpoint('usage',key,async()=>new Response('{}',{status:403})),{status:403,state:'access_denied',metrics:[]})});
test('unknown schema is explicit',async()=>{assert.equal((await checkEndpoint('usage',key,async()=>Response.json({unknown:2}))).state,'unmapped')});
test('account checks only two fixed endpoints and never returns key',async()=>{const urls=[];const r=await checkAccount({id:'a',name:'A',key},async(url,options)=>{urls.push(url);assert.equal(options.headers.Authorization,'Bearer '+key);return Response.json({total_tokens:12})});assert.equal(urls.length,2);assert.ok(urls.every(u=>/^https:\/\/api.inferway.ai\/v1\/(usage|billing)$/.test(u)));assert.ok(!JSON.stringify(r).includes(key));assert.equal(r.usage.metrics[0].value,12)});
