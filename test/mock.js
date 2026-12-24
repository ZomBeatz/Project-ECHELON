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
  // Role assignments as SharePoint returns them with $expand=Member,RoleDefinitionBindings. Lists copy these when inheritance is broken.
  const RD = { 1: { Id: 1073741821, Name: 'Limited Access', RoleTypeKind: 1, Hidden: true }, 2: { Id: 1073741822, Name: 'Read', RoleTypeKind: 2 }, 3: { Id: 1073741823, Name: 'Contribute', RoleTypeKind: 3 }, 5: { Id: 1073741825, Name: 'Full Control', RoleTypeKind: 5 }, 6: { Id: 1073741826, Name: 'Edit', RoleTypeKind: 6 } };
  const webRA = [{ PrincipalId: 3, Member: { Id: 3, Title: 'Demo Site Owners', PrincipalType: 8 }, RoleDefinitionBindings: [RD[5]] }, { PrincipalId: 5, Member: { Id: 5, Title: 'Demo Site Members', PrincipalType: 8 }, RoleDefinitionBindings: [RD[6]] }, { PrincipalId: 4, Member: { Id: 4, Title: 'Demo Site Visitors', PrincipalType: 8 }, RoleDefinitionBindings: [RD[2]] }];
  const rdById = (id) => Object.values(RD).find(r => r.Id === Number(id)) || { Id: Number(id), Name: 'Role', RoleTypeKind: 0 };
  const gName = (id) => (Object.entries(groups).find(([k, g]) => g.Id === Number(id)) || ['Group ' + id])[0];
  // Adds a role for a principal to a list of role assignments (like addroleassignment).
  const addRA = (arr, pid, rid) => { let a = arr.find(x => x.PrincipalId === Number(pid)); if (!a) { a = { PrincipalId: Number(pid), Member: { Id: Number(pid), Title: gName(pid), PrincipalType: 8 }, RoleDefinitionBindings: [] }; arr.push(a); } if (!a.RoleDefinitionBindings.some(r => r.Id === Number(rid))) a.RoleDefinitionBindings.push(rdById(rid)); };
  // The site's role assignments: the fixed ones plus what was added at site level.
  const webRoles = () => { const out = JSON.parse(JSON.stringify(webRA)); roles.filter(r => r.scope === 'web').forEach(r => addRA(out, r.principal, r.role)); return out; };
  // Like SharePoint: giving someone a page or list adds a hidden Limited Access role on the site, if they have nothing there.
  const ensureLA = (pid) => { if (!webRoles().some(a => a.PrincipalId === Number(pid))) roles.push({ scope: 'web', principal: Number(pid), role: RD[1].Id }); };
  const dropWeb = (pid) => { for (let i = roles.length - 1; i >= 0; i--) if (roles[i].scope === 'web' && roles[i].principal === Number(pid)) roles.splice(i, 1); };
  // The page Echelon is on (a Site Pages item). unique: it has its own permissions.
  const page = { unique: false, ra: [], libUnique: false, libRa: [] };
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
  const mock_ = { lists, user, calls, gal, recycled, admins, groups, roles, page, enforce: false, itemMax: 1048576, handle(method,url,body,headers){
    const u = new URL(url); const p = decodeURIComponent(u.pathname.replace(/^.*\/_api\//,''));
    calls.push(method+' '+p+u.search);
    if(p==='contextinfo') return J(200,{FormDigestValue:'dig'});
    if(/^web\/currentuser\/groups$/i.test(p)) return J(200,{value:Object.entries(groups).filter(([k,g])=>g.users.includes(String(user.Email).toLowerCase())).map(([k,g])=>({Id:g.Id,Title:k}))});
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
    if(/^web\/associatedownergroup$/i.test(p)) return J(200,{Id:3,Title:'Demo Site Owners'});
    if(/^web\/associatedownergroup\/users$/i.test(p)) return J(200,{value:[...admins].map(e=>({Email:e,Title:e}))});
    if(/^web\/ensureuser$/i.test(p) && method==='POST'){ const e=String(JSON.parse(body).logonName||'').split('|').pop().toLowerCase().trim(); if(!/@/.test(e)) return J(404,{error:{message:{value:'The user does not exist or is not unique.'}}}); return J(200,{Id:500+e.length,Email:e,LoginName:'i:0#.f|membership|'+e,Title:e}); }
    if(/^web\/roleassignments$/i.test(p)) return J(200,{value:webRoles()});
    // Recycle bin: recycle() returns the item's recycle bin id; restore() puts it back with the same Id, like SharePoint.
    const rbr = p.match(/^web\/RecycleBin\('([^']+)'\)\/restore\(\)$/i);
    if(rbr && method==='POST'){ const i=recycled.findIndex(x=>x.rbId===rbr[1]); if(i<0) return J(404,{error:{message:{value:'Item does not exist.'}}}); const it=recycled.splice(i,1)[0], tl=lists[it.list]; const o=Object.assign({},it); delete o.list; delete o.rbId; tl.items.push(o); tl.items.sort((a,b)=>a.Id-b.Id); return {status:200,contentType:'application/json',body:'{}'}; }
    const wd = p.match(/^web\/roleassignments\/getbyprincipalid\((\d+)\)\/deleteobject\(\)$/i);
    if(wd && method==='POST'){ if(!admins.has(String(user.Email).toLowerCase())) return J(403,{}); dropWeb(wd[1]); return {status:200,contentType:'application/json',body:'{}'}; }
    const sg = p.match(/^web\/sitegroups\((\d+)\)$/i);
    if(sg && method==='POST'){ if(!admins.has(String(user.Email).toLowerCase())) return J(403,{}); const g=Object.values(groups).find(x=>x.Id===Number(sg[1])); if(!g) return J(404,{}); const b=JSON.parse(body||'{}'); if(b.AllowMembersEditMembership!=null) g.allowEdit=!!b.AllowMembersEditMembership; if(b.OnlyAllowMembersViewMembership!=null) g.hidden=!!b.OnlyAllowMembersViewMembership; return {status:204,body:''}; }
    const pf = p.match(/^web\/getfilebyserverrelativeurl\('[^']*'\)\/listitemallfields(.*)$/i);
    if(pf){ const r3=pf[1], admin=admins.has(String(user.Email).toLowerCase());
      if(r3==='') return J(200,{Id:1,HasUniqueRoleAssignments:page.unique});
      if(/^\/roleassignments$/i.test(r3)) return J(200,{value:page.unique?page.ra:page.libUnique?page.libRa:webRoles()});
      if(/^\/parentlist$/i.test(r3)) return J(200,{Title:'Site Pages',HasUniqueRoleAssignments:page.libUnique});
      const pa = r3.match(/^(\/parentlist)?\/roleassignments\/addroleassignment\(principalid=(\d+),\s*roledefid=(\d+)\)$/i);
      if(/^\/breakroleinheritance/i.test(r3) && method==='POST'){ if(!admin) return J(403,{}); if(!page.unique) page.ra=JSON.parse(JSON.stringify(page.libUnique?page.libRa:webRoles())); page.unique=true; return {status:200,contentType:'application/json',body:'{}'}; }
      const pr = r3.match(/^\/roleassignments\/removeroleassignment\(principalid=(\d+),\s*roledefid=(\d+)\)$/i);
      if(pr && method==='POST'){ if(!admin) return J(403,{}); if(!page.unique) return J(400,{}); const a=page.ra.find(x=>x.PrincipalId===Number(pr[1])); if(a) a.RoleDefinitionBindings=a.RoleDefinitionBindings.filter(r=>r.Id!==Number(pr[2])); page.ra=page.ra.filter(x=>x.RoleDefinitionBindings.length); return {status:200,contentType:'application/json',body:'{}'}; }
      const pd = r3.match(/^\/roleassignments\/getbyprincipalid\((\d+)\)\/deleteobject\(\)$/i);
      if(pd && method==='POST'){ if(!admin) return J(403,{}); if(!page.unique) return J(400,{}); const n=page.ra.length; page.ra=page.ra.filter(x=>x.PrincipalId!==Number(pd[1])); return n===page.ra.length?J(404,{}):{status:200,contentType:'application/json',body:'{}'}; }
      if(pa && method==='POST'){ if(!admin) return J(403,{}); ensureLA(pa[2]); addRA(pa[1]?page.libRa:page.ra, pa[2], pa[3]); roles.push({scope:pa[1]?'pagelib':'page',principal:Number(pa[2]),role:Number(pa[3])}); return {status:200,contentType:'application/json',body:'{}'}; }
      return J(400,{e:p});
    }
    if(/^web\/associatedmembergroup\/users$/i.test(p)) return J(200,{value:(groups['Demo Site Members'].users).map(e=>({Email:e,Title:e,LoginName:'i:0#.f|membership|'+e}))});
    if(/^web\/sitegroups$/i.test(p) && method==='POST'){ if(!admins.has(String(user.Email).toLowerCase())) return J(403,{}); const b=JSON.parse(body); if(groups[b.Title]) return J(409,{}); groups[b.Title]={Id:100+Object.keys(groups).length,users:[],allowEdit:!!b.AllowMembersEditMembership,hidden:b.OnlyAllowMembersViewMembership!==false&&b.OnlyAllowMembersViewMembership!==undefined}; return J(201,{Id:groups[b.Title].Id,Title:b.Title}); }
    const sgr = p.match(/^web\/sitegroups\/removebyid\((\d+)\)$/i);
    if(sgr && method==='POST'){ if(!admins.has(String(user.Email).toLowerCase())) return J(403,{}); const k=Object.keys(groups).find(t=>groups[t].Id===Number(sgr[1])); if(!k) return J(404,{}); delete groups[k]; return {status:200,contentType:'application/json',body:'{}'}; }
    const gm = p.match(/^web\/sitegroups\/getbyname\('([^']+)'\)(.*)$/i);
    if(gm){ const g=groups[gm[1]]; if(!g) return J(404,{error:{message:{value:'Group cannot be found.'}}}); const r2=gm[2];
      if(r2==='') return J(200,{Id:g.Id,Title:gm[1],AllowMembersEditMembership:!!g.allowEdit,OnlyAllowMembersViewMembership:!!g.hidden});
      if(/^\/users$/i.test(r2) && method==='POST'){ const me=String(user.Email).toLowerCase(); if(!admins.has(me) && !(g.allowEdit && g.users.includes(me))) return J(403,{}); const e=String(JSON.parse(body).LoginName).split('|').pop().toLowerCase(); if(!g.users.includes(e)) g.users.push(e); return J(201,{Email:e}); }
      if(/^\/users\/removebyloginname/i.test(r2) && method==='POST'){ const me2=String(user.Email).toLowerCase(); if(!admins.has(me2) && !(g.allowEdit && g.users.includes(me2))) return J(403,{}); const e=decodeURIComponent(u.searchParams.get('@v')||'').replace(/'/g,'').split('|').pop().toLowerCase(); g.users=g.users.filter(x=>x!==e); return {status:200,contentType:'application/json',body:'{}'}; }
      if(/^\/users$/i.test(r2) && g.hidden && !g.users.includes(String(user.Email).toLowerCase())) return J(403,{error:{message:{value:'Access denied.'}}});
      if(/^\/users$/i.test(r2)) return J(200,{value:g.users.map((e,i)=>({Id:200+i,Email:e,Title:e,LoginName:'i:0#.f|membership|'+e}))});
    }
    const rd = p.match(/^web\/roledefinitions\/getbytype\((\d+)\)$/i); if(rd) return J(200,{Id:1073741820+Number(rd[1]),Name:{2:'Read',3:'Contribute'}[rd[1]]||'Role'});
    const ra = p.match(/^web\/roleassignments\/addroleassignment\(principalid=(\d+),\s*roledefid=(\d+)\)$/i);
    if(ra && method==='POST'){ roles.push({scope:'web',principal:Number(ra[1]),role:Number(ra[2])}); return {status:200,contentType:'application/json',body:'{}'}; }
    const m = p.match(/^web\/lists\/getbytitle\('([^']+)'\)(.*)$/i); if(!m) return J(400,{e:p});
    const name = Object.keys(lists).find(k=>k.toLowerCase()===m[1].toLowerCase());
    const L = lists[name], rest=m[2];
    if(!L) return J(404,{error:{message:{value:`List '${m[1]}' does not exist at site.`}}});
    if(rest==='' && method==='POST'){ const b=JSON.parse(body||'{}'); if(b.ReadSecurity) L.readSecurity=b.ReadSecurity; if(b.WriteSecurity) L.writeSecurity=b.WriteSecurity; if(b.EnableVersioning!=null) L.versioning=!!b.EnableVersioning; return {status:204,body:''}; }
    // A whole list to the recycle bin (Remove Echelon).
    if(rest==='/recycle()' && method==='POST'){ if(!admins.has(String(user.Email).toLowerCase())) return J(403,{}); mock_.recycledLists=(mock_.recycledLists||[]).concat([name]); delete lists[name]; return J(200,{value:'rb-list-'+name}); }
    if(rest==='') return J(200,{Id:'x',Title:name,HasUniqueRoleAssignments:!!L.unique,EnableVersioning:!!L.versioning,ReadSecurity:L.readSecurity||1,ListItemEntityTypeFullName:'SP.Data.'+name+'ListItem'});
    if(/^\/breakroleinheritance/i.test(rest) && method==='POST'){ if(!L.unique) L.ra=webRoles(); L.unique=true; return {status:200,contentType:'application/json',body:'{}'}; }
    const lra = rest.match(/^\/roleassignments\/addroleassignment\(principalid=(\d+),\s*roledefid=(\d+)\)$/i);
    const ld = rest.match(/^\/roleassignments\/getbyprincipalid\((\d+)\)\/deleteobject\(\)$/i);
    if(ld && method==='POST'){ if(!L.unique) return J(400,{error:{message:{value:'This list inherits permissions.'}}}); const n=L.ra.length; L.ra=L.ra.filter(x=>x.PrincipalId!==Number(ld[1])); return n===L.ra.length?J(404,{}):{status:200,contentType:'application/json',body:'{}'}; }
    if(lra && method==='POST'){ if(L.unique) ensureLA(lra[1]); roles.push({scope:name,principal:Number(lra[1]),role:Number(lra[2])}); if(L.ra){ let a=L.ra.find(x=>x.PrincipalId===Number(lra[1])); if(!a){ a={PrincipalId:Number(lra[1]),Member:{Id:Number(lra[1]),Title:(Object.entries(groups).find(([k,g])=>g.Id===Number(lra[1]))||['Group '+lra[1]])[0],PrincipalType:8},RoleDefinitionBindings:[]}; L.ra.push(a);} if(!a.RoleDefinitionBindings.some(r=>r.Id===Number(lra[2]))) a.RoleDefinitionBindings.push(rdById(lra[2])); } return {status:200,contentType:'application/json',body:'{}'}; }
    const rra = rest.match(/^\/roleassignments\/removeroleassignment\(principalid=(\d+),\s*roledefid=(\d+)\)$/i);
    if(rra && method==='POST'){ if(!L.unique) return J(400,{error:{message:{value:'This list inherits permissions.'}}}); const a=L.ra.find(x=>x.PrincipalId===Number(rra[1])); if(a) a.RoleDefinitionBindings=a.RoleDefinitionBindings.filter(r=>r.Id!==Number(rra[2])); L.ra=L.ra.filter(x=>x.RoleDefinitionBindings.length); return {status:200,contentType:'application/json',body:'{}'}; }
    if(/^\/roleassignments$/i.test(rest)) return J(200,{value:L.unique?L.ra:webRoles()});
    const fx = rest.match(/^\/fields\/getbyinternalnameortitle\('([^']+)'\)$/i);
    if(fx && method==='POST'){ const b=JSON.parse(body||'{}'); L.indexed=L.indexed||[]; if(b.Indexed && !L.indexed.includes(fx[1])) L.indexed.push(fx[1]); return {status:204,body:''}; }
    if(fx) return J(200,{InternalName:fx[1],Indexed:(L.indexed||[]).includes(fx[1])});
    if(rest.startsWith('/fields/createfieldasxml')){ const x=JSON.parse(body).parameters.SchemaXml; const n=x.match(/ Name="([^"]+)"/)[1]; if(!L.fields.includes(n)) L.fields.push(n); return J(201,{}); }
    if(rest.startsWith('/fields')) return J(200,{value:L.fields.map(f=>({InternalName:f}))});
    // Item versions (etags), like SharePoint: a save with IF-MATCH set to an older etag is refused with 412.
    L.etag = L.etag || {}; const tagOf = (id)=>'"'+(L.etag[id]||1)+'"'; const bump = (id)=>{ L.etag[id]=(L.etag[id]||1)+1; };
    // mock.enforce: item saves need a role that can edit items on a list with its own permissions (site owners always can), like SharePoint.
    const me0 = String(user.Email).toLowerCase(), myGroups = Object.values(groups).filter(g=>g.users.includes(me0)).map(g=>g.Id);
    const mayWrite = ()=> !mock_.enforce || !L.unique || admins.has(me0) || (L.ra||[]).some(a=>myGroups.includes(a.PrincipalId) && a.RoleDefinitionBindings.some(r=>[3,4,5,6].includes(r.RoleTypeKind)));
    if(method==='POST' && /^\/items/.test(rest) && !mayWrite()) return J(403,{error:{message:{value:'Access denied. You do not have permission to perform this action or access this resource.'}}});
    const check = (b)=>{ for(const k in b){ if(k!=='__metadata' && !L.fields.includes(k)) return J(400,{error:{message:{value:`Column '${k}' does not exist. It may have been deleted by another user.`}}}); }
      // Like SharePoint Online: one item holds about 1 MB. Echelon passed that in v0.0.63, so it is kept in pieces (scripts/split-app.js).
      for(const k in b){ if(typeof b[k]==='string' && b[k].length>mock_.itemMax) return J(400,{error:{message:{value:'Item length is too long.'}}}); } return null; };
    // Like SharePoint: every column comes back, empty ones as null.
    const full = (it)=>{ const o={}; L.fields.forEach(f=>{ o[f]=null; }); return Object.assign(o,it); };
    const rc = rest.match(/^\/items\((\d+)\)\/recycle\(\)$/);
    if(rc && method==='POST'){ const i=L.items.findIndex(x=>x.Id==rc[1]); if(i<0) return J(404,{}); const rbId='rb-'+name+'-'+rc[1]+'-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6); recycled.push(Object.assign({list:name,rbId},L.items[i])); L.items.splice(i,1); return J(200,{value:rbId}); }
    const ver = (it)=>{ L.versions=L.versions||{}; const vs=L.versions[it.Id]=L.versions[it.Id]||[]; vs.forEach(v=>{ v.IsCurrentVersion=false; }); vs.unshift(Object.assign({},it,{VersionLabel:(vs.length+1)+'.0',IsCurrentVersion:true,Created:new Date().toISOString(),Editor:{LookupId:user.Id,LookupValue:user.Title,Email:user.Email}})); };
    const vm = rest.match(/^\/items\((\d+)\)\/versions$/);
    if(vm) return J(200,{value:((L.versions||{})[vm[1]]||[]).map(full)});
    const im = rest.match(/^\/items\((\d+)\)$/);
    if(im){ const it=L.items.find(i=>i.Id==im[1]); if(!it) return J(404,{});
    // X-HTTP-Method: DELETE removes an item for good (no recycle bin), like SharePoint.
    if(method==='POST' && String((headers||{})['x-http-method']||'').toUpperCase()==='DELETE'){ if(!mayWrite()) return J(403,{}); L.items=L.items.filter(i=>i!==it); return {status:200,contentType:'application/json',body:'{}'}; } if(method!=='POST') return J(200,/minimalmetadata|verbose/.test(headers.accept||'')?Object.assign({'odata.etag':tagOf(it.Id)},full(it)):full(it)); if(mock_.onUpdate) mock_.onUpdate(name, it, ()=>bump(it.Id)); const im2=headers['if-match']; if(im2 && im2!=='*' && im2!==tagOf(it.Id)) return J(412,{error:{message:{value:'The request ETag value does not match the object\'s ETag value.'}}}); const b=JSON.parse(body); const bad=check(b); if(bad) return bad; delete b.__metadata; Object.assign(it,b,{Modified:new Date().toISOString()}); bump(it.Id); ver(it); return {status:204,body:''}; }
    if(rest.startsWith('/items') && method==='POST'){ const b=JSON.parse(body); const bad=check(b); if(bad) return bad; delete b.__metadata; const id=L.items.reduce((a,i)=>Math.max(a,i.Id),0)+1; const it=Object.assign({},b,{Id:id,Created:new Date().toISOString(),Modified:new Date().toISOString()}); L.items.push(it); ver(it); return J(201,it); }
    if(rest.startsWith('/items')){
      // Like SharePoint Online: pages of at most 5000 in Id order, with odata.nextLink to the next page.
      let v=L.items.slice().sort((a,b)=>a.Id-b.Id);
      const fs=u.searchParams.get('$filter')||'', f=parseFilter(fs), mod=fs.match(/^Modified ge datetime'([^']+)'$/);
      if(mod){
        // An unindexed filter on a list over the 5000 item view threshold fails, as it does in SharePoint.
        if(L.items.length>5000 && !(L.indexed||[]).includes('Modified')) return J(500,{error:{code:'-2147024860, Microsoft.SharePoint.SPQueryThrottledException',message:{value:'The attempted operation is prohibited because it exceeds the list view threshold.'}}});
        v=v.filter(i=>!i.Modified || i.Modified>=mod[1]);
      } else if(f) v=v.filter(i=>i[f.col]==f.val);
      else { const sw=fs.match(/^startswith\((\w+),\s*'((?:[^']|'')*)'\)$/); if(sw){ const pre=sw[2].replace(/''/g,"'"); v=v.filter(i=>String(i[sw[1]]==null?'':i[sw[1]]).startsWith(pre)); } }
      const sk=(u.searchParams.get('$skiptoken')||'').match(/p_ID=(\d+)/); if(sk) v=v.filter(i=>i.Id>Number(sk[1]));
      const top=Math.min(5000,Number(u.searchParams.get('$top'))||100), page=v.slice(0,top), out={value:page.map(full)};
      if(v.length>top){ const nu=new URL(url); nu.searchParams.set('$skiptoken','Paged=TRUE&p_ID='+page[page.length-1].Id); out['odata.nextLink']=nu.toString(); }
      return J(200,out);
    }
    return J(400,{e:rest});
  }};
  return mock_;
};
