import test from 'node:test';import assert from 'node:assert/strict';import {parseFeed,safeUrl} from './catalog.js';import worker from './worker.js';
const rss=items=>'<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel>'+items+'</channel></rss>';
const item=(title,price,availability,link='https://sisidogcouture.com/pl/p/Produkt/123')=>`<item><g:id>123</g:id><title><![CDATA[${title}]]></title><link>${link}</link><g:image_link>https://sisidogcouture.com/a.jpg</g:image_link><g:price>${price}</g:price><g:availability>${availability}</g:availability></item>`;
test('prices, category, stock, variant price range',()=>{let p=parseFeed(rss(item('Nosidło dla psa & pupila','290.00 PLN','out_of_stock')+item('Nosidło dla psa & pupila','250.00 PLN','in_stock')))[0];assert.equal(p.price,250);assert.equal(p.fromPrice,true);assert.equal(p.availability,'in_stock');assert.equal(p.category,'Nosidła dla psów');assert.equal(p.title,'Nosidło dla psa & pupila')});
test('unknown currency and availability are not invented',()=>{const p=parseFeed(rss(item('Sukienka','15 EUR','unknown')))[0];assert.equal(p.price,null);assert.equal(p.availability,'unknown')});
test('untrusted URLs and unsafe XML',()=>{assert.equal(safeUrl('https://sisidogcouture.com.evil.example/a'),null);assert.throws(()=>parseFeed('<!DOCTYPE rss><rss/>'));assert.throws(()=>parseFeed('<html/>'));assert.throws(()=>parseFeed(rss(item('P','10 PLN','in stock','https://evil.example/x'))))});
test('missing configuration returns 503',async()=>{const out=await worker.fetch(new Request('https://preview.example/api/catalog'),{},{});assert.equal(out.status,503)});
test('English feed uses EUR and recognises categories',()=>{let p=parseFeed(rss(item('Dog carrier','64.44 EUR','in stock')),Date.now(),'EUR')[0];assert.equal(p.price,64.44);assert.equal(p.currency,'EUR');assert.equal(p.category,'Nosidła dla psów')});
test('English does not use Polish feed; unsupported languages rejected',async()=>{const out=await worker.fetch(new Request('https://preview.example/api/catalog?lang=en'),{SHOPER_FEED_URL:'https://sisidogcouture.com/feed.xml'},{});assert.equal(out.status,503);assert.equal((await worker.fetch(new Request('https://preview.example/api/catalog?lang=de'),{},{})).status,400)});
test('feed diagnostic is private and reports HTTP status without the feed URL',async()=>{
 const {feedTest}=await import('./worker.js');
 const env={SHOPER_FEED_URL:'https://sisidogcouture.com/feed?token=private-test'};
 const result=await feedTest(env,'pl',async()=>new Response('private-test',{status:421,headers:{server:'cloudflare','content-type':'text/html'}}));
 assert.equal(result.stage,'http');assert.equal(result.status,421);
 assert(!JSON.stringify(result).includes('private-test'));
 assert.equal((await worker.fetch(new Request('https://preview.example/api/feed-test'),env,{})).status,404);
});
test('feed diagnostic distinguishes format and provides product counts',async()=>{
 const {feedTest}=await import('./worker.js');
 const env={SHOPER_FEED_URL:'https://sisidogcouture.com/feed?token=private-test'};
 const failed=await feedTest(env,'pl',async()=>new Response('<html/>'));
 assert.equal(failed.stage,'parse');
 const result=await feedTest(env,'pl',async()=>new Response(rss(item('Sukienka','15 PLN','in_stock'))));
 assert.equal(result.ok,true);assert.equal(result.count,1);assert.equal(result.withPrice,1);assert.equal(result.withAvailability,1);
});
const atom=items=>'<feed xmlns="http://www.w3.org/2005/Atom" xmlns:g="http://base.google.com/ns/1.0">'+items+'</feed>';
test('Shoper Google Atom: alternate links, shared fields, no private query values',()=>{
 const entry='<entry><title>Nosidło dla psa</title><link rel="self" href="https://sisidogcouture.com/console/secret"/><link rel="alternate" href="https://sisidogcouture.com/pl/p/Nosidlo/17?token=secret"/><g:price>299.00 PLN</g:price><g:image_link>https://sisidogcouture.com/img.jpg?token=secret</g:image_link><g:availability>in stock</g:availability></entry>';
 const p=parseFeed(atom(entry))[0];
 assert.equal(p.price,299);assert.equal(p.availability,'in_stock');assert.equal(p.url,'https://sisidogcouture.com/pl/p/Nosidlo/17');assert.equal(p.image,'https://sisidogcouture.com/img.jpg');assert.equal(p.category,'Nosidła dla psów');
});
test('Atom supports g:link as text and EUR',()=>{
 const entry='<entry><g:title>Dog carrier</g:title><g:link>https://sisidogcouture.com/en_GB/p/Carrier/7</g:link><g:price>64.44 EUR</g:price><g:availability>in_stock</g:availability><g:image_link>https://sisidogcouture.com/a.jpg</g:image_link></entry>';
 const p=parseFeed(atom(entry),Date.now(),'EUR')[0];assert.equal(p.price,64.44);assert.equal(p.currency,'EUR');assert.equal(p.title,'Dog carrier');
});
test('Worker reads static catalog; no upstream request',async()=>{
 const sample={updatedAt:new Date().toISOString(),products:[{title:'Nosidło',price:299}]};
 const env={ASSETS:{fetch:async r=>{assert.equal(new URL(r.url).pathname,'/catalog-pl.json');return Response.json(sample)}}};
 const out=await worker.fetch(new Request('https://preview.example/api/catalog?lang=pl'),env,{});
 assert.equal(out.status,200);assert.deepEqual(await out.json(),sample);
});
test('Worker rejects catalog older than two days',async()=>{
 const env={ASSETS:{fetch:async()=>Response.json({updatedAt:new Date(Date.now()-49*3600000).toISOString(),products:[]})}};
 assert.equal((await worker.fetch(new Request('https://preview.example/api/catalog?lang=pl'),env,{})).status,503);
});
