(() => {
  const $=s=>document.querySelector(s), grid=$('#products'), status=$('#status'), filters=$('#filters'), more=$('#more'), search=$('#search'), sort=$('#sort');
  const categories=['Wszystkie','Nosidła dla psów','Nosidła dla kotów','Ubranka dla psów','Dla opiekunów','Pozostałe'];
  const en=document.documentElement.lang==='en';
  const labelsEn=['All','Dog carriers','Cat carriers','Dog clothing','For pet owners','Other'];
  const label=c=>en?(labelsEn[categories.indexOf(c)]||c):c;
  const T=(pl,enText)=>en?enText:pl;
  const shopUrl=en?'https://sisidogcouture.com/en_GB/index':'https://sisidogcouture.com/';
  const state={data:[],filter:'Wszystkie',subfilter:null,panelOpen:false,limit:12,preview:false,error:false,loading:true};
  const demo = window.__PREVIEW_PRODUCTS__ || [];
  function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
  function safeLink(raw, image=false){try{const u=new URL(raw);return u.protocol==='https:'&&['sisidogcouture.com','www.sisidogcouture.com','sklep735093.shoparena.pl'].includes(u.hostname)?u.href:null}catch{return null}}
  const subpanel=el('div','catalog-subpanel');
  subpanel.id='catalog-subpanel';
  subpanel.hidden=true;
  subpanel.setAttribute('role','group');
  filters.parentElement.insertAdjacentElement('afterend',subpanel);
  function external(a,url){a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a}
  const normalize=s=>String(s||'').toLocaleLowerCase('pl').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ł/g,'l');
  // Match individual words, not just one exact phrase. Keep search tolerant of
  // Polish accents, punctuation, and the common grammatical forms of catalogue terms.
  const wordKey=w=>{
    if(/^nosid(?:l|el)/.test(w))return 'nosidl';
    if(/^(?:pies|psa|psy|psow|psu|psem|psie|psom|psami|psach)$/.test(w))return 'pies';
    if(/^(?:kot|kota|koty|kotow|kotu|kotem|kotom|kotami|kotach|kocie)$/.test(w))return 'kot';
    if(/^ubrank/.test(w))return 'ubrank';
    if(/^sukien(?:k|ek)/.test(w))return 'sukienk';
    if(/^bluz/.test(w))return 'bluz';
    if(/^(?:rozow|czarn|bial|bezow|niebiesk|turkusow|zielon|szar|brazow|fioletow|czerwon|kremow|granatow)/.test(w)){
      const color=w.match(/^(?:rozow|czarn|bial|bezow|niebiesk|turkusow|zielon|szar|brazow|fioletow|czerwon|kremow|granatow)/);return color[0];
    }
    return w;
  };
  const words=s=>(normalize(s).match(/[a-z0-9]+/g)||[]).map(wordKey);
  const ignored=new Set(['dla','do','na','z','ze','i','w','we','o','a','of','for','the','and','with']);
  function queryWords(s){const all=words(s);const useful=all.filter(w=>!ignored.has(w));return useful.length?useful:all}
  function productSlug(p){try{return decodeURIComponent(new URL(p.url).pathname.split('/').at(-2)||'')}catch{return ''}}
  const subcategories={
    'Ubranka dla psów':[['Bluzy dla psa','Bluzy','Hoodies'],['Kombinezony dla psa','Kombinezony','Jumpsuits'],['Bluzeczki dla psa','Bluzeczki','Tops'],['Sukienki dla psa','Sukienki','Dresses']],
    'Dla opiekunów':[['Bluzy do noszenia psa','Bluzy do noszenia psa','Dog carrying hoodies'],['Bluzy do noszenia kota','Bluzy do noszenia kota','Cat carrying hoodies']]
  };
  function productSubcategory(p){
    const choices=subcategories[p.category];if(!choices)return null;
    if(choices.some(c=>c[0]===p.subcategory))return p.subcategory;
    // Fallback while the older snapshot is replaced by the next XML sync.
    const t=normalize(p.title+' '+productSlug(p)).replace(/[-_/]+/g,' ');
    if(p.category==='Dla opiekunów'){
      const cat=/\b(?:kota|kotow|kot|koty|cat|cats)\b/.test(t),dog=/\b(?:psa|psow|pies|psie|psy|dog|dogs)\b/.test(t);
      return cat&&!dog?'Bluzy do noszenia kota':dog&&!cat?'Bluzy do noszenia psa':null;
    }
    if(/kombinezon|jumpsuit|overall|dog suit/.test(t))return 'Kombinezony dla psa';
    if(/sukien|dress/.test(t))return 'Sukienki dla psa';
    if(/bluzecz|\b(?:t shirt|tshirt|dog top|shirt)\b/.test(t))return 'Bluzeczki dla psa';
    if(/bluz|hoodie|sweatshirt/.test(t))return 'Bluzy dla psa';
    return null;
  }
  function productWords(p){
    const sub=productSubcategory(p);
    const sublabel=subcategories[p.category]?.find(c=>c[0]===sub)?.[en?2:1];
    return words([p.title,p.category,label(p.category),sub,sublabel,productSlug(p)].filter(Boolean).join(' '));
  }
  function matchesSearch(p,q){if(!q.length)return true;const index=productWords(p);return q.every(term=>index.some(word=>word.includes(term)))}
  function choose(category,toggle=false){const close=toggle&&state.filter===category&&state.panelOpen&&!!subcategories[category];state.filter=category;state.subfilter=null;state.panelOpen=!close&&!!subcategories[category];state.limit=12;render()}
  function chooseSubcategory(subcategory){state.subfilter=subcategory;state.limit=12;render()}
  function renderFilters(){
    filters.replaceChildren();
    subpanel.replaceChildren();
    subpanel.hidden=true;
    for(const c of categories){
      if(c==='Pozostałe'&&!state.data.some(p=>p.category===c))continue;
      const hasChildren=!!subcategories[c]?.some(choice=>state.data.some(p=>p.category===c&&productSubcategory(p)===choice[0]));
      const b=el('button',hasChildren?'filter filter-expandable':'filter',label(c));b.type='button';
      b.setAttribute('aria-pressed',String(state.filter===c));
      if(hasChildren){b.setAttribute('aria-controls','catalog-subpanel');b.setAttribute('aria-expanded',String(state.filter===c&&state.panelOpen))}
      b.addEventListener('click',()=>choose(c,true));filters.append(b);
    }
    const choices=subcategories[state.filter];if(!choices||!state.panelOpen)return;
    const items=state.data.filter(p=>p.category===state.filter);
    const available=choices.filter(c=>items.some(p=>productSubcategory(p)===c[0]));
    if(!available.length)return;
    subpanel.setAttribute('aria-label',label(state.filter)+' — '+T('podkategorie','subcategories'));
    const heading=el('div','catalog-subheading');
    heading.append(el('strong','catalog-parent-name',label(state.filter)),el('span','catalog-subhint',T('Wybierz podkategorię','Choose a subcategory')));
    const row=el('div','catalog-subfilters');
    const add=(key,text)=>{const b=el('button','subfilter',text);b.type='button';b.setAttribute('aria-pressed',String(state.subfilter===key));b.addEventListener('click',()=>chooseSubcategory(key));row.append(b)};
    add(null,state.filter==='Ubranka dla psów'?T('Wszystkie ubranka','All clothing'):T('Wszystkie dla opiekunów','All for pet owners'));
    for(const c of available)add(c[0],c[en?2:1]);
    if(items.some(p=>!productSubcategory(p)))add('other',T('Inne','Other'));
    subpanel.append(heading,row);
    subpanel.hidden=false;
  }
  const fmt=p=>new Intl.NumberFormat(en?'en-GB':'pl-PL',{style:'currency',currency:p.currency==='EUR'?'EUR':'PLN'}).format(p.price);
  function card(p){const url=safeLink(p.url)||shopUrl;const a=external(el('a','product-image'),url);const imgUrl=state.preview&&typeof p.image==='string'&&p.image.startsWith('data:image/jpeg;base64,')?p.image:safeLink(p.image);if(imgUrl){const im=el('img');im.src=imgUrl;im.alt=p.title;im.loading='lazy';im.decoding='async';im.addEventListener('error',()=>{a.replaceChildren(el('span','','Sisi Dog Couture'));a.classList.add('fallback')});a.append(im)}else{a.classList.add('fallback');a.append(el('span','','Sisi Dog Couture'))}
    const article=el('article','product');article.append(a,el('p','product-category',p.category?label(p.category):T('Kolekcja','Collection')));const name=el('h3');name.append(external(el('a','',p.title),url));article.append(name);article.append(el('p','price',Number.isFinite(p.price)?(p.fromPrice?T('od ','from '):'')+fmt(p):T('Sprawdź cenę w sklepie','Check price in shop')));const stockText={in_stock:T('Dostępny w sklepie','Available in shop'),out_of_stock:T('Obecnie niedostępny','Currently unavailable'),preorder:T('Przedsprzedaż','Pre-order'),backorder:T('Na zamówienie','Made to order')}[p.availability]||T('Sprawdź dostępność wariantu','Check availability in shop');article.append(el('p','stock '+(p.availability==='in_stock'?'':'unknown'),stockText));article.append(external(el('a','quiet',T('Zobacz produkt ↗','View product ↗')),url));return article}
  function render(){renderFilters();grid.replaceChildren();if(state.loading){status.textContent=T('Wczytywanie kolekcji…','Loading collections…');more.hidden=true;return}if(state.error){status.textContent=T('Katalog nie jest teraz dostępny. Aktualne produkty, ceny i dostępność sprawdzisz bezpośrednio w sklepie.','The catalogue is currently unavailable. Discover current products, prices and availability directly in the shop.');grid.append(external(el('a','button outline',T('Przejdź do sklepu ↗','Visit the shop ↗')),shopUrl));more.hidden=true;return}
    const q=queryWords(search.value);let items=state.data.filter(p=>(state.filter==='Wszystkie'||p.category===state.filter)&&(state.subfilter===null||(state.subfilter==='other'?!productSubcategory(p):productSubcategory(p)===state.subfilter))&&matchesSearch(p,q));if(sort.value==='low'||sort.value==='high'){items.sort((a,b)=>{if(!Number.isFinite(a.price))return 1;if(!Number.isFinite(b.price))return -1;return sort.value==='low'?a.price-b.price:b.price-a.price})}else if(sort.value==='name')items.sort((a,b)=>a.title.localeCompare(b.title,en?'en':'pl'));
    status.textContent=(state.preview?T('Podgląd projektu — przykładowy odczyt produktów z Shopera. Ceny i dostępność nie są synchronizowane. · ','Design preview — sample shop data. Prices and availability are not synchronised. · '):T('Ceny i dostępność wariantów potwierdzisz w sklepie. · ','Confirm prices and variant availability in the shop. · '))+items.length+T(' produktów',items.length===1?' product':' products');if(!items.length)grid.append(el('p','',T('Nie znaleziono produktów w tej kolekcji. Zmień filtr lub wyszukiwane hasło.','No products found in this collection. Try another filter or search.')));for(const p of items.slice(0,state.limit))grid.append(card(p));more.hidden=items.length<=state.limit}
  search.addEventListener('input',()=>{state.filter='Wszystkie';state.subfilter=null;state.panelOpen=false;state.limit=12;render()});sort.addEventListener('change',()=>{state.limit=12;render()});more.addEventListener('click',()=>{state.limit+=12;render()});document.querySelectorAll('[data-filter]').forEach(a=>a.addEventListener('click',()=>choose(a.dataset.filter)));render();
  async function start(){if(window.__SISI_PREVIEW__){state.preview=true;state.data=demo;state.loading=false;render();return}try{const response=await fetch('/api/catalog?lang='+(en?'en':'pl'),{headers:{Accept:'application/json'},cache:'no-store'});if(!response.ok)throw Error('catalog');const data=await response.json();if(!Array.isArray(data.products))throw Error('format');state.data=data.products.filter(p=>p&&typeof p.title==='string'&&safeLink(p.url));}catch{state.error=true}finally{state.loading=false;render()}}
  start();
})();
