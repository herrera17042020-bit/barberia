'use strict';
const SHOP='Navaja & Filo', KEY='barberia_v1';
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const money=n=>'C$'+(+n||0).toLocaleString('es-NI',{maximumFractionDigits:2});
const day=d=>new Date(d).toLocaleDateString('en-CA');
const when=d=>new Date(d).toLocaleString('es-NI',{dateStyle:'short',timeStyle:'short'});
const local=d=>{const x=new Date(d);return new Date(x-x.getTimezoneOffset()*6e4).toISOString().slice(0,16)};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const sum=(a,f)=>a.reduce((t,x)=>t+f(x),0);
const find=(k,id)=>db[k].find(x=>x.id===id);
const nameOf=(k,id,old)=>find(k,id)?.n??old??'—';
const empty=()=>({clients:[],barbers:[],services:[],products:[],invoices:[],log:[],num:1});

/* ---------- Datos de demostración (fijos, sin azar) ---------- */
function seed(){
  const d=empty(), now=Date.now();
  const mk=(p,i,o)=>({id:p+i,...o});
  d.barbers=['Kevin Rodríguez','Daniel Morales','Alejandro Sánchez'].map((n,i)=>mk('b',i,{n,tel:`8800-110${i}`,activo:'Sí'}));
  d.services=[['Corte clásico',150,'Tijera y máquina'],['Fade',180,'Degradado a máquina'],['Corte + barba',250,'Servicio completo'],['Arreglo de barba',100,'Perfilado y rebaje'],['Corte infantil',120,'Para niños'],['Diseño de cejas',50,'Perfilado de cejas']].map(([n,p,x],i)=>mk('s',i,{n,p,d:x}));
  d.products=[['Cera para cabello',180,8],['Gel fijador',120,20],['Shampoo',200,6],['Aceite para barba',250,15],['Perfume',350,5]].map(([n,p,stock],i)=>mk('p',i,{n,p,stock,min:5}));
  const visits=[8,5,12,3,6,10];
  d.clients=['Carlos Mendoza','José Martínez','Luis Hernández','Roberto García','Andrés López','Miguel Torres'].map((n,i)=>mk('c',i,{n,tel:`8700-220${i}`,reg:new Date(now-100*864e5).toISOString()}));
  const order=[];
  for(let r=0;r<12;r++) visits.forEach((v,c)=>{if(r<v)order.push(c)});
  order.forEach((c,i)=>{
    const age=i>=order.length-4?0:Math.ceil((order.length-4-i)*1.6);
    const date=age?new Date(now-age*864e5):new Date(Math.max(new Date().setHours(0,0,0,0),now-(order.length-i)*18e5));
    const s=d.services[(i*5+c)%6], items=[{type:'s',id:s.id,name:s.n,price:s.p,qty:1}];
    if(i%3===0){const p=d.products[(i/3)%5];items.push({type:'p',id:p.id,name:p.n,price:p.p,qty:1});p.stock--}
    const sub=sum(items,x=>x.price*x.qty), desc=i%11===10?20:0, b=d.barbers[(i*2+(i%5?0:1))%3], cl=d.clients[c];
    d.invoices.push({id:'f'+i,num:d.num++,date:date.toISOString(),clientId:cl.id,clientName:cl.n,barberId:b.id,barberName:b.n,items,sub,desc,total:sub-desc,pago:['Efectivo','Transferencia','Tarjeta'][i%3],obs:''});
  });
  d.log=d.invoices.slice(-6).reverse().map(f=>({date:f.date,t:`Factura #${f.num} de ${f.clientName}: ${money(f.total)}`}));
  return d;
}

let db, page='dashboard', period='mes', query='', draft, filter='todos', tab='s', itemQ='', clientQ='', shown;
const norm=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
function matches(c,q){const d=q.replace(/\D/g,'');return norm(c.n).includes(norm(q.trim()))||(d.length>2&&c.tel.replace(/\D/g,'').includes(d))}
const newDraft=()=>({id:null,clientId:'',barberId:'',date:local(new Date()),desc:0,pago:'Efectivo',recibido:'',obs:'',items:[]});
function save(){try{localStorage.setItem(KEY,JSON.stringify(db))}catch(e){toast('No se pudo guardar: almacenamiento lleno o bloqueado')}}
function load(){
  try{db=JSON.parse(localStorage.getItem(KEY))}catch(e){db=null}
  if(!db){db=seed();save()}
}
function logit(t){db.log.unshift({date:new Date().toISOString(),t});db.log.length=Math.min(db.log.length,20)}
let timer;
function toast(t){if($('#modal').open)return alert(t);$('#toast').textContent=t;clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',2800)}

/* ---------- Cálculos ---------- */
const isCut=f=>f.items.some(i=>i.type==='s');
const qty=(list,type)=>sum(list,f=>sum(f.items.filter(i=>i.type===type),i=>i.qty));
function range(p){
  const t=new Date();t.setHours(0,0,0,0);
  if(p==='semana')t.setDate(t.getDate()-6);
  if(p==='mes')t.setDate(1);
  return p==='todo'?db.invoices:db.invoices.filter(f=>new Date(f.date)>=t);
}
function clientStats(id){
  const h=db.invoices.filter(f=>f.clientId===id).sort((a,b)=>b.date.localeCompare(a.date)), v=h.filter(isCut);
  return {h,visits:v.length,last:v[0]?.date,spent:sum(h,f=>f.total)};
}
function barberStats(id,list=db.invoices){
  const h=list.filter(f=>f.barberId===id&&isCut(f));
  return {h,count:qty(h,'s'),money:sum(h,f=>sum(f.items.filter(i=>i.type==='s'),i=>i.price*i.qty))};
}
function rank(list,type){
  const m={};
  list.forEach(f=>f.items.filter(i=>i.type===type).forEach(i=>{const k=m[i.id]||={n:i.name,q:0,m:0};k.q+=i.qty;k.m+=i.qty*i.price}));
  return Object.values(m).sort((a,b)=>b.q-a.q);
}

/* ---------- Piezas de interfaz ---------- */
const btn=(a,t,extra='',cls='')=>`<button class="${cls}" data-a="${a}" ${extra}>${t}</button>`;
const table=(heads,rows)=>`<div class="scroll"><table><thead><tr>${heads.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="${heads.length}">Sin registros todavía.</td></tr>`}</tbody></table></div>`;
const box=(t,c)=>`<section class="box"><h3>${t}</h3>${c}</section>`;
const stats=a=>`<div class="stats">${a.map(([l,v])=>`<div class="stat"><span>${l}</span><b>${v}</b></div>`).join('')}</div>`;
const head=(t,a='')=>`<div class="head"><h2>${t}</h2><div>${a}</div></div>`;
const rowBtns=(k,id)=>btn('edit','Editar',`data-k="${k}" data-id="${id}"`)+btn('remove','Eliminar',`data-k="${k}" data-id="${id}"`,'del');
const invoiceTable=list=>table(['N.º','Fecha','Cliente','Barbero','Total','Acciones'],[...list].sort((a,b)=>b.date.localeCompare(a.date)).map(f=>[f.num,when(f.date),esc(nameOf('clients',f.clientId,f.clientName)),esc(f.barberId?nameOf('barbers',f.barberId,f.barberName):'—'),money(f.total),btn('see','Ver',`data-id="${f.id}"`)+btn('editInv','Editar',`data-id="${f.id}"`)+btn('delInv','Anular',`data-id="${f.id}"`,'del')]));
function chart(){
  const days=[...Array(14)].map((_,i)=>{const d=new Date();d.setDate(d.getDate()-13+i);return {d,v:sum(db.invoices.filter(f=>day(f.date)===day(d)),f=>f.total)}});
  const max=Math.max(1,...days.map(x=>x.v));
  return `<div class="bars">${days.map(x=>`<div title="${day(x.d)}: ${money(x.v)}"><i style="height:${x.v/max*90}%"></i>${x.d.getDate()}</div>`).join('')}</div>`;
}

/* ---------- Módulos ---------- */
const pages={
dashboard(){
  const t=range('hoy'), m=range('mes');
  const top=db.barbers.map(b=>({n:b.n,c:barberStats(b.id).count})).sort((a,b)=>b.c-a.c)[0];
  return head('Dashboard',btn('reset','Restablecer datos de demostración')+' '+btn('wipe','Borrar todo','','del'))+
  stats([['Ventas de hoy',money(sum(t,f=>f.total))],['Cortes hoy',qty(t,'s')],['Clientes atendidos hoy',new Set(t.filter(isCut).map(f=>f.clientId)).size],['Productos vendidos hoy',qty(t,'p')],['Ingresos del mes',money(sum(m,f=>f.total))],['Barbero con más servicios',top&&top.c?`${esc(top.n)} (${top.c})`:'—']])+
  box('Ingresos por día (últimos 14 días)',chart())+
  `<div class="grid">${box('Últimas facturas',invoiceTable([...db.invoices].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5)))}${box('Actividad reciente',db.log.slice(0,7).map(l=>`<div class="row"><span>${esc(l.t)}</span><small>${when(l.date)}</small></div>`).join('')||'Aún no hay actividad.')}</div>`;
},
clients(){
  const chips=[['todos','Todos'],['frecuentes','Frecuentes (5+ visitas)'],['inactivos','Sin venir hace 30 días']].map(([k,t])=>btn('filter',t,`data-f="${k}" aria-pressed="${k===filter}"`,'chip')).join('');
  return head('Clientes',btn('edit','Nuevo cliente','data-k="clients"','pri'))+`<input id="search" type="search" class="big" placeholder="Buscar por nombre o teléfono" aria-label="Buscar cliente" value="${esc(query)}"><div class="chips">${chips}</div><div class="box" id="clientList">${clientTable()}</div>`;
},
services(){
  return head('Servicios',btn('edit','Nuevo servicio','data-k="services"','pri'))+box('Catálogo',table(['Servicio','Descripción','Precio','Acciones'],db.services.map(s=>[esc(s.n),esc(s.d),money(s.p),rowBtns('services',s.id)])));
},
barbers(){
  return head('Barberos',btn('edit','Nuevo barbero','data-k="barbers"','pri'))+box('Equipo',table(['Nombre','Teléfono','Activo','Servicios','Generado','Acciones'],db.barbers.map(b=>{const s=barberStats(b.id);return [esc(b.n),esc(b.tel),b.activo,s.count,money(s.money),btn('history','Historial',`data-k="barbers" data-id="${b.id}"`)+rowBtns('barbers',b.id)]})));
},
sales(){
  const c=find('clients',draft.clientId), st=c&&clientStats(c.id);
  const client=c?`<div class="picked"><span><b>${esc(c.n)}</b><small>${esc(c.tel)}, ${st.visits} visitas${st.last?', última '+day(st.last):''}</small></span>${btn('pick','Cambiar','data-id=""')}</div>`
    :`<input id="clientQ" type="search" placeholder="Buscar cliente por nombre o teléfono" aria-label="Buscar cliente" autocomplete="off" value="${esc(clientQ)}"><div id="results">${results()}</div>`;
  const barbers=db.barbers.filter(b=>b.activo==='Sí'||b.id===draft.barberId).map(b=>btn('barber',esc(b.n),`data-id="${b.id}" aria-pressed="${b.id===draft.barberId}"`,'chip')).join('');
  const lines=draft.items.map((i,n)=>`<div class="row ${i.id===shown?'flash':''}"><span>${esc(i.name)}<small>${money(i.price*i.qty)}</small></span><span class="step">${btn('qty','−',`data-n="${n}" data-v="-1" aria-label="Disminuir"`)}<b>${i.qty}</b>${btn('qty','+',`data-n="${n}" data-v="1" aria-label="Aumentar"`)}${btn('drop','✕',`data-n="${n}" aria-label="Quitar"`,'del')}</span></div>`).join('')||'<p class="mute">Toca un servicio o producto para agregarlo.</p>';
  const pay=['Efectivo','Transferencia','Tarjeta'].map(m=>btn('pay',m,`data-m="${m}" aria-pressed="${m===draft.pago}"`,'chip')).join('');
  return head(draft.id?'Editando factura':'Nueva venta',btn('clear','Limpiar venta'))+`<div class="pos"><div>
  <div class="chips">${[['s','Servicios'],['p','Productos']].map(([k,t])=>btn('tab',t,`data-t="${k}" aria-pressed="${k===tab}"`,'chip')).join('')}</div>
  <input id="itemQ" type="search" class="big" placeholder="Buscar en el catálogo" aria-label="Buscar en el catálogo" value="${esc(itemQ)}"><div id="catalog">${catalog()}</div></div>
  <section class="box" id="ticket"><h3>Cliente</h3>${client}<h3>Barbero</h3><div class="chips">${barbers}</div><h3>Cuenta</h3>${lines}
  <label>Descuento (C$)<input type="number" min="0" data-d="desc" value="${draft.desc}"></label>
  <div class="chips">${pay}</div>
  ${draft.pago==='Efectivo'?`<label>Recibido (C$)<input type="number" min="0" data-d="recibido" value="${draft.recibido??''}"></label>`:''}
  <details><summary>Fecha y observaciones</summary><label>Fecha y hora<input type="datetime-local" data-d="date" value="${draft.date}"></label><label>Observaciones<input data-d="obs" value="${esc(draft.obs)}"></label></details>
  <div id="totals">${totals()}</div>${btn('checkout','Confirmar venta','','pri wide')}</section></div>`;
},
inventory(){
  const low=db.products.filter(p=>p.stock<=p.min);
  const sales=db.invoices.flatMap(f=>f.items.filter(i=>i.type==='p').map(i=>({...i,date:f.date,num:f.num}))).sort((a,b)=>b.date.localeCompare(a.date));
  return head('Inventario',btn('edit','Nuevo producto','data-k="products"','pri'))+
  (low.length?`<p class="box low">Stock bajo: ${low.map(p=>`${esc(p.n)} (${p.stock})`).join(', ')}</p>`:'')+
  box('Productos',table(['Producto','Precio','Existencias','Mínimo','Acciones'],db.products.map(p=>[esc(p.n),money(p.p),`<span class="${p.stock<=p.min?'low':''}">${p.stock}</span>`,p.min,rowBtns('products',p.id)])))+
  box('Historial de ventas de productos',table(['Fecha','Factura','Producto','Cant.','Importe'],sales.map(s=>[when(s.date),s.num,esc(s.name),s.qty,money(s.qty*s.price)])));
},
reports(){
  const l=range(period);
  const rk=type=>table(['Nombre','Cantidad','Importe'],rank(l,type).map(r=>[esc(r.n),r.q,money(r.m)]));
  return head('Reportes',`<select id="period">${[['hoy','Hoy'],['semana','Últimos 7 días'],['mes','Este mes'],['todo','Todo']].map(([v,t])=>`<option value="${v}" ${v===period?'selected':''}>${t}</option>`).join('')}</select>`)+
  stats([['Ventas diarias',money(sum(range('hoy'),f=>f.total))],['Ventas semanales (7 días)',money(sum(range('semana'),f=>f.total))],['Ventas mensuales',money(sum(range('mes'),f=>f.total))],['Ingresos totales',money(sum(db.invoices,f=>f.total))]])+
  `<div class="grid">${box('Servicios más solicitados',rk('s'))}${box('Productos más vendidos',rk('p'))}
  ${box('Rendimiento por barbero',table(['Barbero','Servicios','Generado'],db.barbers.map(b=>({b,s:barberStats(b.id,l)})).sort((a,b)=>b.s.money-a.s.money).map(x=>[esc(x.b.n),x.s.count,money(x.s.money)])))}
  ${box('Clientes frecuentes',table(['Cliente','Visitas','Gastado'],db.clients.map(c=>{const h=l.filter(f=>f.clientId===c.id);return [c.n,h.filter(isCut).length,sum(h,f=>f.total)]}).filter(x=>x[1]||x[2]).sort((a,b)=>b[1]-a[1]).map(x=>[esc(x[0]),x[1],money(x[2])])))}</div>`+
  box('Historial de facturas del periodo',invoiceTable(l));
}};
function clientTable(){
  const keep=c=>{const x=clientStats(c.id);return filter==='todos'||(filter==='frecuentes'?x.visits>=5:!x.last||Date.now()-new Date(x.last)>30*864e5)};
  return table(['Nombre','Teléfono','Registro','Visitas','Última visita','Gastado','Acciones'],db.clients.filter(c=>matches(c,query)&&keep(c)).map(c=>{const s=clientStats(c.id);return [esc(c.n),esc(c.tel),day(c.reg),s.visits,s.last?day(s.last):'—',money(s.spent),btn('history','Historial',`data-k="clients" data-id="${c.id}"`)+rowBtns('clients',c.id)]}));
}

/* ---------- Carrito ---------- */
function available(pid){
  const p=find('products',pid);if(!p)return 0;
  const used=list=>sum(list.filter(i=>i.type==='p'&&i.id===pid),i=>i.qty);
  const old=db.invoices.find(f=>f.id===draft.id);
  return p.stock+(old?used(old.items):0)-used(draft.items);
}
const subtotal=()=>sum(draft.items,i=>Math.round(i.price*i.qty*100)/100);
const discount=()=>Math.min(Math.max(+draft.desc||0,0),subtotal());
function results(){
  const list=(clientQ.trim()?db.clients.filter(c=>matches(c,clientQ)):db.clients.slice(-3).reverse()).slice(0,5);
  return list.map(c=>btn('pick',`${esc(c.n)}<small>${esc(c.tel)}</small>`,`data-id="${c.id}"`,'result')).join('')+btn('newClient','+ Registrar cliente nuevo','','result');
}
function catalog(){
  const list=db[tab==='s'?'services':'products'].filter(x=>norm(x.n).includes(norm(itemQ.trim())));
  return `<div class="tiles">${list.map(x=>{const left=tab==='p'?available(x.id):1;return btn('add',`${esc(x.n)}<small>${tab==='p'?`Quedan ${left}`:esc(x.d)}</small><strong>${money(x.p)}</strong>`,`data-t="${tab}" data-id="${x.id}" ${left<1?'disabled':''}`)}).join('')||'No hay coincidencias.'}</div>`;
}
function totals(){
  const t=subtotal()-discount(), r=+draft.recibido;
  return `<div class="row"><span>Subtotal</span><b>${money(subtotal())}</b></div><div class="row total"><span>Total</span><span>${money(t)}</span></div>${draft.pago==='Efectivo'&&r?`<div class="row"><span>${r<t?'Falta':'Vuelto'}</span><b class="${r<t?'low':''}">${money(Math.abs(r-t))}</b></div>`:''}`;
}
function moveStock(items,sign){items.filter(i=>i.type==='p').forEach(i=>{const p=find('products',i.id);if(p)p.stock+=sign*i.qty})}
function checkout(){
  const cut=draft.items.some(i=>i.type==='s');
  if(!draft.items.length)return toast('Agrega al menos un servicio o producto');
  if(!draft.date)return toast('Indica la fecha y hora');
  if(cut&&(!draft.clientId||!draft.barberId))return toast('Selecciona cliente y barbero para los servicios');
  const old=db.invoices.find(f=>f.id===draft.id);
  if(draft.pago==='Efectivo'&&+draft.recibido&&+draft.recibido<subtotal()-discount())return toast('El efectivo recibido no cubre el total');
  if(old)moveStock(old.items,1);
  moveStock(draft.items,-1);
  const sub=subtotal(), desc=discount();
  const f={id:old?.id||uid(),num:old?.num||db.num++,date:new Date(draft.date).toISOString(),clientId:draft.clientId,clientName:draft.clientId?nameOf('clients',draft.clientId,old?.clientName):'Consumidor final',barberId:draft.barberId,barberName:nameOf('barbers',draft.barberId,old?.barberName),items:draft.items,sub,desc,total:Math.round((sub-desc)*100)/100,pago:draft.pago,obs:draft.obs.trim()};
  db.invoices=db.invoices.filter(x=>x.id!==f.id).concat(f);
  logit(`${old?'Factura editada':'Venta'} #${f.num}: ${money(f.total)}`);
  save();draft=newDraft();clientQ=itemQ='';render();showInvoice(f.id);
}

/* ---------- Ventanas ---------- */
function open(html){const m=$('#modal');m.innerHTML=html;if(!m.open)m.showModal()}
function invoiceHTML(f){
  return `<h2>${esc(SHOP)}</h2><p>Factura N.º ${String(f.num).padStart(5,'0')}<br>${when(f.date)}<br>Cliente: ${esc(nameOf('clients',f.clientId,f.clientName))}<br>Barbero: ${esc(f.barberId?nameOf('barbers',f.barberId,f.barberName):'—')}</p>`+
  table(['Detalle','Cant.','Precio','Importe'],f.items.map(i=>[`${esc(i.name)} <small>(${i.type==='s'?'servicio':'producto'})</small>`,i.qty,money(i.price),money(i.price*i.qty)]))+
  `<p>Subtotal: ${money(f.sub)}<br>Descuento: ${money(f.desc)}<br><b>Total a pagar: ${money(f.total)}</b><br>Pago: ${f.pago}${f.obs?`<br>Observaciones: ${esc(f.obs)}`:''}</p>`;
}
function showInvoice(id){
  const f=db.invoices.find(x=>x.id===id);
  open(invoiceHTML(f)+`<div class="actions">${btn('close','Cerrar')}${btn('print','Imprimir',`data-id="${id}"`)}${btn('print','Guardar PDF',`data-id="${id}" data-pdf="1"`,'pri')}</div>`);
}
const fields={
  clients:[['n','Nombre completo'],['tel','Teléfono','tel']],
  barbers:[['n','Nombre completo'],['tel','Teléfono','tel'],['activo','Activo','yesno']],
  services:[['n','Nombre'],['d','Descripción'],['p','Precio (C$)','number']],
  products:[['n','Nombre'],['p','Precio (C$)','number'],['stock','Existencias','int'],['min','Alerta de stock bajo en','int']]
};
function editForm(k,id){
  const x=id?find(k,id):{n:k==='clients'&&page==='sales'&&!/\d/.test(clientQ)?clientQ:''};
  open(`<h3>${id?'Editar':'Nuevo'} registro</h3><form data-k="${k}" data-id="${id||''}">${fields[k].map(([key,label,type='text'])=>`<label>${label}${type==='yesno'?`<select name="${key}"><option>Sí</option><option ${x[key]==='No'?'selected':''}>No</option></select>`:`<input name="${key}" required value="${esc(x[key])}" type="${type==='int'?'number':type}" ${type==='number'?'min="0" step="0.01"':type==='int'?'min="0" step="1"':''}>`}</label>`).join('')}<div class="actions">${btn('close','Cancelar','type="button"')}<button class="pri">Guardar</button></div></form>`);
}

/* ---------- Eventos ---------- */
const actions={
  go:d=>{page=d.page;render()},
  edit:d=>editForm(d.k,d.id),
  close:()=>$('#modal').close(),
  remove:d=>{
    const x=find(d.k,d.id);
    if(!confirm(`¿Eliminar "${x.n}"? Las facturas anteriores se conservan.`))return;
    db[d.k]=db[d.k].filter(i=>i.id!==d.id);
    if(d.k==='clients'&&draft.clientId===d.id)draft.clientId='';
    if(d.k==='barbers'&&draft.barberId===d.id)draft.barberId='';
    if(d.k==='services'||d.k==='products')draft.items=draft.items.filter(i=>i.id!==d.id);
    logit('Se eliminó: '+x.n);save();render();
  },
  history:d=>{
    const h=d.k==='clients'?clientStats(d.id).h:barberStats(d.id).h.sort((a,b)=>b.date.localeCompare(a.date));
    open(`<h3>Historial de ${esc(nameOf(d.k,d.id))}</h3>`+table(['Fecha','Detalle',d.k==='clients'?'Pagado':'Factura'],h.map(f=>[when(f.date),esc(f.items.map(i=>i.name).join(', ')),money(f.total)]))+`<div class="actions">${btn('close','Cerrar')}</div>`);
  },
  add:d=>{
    const x=find(d.t==='s'?'services':'products',d.id), it=draft.items.find(i=>i.id===d.id);
    if(d.t==='p'&&available(d.id)<1)return toast('No hay más existencias');
    if(it)it.qty++;else draft.items.push({type:d.t,id:x.id,name:x.n,price:+x.p,qty:1});
    shown=x.id;render();shown=null;
  },
  qty:d=>{
    const it=draft.items[d.n];
    if(+d.v>0&&it.type==='p'&&available(it.id)<1)return toast('No hay más existencias');
    it.qty+=+d.v;if(it.qty<1)draft.items.splice(d.n,1);render();
  },
  drop:d=>{draft.items.splice(d.n,1);render()},
  toTicket:()=>$('#ticket').scrollIntoView({behavior:'smooth'}),
  clear:()=>{draft=newDraft();clientQ=itemQ='';render()},
  filter:d=>{filter=d.f;render()},
  tab:d=>{tab=d.t;itemQ='';render()},
  pick:d=>{draft.clientId=d.id;clientQ='';render()},
  barber:d=>{draft.barberId=d.id;render()},
  pay:d=>{draft.pago=d.m;draft.recibido='';render()},
  newClient:()=>editForm('clients'),
  checkout,
  see:d=>showInvoice(d.id),
  editInv:d=>{
    const f=db.invoices.find(x=>x.id===d.id);
    draft={id:f.id,clientId:f.clientId,barberId:f.barberId,date:local(f.date),desc:f.desc,recibido:'',pago:f.pago,obs:f.obs,items:f.items.map(i=>({...i}))};
    $('#modal').close();page='sales';render();
  },
  delInv:d=>{
    const f=db.invoices.find(x=>x.id===d.id);
    if(!confirm(`¿Anular la factura #${f.num}? Los productos vuelven al inventario.`))return;
    moveStock(f.items,1);db.invoices=db.invoices.filter(x=>x!==f);
    if(draft.id===f.id)draft=newDraft();
    logit('Factura anulada #'+f.num);save();render();
  },
  print:d=>{
    const f=db.invoices.find(x=>x.id===d.id);
    $('#print').innerHTML=invoiceHTML(f);
    if(d.pdf)alert('En la ventana de impresión elige el destino "Guardar como PDF".');
    const title=document.title;document.title=`Factura-${f.num}`;window.print();document.title=title;
  },
  reset:()=>{if(confirm('Se reemplazará todo con los datos de demostración. ¿Continuar?')){db=seed();draft=newDraft();save();render()}},
  wipe:()=>{if(confirm('Se borrarán TODOS los datos. ¿Continuar?')){db=empty();draft=newDraft();save();render()}}
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b)actions[b.dataset.a](b.dataset)});
document.addEventListener('input',e=>{
  const t=e.target;
  if(t.id==='search'){query=t.value;$('#clientList').innerHTML=clientTable()}
  if(t.id==='clientQ'){clientQ=t.value;$('#results').innerHTML=results()}
  if(t.id==='itemQ'){itemQ=t.value;$('#catalog').innerHTML=catalog()}
  if(t.dataset.d){draft[t.dataset.d]=t.value;if(page==='sales')$('#totals').innerHTML=totals()}
});
document.addEventListener('change',e=>{
  if(e.target.id==='period'){period=e.target.value;render()}
});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='clientQ'&&clientQ.trim()){e.preventDefault();$('#results button').click()}});
document.addEventListener('submit',e=>{
  e.preventDefault();
  const form=e.target, {k,id}=form.dataset, data=Object.fromEntries(new FormData(form));
  for(const [key,label,type] of fields[k]){
    data[key]=data[key].trim();
    if(!data[key])return toast('Completa el campo: '+label);
    if(type==='tel'&&!/^\+?[\d\s-]{8,15}$/.test(data[key]))return toast('Teléfono no válido (mínimo 8 dígitos)');
    if(type==='number'||type==='int')data[key]=+data[key];
  }
  if(id)Object.assign(find(k,id),data);
  else{const nid=uid();db[k].push({id:nid,...data,...(k==='clients'?{reg:new Date().toISOString()}:{})});if(k==='clients'&&page==='sales'){draft.clientId=nid;clientQ=''}}
  logit(`${id?'Se actualizó':'Se registró'}: ${data.n}`);
  save();$('#modal').close();render();toast('Guardado');
});

const menu={dashboard:'Dashboard',sales:'Ventas',clients:'Clientes',services:'Servicios',barbers:'Barberos',inventory:'Inventario',reports:'Reportes'};
function render(){
  $('#nav').innerHTML=Object.entries(menu).map(([k,v])=>btn('go',v,`data-page="${k}"`,k===page?'on':'')).join('');
  const v=$('#view');
  v.innerHTML=pages[page]();
  if(v.dataset.page!==page){v.dataset.page=page;v.classList.remove('enter');void v.offsetWidth;v.classList.add('enter');scrollTo(0,0)}
  $('#fab').hidden=page!=='sales';
  $('#count').textContent=sum(draft.items,i=>i.qty);
}
load();draft=newDraft();render();
