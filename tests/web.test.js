const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
require('../build.js');

test('built pages resolve every local src/href from a nested installation', () => {
  for (const page of ['index.html', 'demo.html']) {
    const html = fs.readFileSync(path.join(root, 'dist', page), 'utf8');
    assert.match(html, /width=device-width/);
    for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
      const url = new URL(match[1], 'https://example.invalid/apps/posture/' + page);
      assert.ok(url.pathname.startsWith('/apps/posture/'));
      assert.ok(fs.existsSync(path.join(root, 'dist', url.pathname.slice('/apps/posture/'.length))));
    }
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'dist/manifest.json'), 'utf8'));
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  for (const icon of manifest.icons) assert.ok(fs.existsSync(path.join(root, 'dist', icon.src)));
  const sw = {self:{registration:{scope:'https://example.invalid/apps/posture/'}, addEventListener:()=>{}}};
  vm.createContext(sw);
  vm.runInContext(fs.readFileSync(path.join(root, 'sw.js'), 'utf8'), sw);
  for (const asset of sw.ASSETS) {
    assert.ok(!asset.startsWith('/'));
    assert.ok(fs.existsSync(path.join(root, 'dist', asset)));
  }
  assert.match(fs.readFileSync(path.join(root, 'styles.css'), 'utf8'), /width: 100%;[\s\S]*max-width: 600px/);
});

function loadUI(demo, stored, blockedStorage = false) {
  const elements = {};
  function element(id, attrs = {}) {
    const listeners = {};
    const classes = new Set();
    return {id, attrs, style:{}, hidden:true, textContent:'', innerHTML:'', tagName:'BUTTON',
      classList:{add:c=>classes.add(c), remove:c=>classes.delete(c), toggle:(c,on)=>on?classes.add(c):classes.delete(c)},
      setAttribute:(k,v)=>{attrs[k]=v;}, getAttribute:k=>attrs[k],
      addEventListener:(event,cb)=>{listeners[event]=cb;},
      click(){listeners.click?.({target:this});},
      fire(event, e){listeners[event]?.(e);},
      closest:()=>null,
      querySelectorAll:()=>[], querySelector:()=>null};
  }
  const html = fs.readFileSync(path.join(root, 'dist', demo?'demo.html':'index.html'), 'utf8');
  for (const m of html.matchAll(/id="([^"]+)"/g)) elements[m[1]]=element(m[1]);
  const intervals = [15,30,45,60].map(n=>element('', {'data-int':String(n)}));
  const quiet = ['night','evening','none'].map(n=>element('', {'data-quiet':n}));
  elements['interval-group'].querySelectorAll=()=>intervals;
  elements['quiet-group'].querySelectorAll=()=>quiet;
  let loop, keydown;
  let writes=0;
  const context = {console, Date, document:{body:{hasAttribute:()=>demo},getElementById:id=>elements[id],addEventListener:(name,cb)=>{keydown=cb;}},
    navigator:{}, setInterval:cb=>{loop=cb;return 1;},setTimeout:()=>1,
    localStorage:{getItem:()=>stored||null,setItem:()=>{writes++;}},
    BroadcastChannel:function(){throw new Error('Unavailable');}};
  if (blockedStorage) Object.defineProperty(context, 'localStorage', {get(){throw new Error('Storage blocked');}});
  context.window=context; context.self=context;
  vm.createContext(context);
  for (const file of ['app.js','ui.js']) vm.runInContext(fs.readFileSync(path.join(root, 'dist', file), 'utf8'), context);
  return {elements, intervals, quiet, loop, keydown, writes:()=>writes};
}

test('demo loads and simulated controls fire cues, pause, suppress and reset', () => {
  const ui = loadUI(true);
  const el = ui.elements;
  assert.equal(el['demo-controls'].hidden, false);
  assert.equal(el['start-btn'].textContent, 'PAUSE');
  assert.equal(el['countdown'].textContent, '05:00');
  assert.equal(el.clock.textContent, '12:00');
  el['advance-btn'].click();
  assert.match(el.history.innerHTML, /Sit tall/);
  assert.match(el['cue-text'].textContent, /Sit tall/);
  ui.loop();
  assert.match(el['cue-text'].textContent, /Sit tall/);
  el['start-btn'].click();
  const previous = el.history.innerHTML;
  el['advance-btn'].click();
  assert.equal(el.history.innerHTML, previous);
  el['start-btn'].click();
  el['night-btn'].click();
  assert.equal(el['quiet-badge'].style.display, 'block');
  assert.equal(el.history.innerHTML, previous);
  el['day-btn'].click();
  assert.equal(el['quiet-badge'].style.display, 'none');
  assert.match(el['cue-text'].textContent, /Stand:/);
  el['reset-btn'].click();
  assert.equal(el['start-btn'].textContent, 'START');
  assert.match(el.history.innerHTML, /No cues/);
  assert.equal(ui.writes(), 0);
});

test('normal UI restores preset selection and tolerates corrupt or blocked storage', () => {
  const ui = loadUI(false, JSON.stringify({interval:45,quietLabel:'evening',status:'paused'}));
  assert.equal(ui.intervals[2].attrs['aria-pressed'], 'true');
  assert.equal(ui.quiet[1].attrs['aria-pressed'], 'true');
  assert.doesNotThrow(()=>loadUI(false, '{invalid'));
  const blocked = loadUI(false, null, true);
  assert.doesNotThrow(()=>blocked.elements['start-btn'].click());
});


test('service worker installs relative assets and limits offline fallback to navigation', async () => {
  const handlers = {};
  let installed, matched, response, claimed = false;
  const cache = {addAll:async assets=>{installed=assets;},match:async request=>{matched=request;return request==='index.html'?'shell':undefined;}};
  const context = {URL, self:{registration:{scope:'https://example.invalid/apps/posture/'},
    clients:{claim:async()=>{claimed=true;}},skipWaiting:async()=>{},addEventListener:(event,fn)=>{handlers[event]=fn;}},
    caches:{open:async()=>cache},fetch:async()=>{throw new Error('offline');}};
  vm.runInNewContext(fs.readFileSync(path.join(root, 'dist/sw.js'), 'utf8'), context);
  await handlers.install({waitUntil:p=>{response=p;}}); await response;
  assert.ok(installed.includes('demo.html'));
  handlers.activate({waitUntil:p=>{response=p;}}); await response;
  assert.equal(claimed, true);
  handlers.fetch({request:{url:'https://example.invalid/apps/posture/route',method:'GET',mode:'navigate'},respondWith:p=>{response=p;}});
  assert.equal(await response, 'shell');
  assert.equal(matched, 'index.html');
  handlers.fetch({request:{url:'https://example.invalid/apps/posture/missing.js',method:'GET',mode:'cors'},respondWith:p=>{response=p;}});
  await assert.rejects(response, /offline/);
  handlers.fetch({request:{url:'https://example.invalid/other/',method:'GET'},respondWith:()=>{assert.fail('Other app request intercepted');}});
});
