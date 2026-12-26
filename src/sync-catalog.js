import {readFile,writeFile,rename} from 'node:fs/promises';
import {parseFeed} from './catalog.js';
const [lang,file]=process.argv.slice(2);
if(!['pl','en'].includes(lang)||!file){console.error('Invalid input');process.exit(1)}
const currency=lang==='en'?'EUR':'PLN';
const output='public/catalog-'+lang+'.json';
try{
 const xml=await readFile(file,'utf8');
 const products=parseFeed(xml,Date.now(),currency);
 const priced=products.filter(p=>Number.isFinite(p.price)).length;
 const images=products.filter(p=>p.image).length;
 const availability=products.filter(p=>p.availability!=='unknown').length;
 console.log(lang+': products='+products.length+', prices='+priced+', images='+images+', availability='+availability+', currency='+currency);
 // Do not replace good data if the source is empty or incompatible.
 if(!products.length||!priced||!images||!availability)throw Error('Invalid catalog fields');
 const safe=JSON.stringify(products);
 if(process.env.SHOPER_FEED_URL){
  const source=new URL(process.env.SHOPER_FEED_URL);
  for(const [,value] of source.searchParams)if(value.length>=12&&safe.includes(value))throw Error('Source credential detected');
 }
 let previous=null;
 try{previous=JSON.parse(await readFile(output,'utf8'))}catch{}
 const now=Date.now();
 if(previous&&JSON.stringify(previous.products)===safe&&Number.isFinite(Date.parse(previous.updatedAt))&&previous.updatedAt.slice(0,10)===new Date(now).toISOString().slice(0,10)){
  console.log('No catalogue change');process.exit(0);
 }
 const content=JSON.stringify({updatedAt:new Date(now).toISOString(),products},null,2)+'\n';
 await writeFile(output+'.tmp',content);await rename(output+'.tmp',output);
 console.log('Catalog prepared');
}catch{console.error('Catalog validation failed; previous catalog kept.');process.exit(1)}
