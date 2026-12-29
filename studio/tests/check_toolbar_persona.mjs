import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8')
const toolbar=read('studio/reset-toolbar.js')
function mount(electron) {
  const elements = new Map()
  const node = () => ({
    dataset:{}, style:{}, classList:{add(){},remove(){}},
    addEventListener(name, fn){ this[name] = fn },
    setAttribute(key,value){ this[key] = value },
    appendChild(el){ elements.set(el.id, el) },
    set innerHTML(html){ for(const [,id] of html.matchAll(/id="([^"]+)"/g)) elements.set(id,node()) }
  })
  const document = {head:node(), body:node(), createElement:node, getElementById:id=>elements.get(id)}
  const window = {electron,addEventListener(){}}
  const storage = new Map([['user.limit.notes','preserve']])
  const localStorage = {
    getItem:key=>storage.get(key) ?? null, setItem:(key,val)=>storage.set(key,val),
    get length(){return storage.size}, key:i=>[...storage.keys()][i], removeItem:key=>storage.delete(key)
  }
  const ctx = {document, window, localStorage, setTimeout:()=>1, clearTimeout(){},
    MutationObserver:class{observe(){}}, console:{log(){},warn(){}}}
  runInNewContext(toolbar,ctx)
  const bar = elements.get('ui-bar')
  runInNewContext(toolbar,ctx)
  assert.equal(elements.get('ui-bar'),bar)
  assert.ok(bar)
  return {elements,storage}
}
const offline = mount(undefined)
assert.equal(offline.elements.get('ui-btn-reset').disabled,true)
assert.equal(offline.elements.get('ui-chk-auto').disabled,true)
await offline.elements.get('ui-btn-reset').click()
assert.equal(offline.storage.get('user.limit.notes'),'preserve')
assert.equal(offline.elements.get('ui-toast').textContent,undefined)
// Real preload shape: window.electron.arcode.* (not a flat window.electron.*).
const ui=mount({arcode:{rotateWarp:()=>new Promise(()=>{}),setAuto:async()=>{}}})
const get=id=>ui.elements.get(id)
for(const state of ['Off','On']){
  get('ui-chk-auto').click()
  assert.equal(get('tc-auto-state').textContent,state)
  assert.equal(get('ui-toast').textContent,undefined)
}
get('ui-btn-reset').click()
assert.equal(get('ui-btn-reset')['aria-busy'],'true')
assert.doesNotMatch(toolbar,/oc-autojb|tc-reactor/)
const nodes=[]
function createElement(tag){
  const n={tag,children:[],setAttribute(k,v){this[k]=v},append(...items){this.children.push(...items)},
    showModal(){this.open=true;if(this.className==='tc-editor tc-approve'){approvals.push(true);this.close('enable')}},close(value){this.returnValue=value;this.open=false;this.onclose()},remove(){},focus(){}}
  nodes.push(n)
  return n
}
const document={createElement,body:createElement('body'),querySelector:()=>null}
const item={id:'a',version:1,name:'Demo',content:'test',summary:'example'}
const data={defaultId:'a',revision:1,items:[item]}
let requests=0
const window={tulipCloud:{catalog:async()=>({...data,source:++requests===1?'Offline copy':'Live'})}}
runInNewContext(read('desktop/personas.js'),{window,document,localStorage:{getItem:()=>null},MutationObserver:class{observe(){}}})
await window.tulipPersonas({})
const find=cls=>nodes.find(n=>n.className===cls)
assert.equal(find('tc-save').disabled,true)
assert.match(find('tc-source').textContent,/Cached/)
await find('tc-retry').onclick()
assert.equal(find('tc-source').textContent,'Online')
assert.equal(find('tc-save').disabled,false)
assert.match(nodes.find(n=>n.tag==='p').textContent,/publisher\u2019s/)
assert.equal(find('tc-dismiss').textContent,undefined)
find('tc-dismiss').onclick()
assert.equal(find('tc-editor').open,false)
const {connect}=await import('../../desktop/catalog.mjs')
let count=0
const catalog=connect({folder:'./README.md',origin:'https://test.invalid',seeds:[],request:async()=>{
 if(!count++)throw new TypeError('connection failed')
 return data
}})
assert.equal((await catalog.catalog()).source,'Live')
assert.equal(count,2)
console.log('PASS: toolbar states, independent reset, offline recovery, editor punctuation, close and transient request retry')
const values=new Map()
const approvals=[]
let activated=0
const state={...data,items:[{...item,hasTeam:true}],source:'Offline copy'}
const desktop={tulipCloud:{catalog:async()=>state,info:async()=>({configured:true})}}
runInNewContext(read('desktop/personas.js'),{
 window:desktop,document,localStorage:{getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)},
 confirm:m=>{approvals.push(m);return true},MutationObserver:class{observe(){}},setTimeout:()=>1,clearTimeout(){}
})
const choose=()=>desktop.tulipPersonas({quick:true,apply:async(_,p)=>{assert.equal(p.id,item.id);activated++}})
await choose()
assert.equal(activated,0)
state.source='Live'
await choose()
state.source='Offline copy'
await choose()
assert.equal(activated,2)
assert.equal(approvals.length,1)
state.items[0].version++
await choose()
assert.equal(activated,2)
console.log('PASS: first-use team approval and exact offline version match')
