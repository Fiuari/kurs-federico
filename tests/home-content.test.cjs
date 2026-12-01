const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {JSDOM} = require('jsdom');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const about = JSON.parse(read('data/about.json'));
const gallery = JSON.parse(read('data/gallery.json'));
const tick = () => new Promise(setImmediate);
async function setup(base, handler) {
  const dom = new JSDOM(read('index.html'), {url:base, runScripts:'outside-only'});
  const w = dom.window, d = w.document, requests = [], observed = [];
  w.matchMedia = () => ({matches:true, addEventListener(){}});
  w.IntersectionObserver = class {observe(node){observed.push(node);}};
  w.AbortController = AbortController;
  w.fetch = async (url, options) => {
    requests.push(String(url));
    assert(options.signal);
    return handler(String(url));
  };
  w.eval(read('assets/js/images.js'));
  w.eval(read('assets/js/translations-uk.js'));
  w.eval(read('assets/js/i18n.js'));
  await tick();
  w.HotelI18n.setLanguage('uk');
  w.eval(read('assets/js/script.js'));
  const roomBefore = d.querySelector('#rooms').innerHTML;
  Object.defineProperty(d, 'currentScript', {value:{src:new URL('assets/js/home-content.js',base).href}});
  w.eval(read('assets/js/home-content.js'));
  await tick(); await tick();
  assert.equal(d.querySelector('#rooms').innerHTML, roomBefore, 'Supabase room catalogue unchanged');
  return {dom,w,d,requests,observed};
}
(async () => {
  for (const base of ['https://example.test/kurs-federico/index.html','http://localhost:5500/index.html']) {
    const {dom,w,d,requests,observed} = await setup(base, async url => ({ok:true,json:async()=>url.endsWith('about.json') ? about : gallery}));
    assert.deepEqual(requests.sort(), ['data/about.json','data/gallery.json'].map(f=>new URL(f,base).href).sort());
    assert.equal(d.querySelectorAll('[data-json-state="ready"]').length,2);
    assert.equal(d.querySelectorAll('.gallery-grid > img').length,gallery.length);
    assert.equal(d.querySelectorAll('.gallery-prymit-wr').length,1);
    const img = d.querySelector('.gallery-grid .galtwo');
    assert(observed.includes(img),'new photos registered for scroll animation');
    assert.equal(img.getAttribute('src'),new URL('assets/img/optimized/gallerytwo.png.webp',base).href);
    assert.equal(d.querySelector('#about h3').textContent,'Висока якість');
    w.HotelI18n.setLanguage('en');
    assert.equal(d.querySelector('#about h3').textContent,about.heading);
    assert.equal(d.querySelectorAll('.json-notice:not([hidden])').length,0);
    dom.window.close();
  }
  let fail = true;
  const context = await setup('https://example.test/kurs-federico/index.html', async url => {
    if(url.endsWith('about.json') && fail) return {ok:false,status:404};
    return {ok:true,json:async()=>url.endsWith('about.json') ? {heading:'<img onerror="alert(1)">',paragraphs:['Changed JSON text']} : gallery};
  });
  const {d,dom,w} = context;
  assert.equal(d.querySelector('#about .abus-text-wr').dataset.jsonState,'error');
  assert.equal(d.querySelector('.gallery-grid').dataset.jsonState,'ready','independent section survives failure');
  assert(d.querySelector('#about h3'),'fallback is preserved');
  assert(d.querySelector('#about [role="status"]').textContent.includes('Не вдалося'));
  fail=false; d.querySelector('#about .json-notice button').click();
  await tick(); await tick();
  assert.equal(d.querySelector('#about .abus-text-wr').dataset.jsonState,'ready');
  assert.equal(d.querySelector('#about h3').textContent,'<img onerror="alert(1)">');
  assert.equal(d.querySelectorAll('#about .abus-text-wr img').length,0,'text is not HTML');
  dom.window.close();
  for (const failure of ['network','json','schema']) {
    const {dom,d} = await setup('https://example.test/kurs-federico/index.html', async()=>{
      if(failure==='network') throw Error('Network unavailable');
      return {ok:true,json:async()=>{if(failure==='json') throw SyntaxError('Broken JSON');return [{slot:'galone',file:'../../private.png'}];}};
    });
    assert.equal(d.querySelectorAll('[data-json-state="error"]').length,2);
    assert.equal(d.querySelectorAll('.gallery-grid > img').length,8,'invalid response does not clear fallback');
    assert.equal(d.querySelectorAll('.json-notice button:disabled').length,0);
    dom.window.close();
  }
  console.log('PASS: two JSON fetches, Pages subpath, DOM rendering, EN/UK, scroll effects, isolated errors, retry, safe text and preserved Supabase catalogue.');
})().catch(error=>{console.error(error);process.exitCode=1;});
