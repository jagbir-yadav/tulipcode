import { verify, createPublicKey } from 'node:crypto'
export const channels=['stable','beta']
export function newer(a,b) {
  const nums=v=>v.split('.').map(Number)
  for(let i=0;i<3;i++) {
    const delta=nums(a)[i]-nums(b)[i]
    if(delta) return delta>0
  }
  return false
}
export function validateRelease(envelope,key,channel) {
  const {payload,signature}=envelope||{}
  if(!key||typeof payload!=='string'||payload.length>8192||typeof signature!=='string')throw Error('Invalid release envelope')
  const pub=createPublicKey(key)
  if(pub.asymmetricKeyType!=='ed25519'||!verify(null,Buffer.from(payload),pub,Buffer.from(signature,'base64')))throw Error('Invalid release signature')
  const r=JSON.parse(payload)
  const u=new URL(r.url)
  if(r.product!=='tulipcode'||r.target!=='win-x64'||!channels.includes(channel)||r.channel!==channel||
    !/^(0|[1-9]\d{0,5})(\.(0|[1-9]\d{0,5})){2}$/.test(r.version)||typeof r.version!=='string'||
    !/^[a-f0-9]{64}$/.test(r.sha256)||!Number.isSafeInteger(r.size)||r.size<1||r.size>1800000000||
    u.protocol!=='https:'||u.username||u.password||!u.pathname.endsWith('.exe')||
    typeof r.notes!=='string'||r.notes.length>2000) throw Error('Invalid release metadata')
  return r
}
