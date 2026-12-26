import sax from 'sax';
const HOSTS=new Set(['sisidogcouture.com','www.sisidogcouture.com','sklep735093.shoparena.pl']);
export function safeUrl(value){try{const u=new URL(value);return u.protocol==='https:'&&HOSTS.has(u.hostname)&&!u.username&&!u.password&&!u.port?u.href:null}catch{return null}}
// Never publish feed query parameters, fragments, integration or admin URLs.
function publicLink(value,product=false){
 const u=safeUrl(value);if(!u)return null;
 const parsed=new URL(u);
 if(product&&!/\/p\//i.test(parsed.pathname))return null;
 if(/\/(?:console|admin|webapi)(?:\/|$)/i.test(parsed.pathname))return null;
 parsed.search='';parsed.hash='';return parsed.href;
}
const normalize=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ł/g,'l');
// Shoper's own product_type takes precedence over product names.
function classifyText(value){
 const t=normalize(value).replace(/[-_/]+/g,' ');
 const dog=/\b(?:psa|psow|pies|psie|psy|dog|dogs)\b/.test(t);
 const cat=/\b(?:kota|kotow|kot|koty|cat|cats)\b/.test(t);
 if(/bluz.*(?:nosz|przenos)|(?:hoodie|sweatshirt).*(?:carry|carrier|carrying)|(?:carry|carrying).*(?:hoodie|sweatshirt)/.test(t)){
  return {category:'Dla opiekunów',subcategory:cat&&!dog?'Bluzy do noszenia kota':dog&&!cat?'Bluzy do noszenia psa':null};
 }
 if(/nosidl|nosidel|sl(?:i|y)ng|carrier/.test(t)){
  if(cat&&!dog)return {category:'Nosidła dla kotów',subcategory:null};
  if(dog&&!cat)return {category:'Nosidła dla psów',subcategory:null};
 }
 if(/opiekun|pet owner/.test(t))return {category:'Dla opiekunów',subcategory:null};
 const clothing=subcategory=>({category:'Ubranka dla psów',subcategory});
 if(/kombinezon|jumpsuit|overall|dog suit/.test(t))return clothing('Kombinezony dla psa');
 if(/sukien|dress/.test(t))return clothing('Sukienki dla psa');
 if(/bluzecz|\b(?:t shirt|tshirt|dog top|shirt)\b/.test(t))return clothing('Bluzeczki dla psa');
 if(/bluz|hoodie|sweatshirt/.test(t))return clothing('Bluzy dla psa');
 if(/ubrank|swetr|dog clothing/.test(t))return clothing(null);
 return null;
}
export function classifyProduct(title,type,url){
 let slug='';try{slug=decodeURIComponent(new URL(url).pathname.split('/').at(-2)||'')}catch{}
 const name=classifyText(title+' '+slug);
 for(const segment of String(type||'').split('>').reverse()){
  const source=classifyText(segment);
  if(source)return {...source,subcategory:source.subcategory||(name?.category===source.category?name.subcategory:null)};
 }
 return name||{category:'Pozostałe',subcategory:null};
}
const avail=v=>({'in stock':'in_stock','out of stock':'out_of_stock','preorder':'preorder','backorder':'backorder'}[normalize(v).trim().replace(/_/g,' ')]||'unknown');
function getPrice(v,currency){const m=String(v||'').trim().match(/^([0-9]+(?:[.,][0-9]{1,2})?)\s+(PLN|EUR)$/i);return m&&m[2].toUpperCase()===currency?Number(m[1].replace(',','.')):null}
function validSale(fields, now,currency){const sale=getPrice(fields.sale_price,currency), base=getPrice(fields.price,currency);if(sale===null||base===null||sale>base)return base;const range=fields.sale_price_effective_date;if(!range)return sale;const [start,end]=range.split('/').map(Date.parse);return Number.isFinite(start)&&Number.isFinite(end)&&now>=start&&now<=end?sale:base}
export function parseFeed(xml, now=Date.now(),currency='PLN'){
 if(typeof xml!=='string'||xml.length>8_000_000||/<!DOCTYPE/i.test(xml))throw Error('Invalid XML');
 const parser=sax.parser(true,{xmlns:true,trim:false,normalize:false}), groups=new Map(), stack=[];
 let fields=null, root=null,count=0;
 const allowed=new Set(['id','title','link','image_link','price','sale_price','sale_price_effective_date','availability','product_type','item_group_id']);
 function add(){count++;if(count>10000)throw Error('Catalog too large');const f=fields;const title=f.title?.trim(),url=publicLink(f.link?.trim(),true),image=publicLink(f.image_link?.trim());if(!title||!url)return;
  const price=validSale(f,now,currency), availability=avail(f.availability);const item={title:title.slice(0,350),url,image,price,currency,availability,...classifyProduct(title,f.product_type,url),fromPrice:false};const canonical=new URL(url);canonical.search='';canonical.hash='';const group=canonical.href;
  const old=groups.get(group);if(!old){groups.set(group,item);return}const prices=[old.price,price].filter(Number.isFinite);const from=old.fromPrice||prices.length===2&&prices[0]!==prices[1];old.price=prices.length?Math.min(...prices):null;old.fromPrice=from;const order={in_stock:4,preorder:3,backorder:2,unknown:1,out_of_stock:0};if(order[availability]>order[old.availability])old.availability=availability;
 }
 parser.onopentag=node=>{
 const name=node.local.toLowerCase();
 if(!root)root=name;
 const itemName=root==='feed'?'entry':'item';
 if(name===itemName&&fields===null)fields={};
 const attr=k=>Object.values(node.attributes).find(a=>a.local===k)?.value;
 const direct=fields&&stack.at(-1)?.name===itemName;
 const atomLink=direct&&name==='link'&&node.uri==='http://www.w3.org/2005/Atom';
 let text='';
 if(atomLink&&(!attr('rel')||attr('rel')==='alternate'))text=attr('href')||'';
 stack.push({name,text,direct,skip:atomLink&&!!attr('rel')&&attr('rel')!=='alternate'});
};
 function append(t){if(fields&&stack.length&&stack.at(-1).direct&&!stack.at(-1).skip&&allowed.has(stack.at(-1).name)){const n=stack.at(-1);n.text=(n.text+t).slice(0,4000)}}
 parser.ontext=append;parser.oncdata=append;parser.onclosetag=()=>{const n=stack.pop();if(!n||!fields)return;if(n.name===(root==='feed'?'entry':'item')){add();fields=null}else if(n.direct&&!n.skip&&allowed.has(n.name)&&n.text.trim()){fields[n.name]=n.text.trim()}};
 parser.write(xml).close();if(!['rss','feed'].includes(root))throw Error('Not Google RSS or Atom feed');if(count>0&&!groups.size)throw Error('No matching items');return [...groups.values()];
}
