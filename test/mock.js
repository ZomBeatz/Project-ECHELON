// Small fake of the SharePoint REST API. Used by the tests (Playwright route interception)
// and by the home demo server. Item IDs are per list, like SharePoint.
module.exports = function makeMock(){
  const lists = {};
  const user = {Id:7,Title:'SSgt Alex Morgan',Email:'alex.morgan@us.af.mil',UserPrincipalName:'alex.morgan@us.af.mil',LoginName:'i:0#.f|membership|alex.morgan@us.af.mil'};
  const calls = [], recycled = [];
  // Site permissions: site owners (admins), SharePoint groups, role assignments.
  const admins = new Set(['alex.morgan@us.af.mil']);
  const groups = { 'Demo Site Members': { Id: 5, users: ['calloway@us.af.mil'] } };
  const roles = [];
  // Fake GAL. Display names follow the DoD style: LAST, FIRST MI Rank Service Command Unit/Office.
  const gal = [
    ['MORGAN, ALEX J SSgt USAF ACC 99 XS/SCOO','alex.morgan@us.af.mil','99 XS/SCOO'],
    ['CALLOWAY, RHEA M TSgt USAF ACC 99 XS/SCOO','calloway@us.af.mil','99 XS/SCOO'],
    ['ASHBY, HAL A A1C USAF ACC 99 XS/SCOO','ashby@us.af.mil','99 XS/SCOO'],
    ['BRANDT, BRENT R SrA USAF ACC 99 XS/SCOO','brandt@us.af.mil','99 XS/SCOO'],
    ['FAIRBANKS, NOELLE L SSgt USAF ACC 99 XS/SCOI','fairbanks@us.af.mil','99 XS/SCOI'],
    ['EBERLY, CALLUM Amn USAF ACC 99 XS/SCOI','eberly@us.af.mil','99 XS/SCOI'],
    ['LINDQVIST, TESSA T TSgt USAF ACC 99 XS/SCOI','tessa.lindqvist@us.af.mil','99 XS/SCOI'],
    ['OKAFOR, MATEO A A1C USAF ACC 99 XS/SCOO','mateo.okafor.12@us.af.mil','99 XS/SCOO'],
    ["O'ROURKE, DECLAN P SrA USAF ACC 99 XS/SCOO",'declan.orourke@us.af.mil','99 XS/SCOO'],
    ['MCALLISTER, PAIGE K 2d Lt USAF ACC 99 XS/SCO','paige.mcallister@us.af.mil','99 XS/SCO'],
    ['PEMBERTON, COLETTE M CIV DAF ACC 99 XS/SCX','colette.pemberton@us.af.mil','99 XS/SCX'],
    ['QUARLES, DEV CTR USAF ACC 99 XS/SCOO','dev.quarles.ctr@us.af.mil','99 XS/SCOO'],
    ['TEN EYCK-BARLOW, LORNA JEAN MSgt USAF ACC 99 XS/SCO','lorna.teneyckbarlow@us.af.mil','99 XS/SCO'],
    ['LINDQVIST, TESSA L SSgt USAF ACC 1 CS/SCOO','tessa.lindqvist.3@us.af.mil','1 CS/SCOO']
  ].map(([display,email,dept])=>({display,email,dept}));
  function J(status,obj){return {status,contentType:'application/json',body:obj==null?'':JSON.stringify(obj)};}
  function parseFilter(f){
    const m = f && f.match(/^(\w+) eq (?:(\d+)|'((?:[^']|'')*)')$/);
    if(!m) return null;
    return {col:m[1], val: m[2]!==undefined ? Number(m[2]) : m[3].replace(/''/g,"'")};
  }
  return { lists, user, calls, gal, recycled, admins, groups, roles, handle(method,url,body,headers){
    const u = new URL(url); const p = decodeURIComponent(u.pathname.replace(/^.*\/_api\//,''));
    calls.push(method+' '+p+u.search);
    if(p==='contextinfo') return J(200,{FormDigestValue:'dig'});
    if(p.startsWith('web/currentuser')) return J(200,user);
    if(method==='POST' && headers['x-requestdigest']!=='dig') return J(403,{error:{message:{value:'The security validation for this page is invalid.'}}});
    if(p==='web/lists' && method==='POST'){ const b=JSON.parse(body); if(lists[b.Title]) return J(409,{error:{message:{value:'A list with that title already exists.'}}}); lists[b.Title]={fields:['Title','Id'],items:[]}; return J(201,{Id:'x'}); }
    // People picker (GAL search), like SharePoint's clientPeoplePickerSearchUser.
    if(/clientPeoplePickerSearchUser$/i.test(p) && method==='POST'){
      const q=String(JSON.parse(body).queryParams.QueryString||'').toLowerCase().trim();
      const hits=q.length<2?[]:gal.filter(g=>(g.display+' '+g.email).toLowerCase().includes(q)).slice(0,20).map(g=>({Key:'i:0#.f|membership|'+g.email,DisplayText:g.display,Description:g.email,EntityType:'User',IsResolved:true,EntityData:{Email:g.email,Title:g.title||'',Department:g.dept||''}}));
      const str=JSON.stringify(hits);
      return /verbose/.test(headers.accept||'')?J(200,{d:{ClientPeoplePickerSearchUser:str}}):J(200,{value:str});
    }
    if(/^web\/effectivebasepermissions$/i.test(p)) return J(200, admins.has(String(user.Email).toLowerCase()) ? {High:2147483647,Low:4294967295} : {High:432,Low:1011030767 & ~0x20000000});
    if(/^web\/associatedmembergroup\/users$/i.test(p)) return J(200,{value:(groups['Demo Site Members'].users).map(e=>({Email:e,Title:e,LoginName:'i:0#.f|membership|'+e}))});
    if(/^web\/sitegroups$/i.test(p) && method==='POST'){ if(!admins.has(String(user.Email).toLowerCase())) return J(403,{}); const b=JSON.parse(body); if(groups[b.Title]) return J(409,{}); groups[b.Title]={Id:100+Object.keys(groups).length,users:[]}; return J(201,{Id:groups[b.Title].Id,Title:b.Title}); }
    const gm = p.match(/^web\/sitegroups\/getbyname\('([^']+)'\)(.*)$/i);
    if(gm){ const g=groups[gm[1]]; if(!g) return J(404,{error:{message:{value:'Group cannot be found.'}}}); const r2=gm[2];
      if(r2==='') return J(200,{Id:g.Id,Title:gm[1]});
      if(/^\/users$/i.test(r2) && method==='POST'){ if(!admins.has(String(user.Email).toLowerCase())) return J(403,{}); const e=String(JSON.parse(body).LoginName).split('|').pop().toLowerCase(); if(!g.users.includes(e)) g.users.push(e); return J(201,{Email:e}); }
      if(/^\/users\/removebyloginname/i.test(r2) && method==='POST'){ const e=decodeURIComponent(u.searchParams.get('@v')||'').replace(/'/g,'').split('|').pop().toLowerCase(); g.users=g.users.filter(x=>x!==e); return {status:200,contentType:'application/json',body:'{}'}; }
      if(/^\/users$/i.test(r2)) return J(200,{value:g.users.map(e=>({Email:e}))});
    }
    const rd = p.match(/^web\/roledefinitions\/getbytype\((\d+)\)$/i); if(rd) return J(200,{Id:1073741820+Number(rd[1]),Name:{2:'Read',3:'Contribute'}[rd[1]]||'Role'});
    const ra = p.match(/^web\/roleassignments\/addroleassignment\(principalid=(\d+),\s*roledefid=(\d+)\)$/i);
    if(ra && method==='POST'){ roles.push({scope:'web',principal:Number(ra[1]),role:Number(ra[2])}); return {status:200,contentType:'application/json',body:'{}'}; }
    const m = p.match(/^web\/lists\/getbytitle\('([^']+)'\)(.*)$/i); if(!m) return J(400,{e:p});
    const name = Object.keys(lists).find(k=>k.toLowerCase()===m[1].toLowerCase());
    const L = lists[name], rest=m[2];
    if(!L) return J(404,{error:{message:{value:`List '${m[1]}' does not exist at site.`}}});
    if(rest==='' && method==='POST'){ const b=JSON.parse(body||'{}'); if(b.ReadSecurity) L.readSecurity=b.ReadSecurity; if(b.WriteSecurity) L.writeSecurity=b.WriteSecurity; return {status:204,body:''}; }
    if(rest==='') return J(200,{Id:'x',Title:name,HasUniqueRoleAssignments:!!L.unique,ListItemEntityTypeFullName:'SP.Data.'+name+'ListItem'});
    if(/^\/breakroleinheritance/i.test(rest) && method==='POST'){ L.unique=true; return {status:200,contentType:'application/json',body:'{}'}; }
    const lra = rest.match(/^\/roleassignments\/addroleassignment\(principalid=(\d+),\s*roledefid=(\d+)\)$/i);
    if(lra && method==='POST'){ roles.push({scope:name,principal:Number(lra[1]),role:Number(lra[2])}); return {status:200,contentType:'application/json',body:'{}'}; }
    if(rest.startsWith('/fields/createfieldasxml')){ const x=JSON.parse(body).parameters.SchemaXml; const n=x.match(/ Name="([^"]+)"/)[1]; if(!L.fields.includes(n)) L.fields.push(n); return J(201,{}); }
    if(rest.startsWith('/fields')) return J(200,{value:L.fields.map(f=>({InternalName:f}))});
    const check = (b)=>{ for(const k in b){ if(k!=='__metadata' && !L.fields.includes(k)) return J(400,{error:{message:{value:`Column '${k}' does not exist. It may have been deleted by another user.`}}}); } return null; };
    // Like SharePoint: every column comes back, empty ones as null.
    const full = (it)=>{ const o={}; L.fields.forEach(f=>{ o[f]=null; }); return Object.assign(o,it); };
    const rc = rest.match(/^\/items\((\d+)\)\/recycle\(\)$/);
    if(rc && method==='POST'){ const i=L.items.findIndex(x=>x.Id==rc[1]); if(i<0) return J(404,{}); recycled.push(Object.assign({list:name},L.items[i])); L.items.splice(i,1); return J(200,{value:'guid'}); }
    const im = rest.match(/^\/items\((\d+)\)$/);
    if(im){ const it=L.items.find(i=>i.Id==im[1]); if(!it) return J(404,{}); if(method!=='POST') return J(200,full(it)); const b=JSON.parse(body); const bad=check(b); if(bad) return bad; delete b.__metadata; Object.assign(it,b,{Modified:new Date().toISOString()}); return {status:204,body:''}; }
    if(rest.startsWith('/items') && method==='POST'){ const b=JSON.parse(body); const bad=check(b); if(bad) return bad; delete b.__metadata; const id=L.items.reduce((a,i)=>Math.max(a,i.Id),0)+1; const it=Object.assign({},b,{Id:id,Created:new Date().toISOString(),Modified:new Date().toISOString()}); L.items.push(it); return J(201,it); }
    if(rest.startsWith('/items')){
      let v=L.items.slice();
      const f=parseFilter(u.searchParams.get('$filter'));
      if(f) v=v.filter(i=>i[f.col]==f.val);
      const top=Number(u.searchParams.get('$top'))||100;
      return J(200,{value:v.slice(0,top).map(full)});
    }
    return J(400,{e:rest});
  }};
};
