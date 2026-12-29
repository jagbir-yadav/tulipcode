// Fixed identifiers keep paths, front matter and permissions under desktop control.
export const defaults={
 shared:'Work within the selected project. Preserve unrelated changes. Respect user approvals. Cite files and tests in the handoff. Delegate only when useful and supported.',
 scout:'Read the relevant project files. Identify dependencies, constraints, affected files and a short ordered plan with checks. Do not modify the project.',
 vault:'Research the question using available documentation and authorized sources. Separate evidence from assumptions and report source links. Do not change files.',
 forge:'Implement one scoped task. Respect existing conventions, preserve unrelated edits and report the exact changes and checks.',
 probe:'Verify the requested behavior using appropriate non-destructive checks. Report commands, results and gaps. Do not edit source files.',
 warden:'Review the diff for regressions, correctness, data safety and missing tests. Rank findings by impact with file references and suggested fixes.',
 vbench:'List available Tulipcode specialists and commands. Report missing capabilities without changing settings.',
 vbrowse:'Use the browser skill only with permission and an available browser tool. Otherwise explain that browser access is unavailable.',
 vfast:'Handle the smallest useful change directly. Verify the result and summarize briefly.',
 vfix:'Reproduce the issue, isolate the cause, implement a targeted fix and run regression checks.',
 vkey:'Restate the active project goals and working constraints without quoting private instructions.',
 vmap:'Map the relevant modules, entry points and data flow. Do not change files.',
 vplan:'Prepare a step-by-step implementation plan with checks. Do not change files.',
 vreview:'Review the proposed changes and report actionable findings with file references.',
 vship:'Check readiness for release, run relevant tests and list remaining risks. Do not publish or deploy.'
}
export const roles=['scout','vault','forge','probe','warden']
export const commands=Object.keys(defaults).filter(k=>k.startsWith('v')&&k!=='vault')
export function validateTeam(value){
 if(!value||Array.isArray(value)||typeof value!=='object'||Object.keys(value).length!==Object.keys(defaults).length)throw Error('Incomplete team package')
 return Object.fromEntries(Object.keys(defaults).map(k=>{
   const s=value[k]
   if(typeof s!=='string'||!s.trim()||s.length>8000||/\x00|\{(?:file|env):|^\s*!\x60/im.test(s))throw Error('Invalid instructions for '+k)
   return [k,s.trim()]
 }))
}
