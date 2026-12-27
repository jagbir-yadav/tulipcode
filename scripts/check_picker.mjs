import assert from 'node:assert/strict'
import {pickerSession} from '../desktop/catalog.mjs'
const item={id:'test',name:'Test',summary:'Check a change',content:'Full test instructions',version:3,extra:'unlisted'}
const session=pickerSession()
const data=session.preview({items:[item],source:'Live',revision:1})
assert.equal(data.items[0].name,'Test')
assert(!('content' in data.items[0]))
assert(!('extra' in data.items[0]))
assert.throws(()=>session.select(item.id,2))
assert.throws(()=>pickerSession().select(item.id,3))
assert.equal(session.select(item.id,3),item.content)
assert.throws(()=>session.select(item.id,3))
console.log('PASS: picker metadata, version, isolation and single selection')
