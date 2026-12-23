(function(){
"use strict";
var CFG={url:"https://mthoiakhocgykkwysvzz.supabase.co",
 key:"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im10aG9pYWtob2NneWtrd3lzdnp6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc0MDU5MjYsImV4cCI6MjExMjk4MTkyNn0.48puNUPTSwf-qmf44WZyXGEk9rwvWyqO8NmaAt70UdE",
 catalog:"https://mthoiakhocgykkwysvzz.supabase.co/storage/v1/object/public/store-catalog/catalog.json",
 wa:"201032715994", dial:"+201096778639", currency:"ج.م"};
var THUMBS=[["#B7E4CE","#7BC8A8"],["#FFD9A8","#F5B06A"],["#C9D8FF","#93AEF0"],["#FFC9C4","#F0938B"],["#D9CCF7","#B39EE8"],["#BFE6F2","#87C7DA"]];
var STATUS={new:"وصل للمحل",confirmed:"اتأكد",preparing:"بيتجهز",ready:"جاهز",assigned:"مع المندوب",
 picked_up:"المندوب استلمه",on_the_way:"في الطريق",delivered:"اتسلم",canceled:"اتلغى",problem:"فيه مشكلة"};
var S={products:[],cats:[],settings:null,view:"home",cat:"",q:"",cart:[],last:null,busy:false,err:"",trackToken:""};

function el(tag,cls,html){var n=document.createElement(tag);if(cls)n.className=cls;if(html!=null)n.innerHTML=html;return n;}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
function fmt(n){n=Number(n||0);if(!isFinite(n))return "0";
 return (Math.abs(n-Math.round(n))<0.005)?String(Math.round(n)):n.toFixed(2);}
function money(n){return fmt(n)+" "+CFG.currency;}
function thumb(seed){var h=0;for(var i=0;i<seed.length;i++)h=(h*31+seed.charCodeAt(i))&0x7fffffff;return THUMBS[h%THUMBS.length];}
function keyOf(p){return p.name+"|"+(p.size||"");}

/* ---------- cart ---------- */
function loadCart(){try{S.cart=JSON.parse(localStorage.getItem("mb_cart")||"[]")||[];}catch(e){S.cart=[];}
 S.cart=S.cart.filter(function(l){return l&&l.name&&l.qty>0;});}
function saveCart(){try{localStorage.setItem("mb_cart",JSON.stringify(S.cart));}catch(e){}}
function cartCount(){return S.cart.reduce(function(a,l){return a+l.qty;},0);}
function cartSub(){return S.cart.reduce(function(a,l){return a+l.price*l.qty;},0);}
function addToCart(p){var k=keyOf(p),l=null;for(var i=0;i<S.cart.length;i++)if(keyOf(S.cart[i])===k)l=S.cart[i];
 if(l)l.qty++;else S.cart.push({name:p.name,size:p.size||"",price:Number(p.price),qty:1});
 saveCart();render();toast("اتضاف للسلة");}
function setQty(k,d){for(var i=0;i<S.cart.length;i++){if(keyOf(S.cart[i])===k){S.cart[i].qty+=d;
  if(S.cart[i].qty<=0)S.cart.splice(i,1);break;}}saveCart();render();}

/* ---------- data ---------- */
function cached(){try{var raw=localStorage.getItem("mb_cat");if(!raw)return null;var d=JSON.parse(raw);
 return (d&&d.products&&d.products.length)?d:null;}catch(e){return null;}}
function setData(d){S.products=(d.products||[]).filter(function(p){return p&&p.name&&p.in_stock!==false;});
 S.cats=[];S.products.forEach(function(p){var c=p.category||"منتجات";if(S.cats.indexOf(c)<0)S.cats.push(c);});}
function fetchJSON(u,opt){return fetch(u,opt).then(function(r){if(!r.ok)throw new Error("HTTP "+r.status);return r.json();});}
function loadData(){
 var c=cached(); if(c){setData(c);render();}
 var catU=CFG.catalog+"?v="+Date.now();
 Promise.all([
   fetchJSON(catU,{cache:"no-cache"}).catch(function(){return null;}),
   fetchJSON(CFG.url+"/rest/v1/store_settings?select=shop_name,address,maps_destination,delivery_fee,min_order,phone",
     {headers:{apikey:CFG.key,Authorization:"Bearer "+CFG.key},cache:"no-cache"}).catch(function(){return null;})
 ]).then(function(res){
   if(res[0]&&res[0].products&&res[0].products.length){setData(res[0]);
     try{localStorage.setItem("mb_cat",JSON.stringify(res[0]));}catch(e){}}
   if(res[1]&&res[1][0])S.settings=res[1][0];
   S.loading=false;if(S.view!=="track")render();
 }).catch(function(){S.loading=false;if(S.view!=="track")render();});
}

/* ---------- views ---------- */
function addrBlock(){
 var a=document.getElementById("addr");
 var st=S.settings||{};
 var dest=(st.maps_destination||"").trim();
 var line=(st.address||"").trim()||"العنوان هيتسجل قريب";
 var btn=dest? '<a class="dirbtn" href="https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(dest)+'" target="_blank" rel="noopener">الاتجاهات ↗</a>'
              : '<button class="dirbtn" disabled>الاتجاهات</button>';
 a.innerHTML='<div class="pin"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M12 21s7-6.1 7-11a7 7 0 10-14 0c0 4.9 7 11 7 11z"/><circle cx="12" cy="10" r="2.6"/></svg></div>'+
   '<div class="txt"><small>عنوان المحل</small><strong>'+esc(line)+'</strong></div>'+btn;
}
function card(p){
 var t=thumb(p.name);
 var n=el("div","card glass");
 n.innerHTML='<div class="thumb">'+esc(p.name.trim().charAt(0))+'</div>'+
  '<div class="pname">'+esc(p.name)+'</div><div class="psize">'+esc(p.size||"")+'</div>'+
  '<div class="pbot"><div class="price">'+fmt(p.price)+' <i>'+CFG.currency+'</i></div>'+
  '<button class="add" aria-label="أضف '+esc(p.name)+'">+</button></div>';
 n.querySelector(".thumb").style.background="linear-gradient(140deg,"+t[0]+","+t[1]+")";
 n.querySelector(".add").onclick=function(ev){ev.stopPropagation();addToCart(p);};
 return n;
}
function homeView(){
 var v=document.getElementById("view");v.innerHTML="";
 if(!S.products.length){ if(S.loading!==false){v.innerHTML='<div class="grid">'+Array(6).join('<div class="skel"></div>')+'</div>';return;}
  v.innerHTML='<div class="empty"><b>المتجر لسه بيتجهز</b><p>أول ما الأصناف تتنشر هنا هتلاقيها على طول.</p></div>';return;}
 var chips=el("div","chips");
 var all=el("button","chip on","الكل");all.onclick=function(){S.view="browse";S.cat="";render();};chips.appendChild(all);
 S.cats.forEach(function(c){var b=el("button","chip",esc(c));b.onclick=function(){S.view="browse";S.cat=c;render();};chips.appendChild(b);});
 v.appendChild(chips);
 S.cats.forEach(function(c){
   var items=S.products.filter(function(p){return (p.category||"منتجات")===c;});
   if(!items.length)return;
   var h=el("h2","sec",esc(c)+' <span class="n">'+items.length+' صنف</span>');
   v.appendChild(h);
   var row=el("div","row");items.slice(0,8).forEach(function(p){row.appendChild(card(p));});
   v.appendChild(row);
 });
 var b=el("button","wide primary","شوف كل المنتجات · "+S.products.length+" صنف");
 b.onclick=function(){S.view="browse";S.cat="";render();};v.appendChild(b);
}
function browseView(){
 var v=document.getElementById("view");v.innerHTML="";
 var chips=el("div","chips");
 var mk=function(label,val){var b=el("button","chip"+(S.cat===val?" on":""),esc(label));
  b.onclick=function(){S.cat=val;render();};chips.appendChild(b);};
 mk("الكل","");S.cats.forEach(function(c){mk(c,c);});
 v.appendChild(chips);
 var q=S.q.trim();
 var items=S.products.filter(function(p){return (!S.cat||(p.category||"منتجات")===S.cat)&&(!q||p.name.indexOf(q)>=0);});
 if(!items.length){v.appendChild(el("div","muted","مفيش حاجة بالاسم ده"));return;}
 var g=el("div","grid");items.forEach(function(p){g.appendChild(card(p));});v.appendChild(g);
}
function cartView(){
 var v=document.getElementById("view");v.innerHTML="";
 if(!S.cart.length){v.innerHTML='<div class="empty"><b>السلة فاضية</b><p>اختار من المنتجات وهتلاقيها هنا.</p></div>';
  var b=el("button","wide primary","شوف المنتجات");b.onclick=function(){S.view="browse";render();};v.appendChild(b);return;}
 S.cart.forEach(function(l){
  var row=el("div","line glass");
  row.innerHTML='<div class="t"><b>'+esc(l.name)+'</b><small>'+esc(l.size||"")+' · '+money(l.price)+'</small></div>'+
   '<div class="qty"><button aria-label="أقل">−</button><span>'+l.qty+'</span><button aria-label="أكثر">+</button></div>';
  var bs=row.querySelectorAll(".qty button");
  bs[0].onclick=function(){setQty(keyOf(l),-1);};bs[1].onclick=function(){setQty(keyOf(l),1);};
  v.appendChild(row);
 });
 var fee=Number((S.settings&&S.settings.delivery_fee)||0),sub=cartSub();
 var sum=el("div","sum glass");
 sum.innerHTML='<div><span>الإجمالي الفرعي</span><b>'+money(sub)+'</b></div>'+
  (fee>0?'<div><span>التوصيل</span><b>'+money(fee)+'</b></div>':'')+
  '<div class="tot"><span>الإجمالي</span><b>'+money(sub+fee)+'</b></div>';
 v.appendChild(sum);
 var go=el("button","wide primary","كمّل الطلب");go.onclick=function(){S.view="checkout";S.err="";render();};v.appendChild(go);
 v.appendChild(el("p","note","الدفع كاش عند الاستلام."));
 var cl=el("button","wide ghost","فضّي السلة");cl.onclick=function(){S.cart=[];saveCart();render();};v.appendChild(cl);
}
function checkoutView(){
 var v=document.getElementById("view");v.innerHTML="";
 var prev=S.last&&S.last.form?S.last.form:{};
 var form=el("div","glass");
 form.style.padding="15px";form.style.borderRadius="20px";
 form.innerHTML='<h2 class="sec flush">إتمام الطلب</h2>'+
  (S.err?'<div class="err">'+esc(S.err)+'</div>':'')+
  '<div class="field"><label for="f-name">الاسم</label><input id="f-name" value="'+esc(prev.name||"")+'" autocomplete="name"></div>'+
  '<div class="field"><label for="f-phone">الموبايل</label><input id="f-phone" type="tel" inputmode="tel" value="'+esc(prev.phone||"")+'" autocomplete="tel"></div>'+
  '<div class="field"><label for="f-addr">العنوان (اختياري)</label><input id="f-addr" value="'+esc(prev.address||"")+'" autocomplete="street-address"></div>'+
  '<div class="field"><label for="f-note">ملاحظات (اختياري)</label><textarea id="f-note">'+esc(prev.note||"")+'</textarea></div>';
 v.appendChild(form);
 var fee=Number((S.settings&&S.settings.delivery_fee)||0),sub=cartSub();
 var sum=el("div","sum glass");
 sum.innerHTML='<div><span>الإجمالي الفرعي</span><b>'+money(sub)+'</b></div>'+
  (fee>0?'<div><span>التوصيل</span><b>'+money(fee)+'</b></div>':'')+
  '<div class="tot"><span>الإجمالي</span><b>'+money(sub+fee)+'</b></div>';
 v.appendChild(sum);
 var send=el("button","wide primary",S.busy?"بيبعت…":"ابعت الطلب");send.disabled=!!S.busy;
 send.onclick=function(){submitOrder();};v.appendChild(send);
 v.appendChild(el("p","note","الأوردر بيتبعت للمحل، وهما هيكلموك يتأكدوا."));
}
function submitOrder(){
 if(S.busy)return;
 var name=(document.getElementById("f-name").value||"").trim();
 var phone=(document.getElementById("f-phone").value||"").trim();
 var address=(document.getElementById("f-addr").value||"").trim();
 var note=(document.getElementById("f-note").value||"").trim();
 S.last={form:{name:name,phone:phone,address:address,note:note}};
 if(!name||!phone){S.err="اكتب الاسم والموبايل";render();return;}
 S.err="";S.busy=true;render();
 var items=S.cart.map(function(l){return {name:l.name,size:l.size||"",qty:l.qty};});
 fetchJSON(CFG.url+"/rest/v1/rpc/place_order",{method:"POST",
  headers:{apikey:CFG.key,Authorization:"Bearer "+CFG.key,"Content-Type":"application/json"},
  body:JSON.stringify({p:{name:name,phone:phone,address:address,note:note,items:items}})})
 .then(function(r){S.busy=false;S.last={code:r.code,token:r.token,total:r.total,subtotal:r.subtotal,delivery_fee:r.delivery_fee,form:S.last.form};
   S.cart=[];saveCart();S.view="done";render();})
 .catch(function(e){S.busy=false;S.err="معرفناش نبعت الطلب. اتأكد من النت وجرب تاني.";render();});
}
function doneView(){
 var v=document.getElementById("view");v.innerHTML="";
 var o=S.last||{};
 var waText="طلب من ماركت بيتي رقم "+o.code+"\nالاسم: "+(o.form&&o.form.name||"")+"\nالموبايل: "+(o.form&&o.form.phone||"")+
  "\nالإجمالي: "+money(o.total);
 var d=el("div","done glass");
 d.innerHTML='<div class="tick">✓</div><b>طلبك وصل</b><p class="muted tight">المحل هيكلمك يتأكد الطلب.</p>'+
  '<div class="code">'+esc(o.code||"")+'</div><p class="note zero">رقم الطلب</p>';
 v.appendChild(d);
 var t=el("button","wide primary","تابع الطلب");t.onclick=function(){location.hash="track="+(o.token||"");};v.appendChild(t);
 var w=el("a","wide ghost","اسأل على واتساب");
 w.href="https://wa.me/"+CFG.wa+"?text="+encodeURIComponent(waText);w.target="_blank";w.rel="noopener";
 w.style.cssText+="display:flex;text-decoration:none";v.appendChild(w);
 var c=el("a","wide ghost","اتصل بالمحل");c.href="tel:"+CFG.dial;c.style.cssText+="display:flex;text-decoration:none";v.appendChild(c);
 var b=el("button","wide ghost","رجوع للمتجر");b.onclick=function(){S.view="home";render();};v.appendChild(b);
}
function trackView(token){
 var v=document.getElementById("view");v.innerHTML='<div class="muted">بنجيب الطلب…</div>';
 fetchJSON(CFG.url+"/rest/v1/rpc/order_by_token",{method:"POST",
  headers:{apikey:CFG.key,Authorization:"Bearer "+CFG.key,"Content-Type":"application/json"},
  body:JSON.stringify({t:token})})
 .then(function(o){
  v.innerHTML="";
  if(!o){v.innerHTML='<div class="empty"><b>مفيش طلب بالرقم ده</b><p>اتأكد من اللينك أو كلم المحل.</p></div>';return;}
  var d=el("div","glass");d.style.padding="16px";d.style.borderRadius="20px";
  d.innerHTML='<div class="muted tight4">رقم الطلب</div><div class="code center">'+esc(o.code)+'</div>'+
   '<div class="big accent">'+esc(STATUS[o.status]||o.status)+'</div>'+
   (o.driver_name?'<p class="note">المندوب: '+esc(o.driver_name)+'</p>':'');
  v.appendChild(d);
  var items=el("div","sum glass");
  var html="";
  (o.items||[]).forEach(function(it){html+='<div><span>'+esc(it.name)+(it.size?' · '+esc(it.size):'')+' × '+it.qty+'</span><b>'+money(it.price*it.qty)+'</b></div>';});
  html+='<div><span>التوصيل</span><b>'+money(o.delivery_fee)+'</b></div>';
  html+='<div class="tot"><span>الإجمالي</span><b>'+money(o.total)+'</b></div>';
  items.innerHTML=html;v.appendChild(items);
  var ev=(o.events||[]).slice().reverse();
  var st=el("div","steps glass");st.style.padding="12px 15px";
  var h2=el("h2","sec","حالة الطلب");h2.style.margin="2px 0 4px";st.appendChild(h2);
  ev.forEach(function(e,i){
    var row=el("div","step"+(i===0?" on":""));
    var t=new Date(e.at);
    var when=isNaN(t)?'':t.toLocaleString("ar-EG",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
    row.innerHTML='<div class="dot"></div><div><div class="lbl">'+esc(STATUS[e.status]||e.status)+'</div><div class="at">'+esc(when)+'</div></div>';
    st.appendChild(row);
  });
  v.appendChild(st);
  var r=el("button","wide ghost","حدّث");r.onclick=function(){trackView(token);};v.appendChild(r);
 }).catch(function(){v.innerHTML='<div class="empty"><b>معرفناش نجيب الطلب</b><p>اتأكد من النت وجرب تاني.</p></div>';});
}
function toast(msg){
 var t=document.getElementById("toast");
 if(!t){t=el("div");t.id="toast";t.style.cssText="position:fixed;bottom:96px;left:50%;transform:translateX(-50%);background:#14532D;color:#fff;padding:10px 16px;border-radius:14px;font-size:13px;font-weight:700;z-index:50;transition:opacity .25s;box-shadow:0 8px 20px rgba(20,83,45,.3)";document.body.appendChild(t);}
 t.textContent=msg;t.style.opacity="1";clearTimeout(t._h);t._h=setTimeout(function(){t.style.opacity="0";},1400);
}
function tabbar(){
 var n=document.getElementById("tab");n.innerHTML="";
 var items=[["home","الرئيسية",'<path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/>'],
  ["browse","الأقسام",'<rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/>'],
  ["cart","السلة",'<circle cx="9" cy="20" r="1.6"/><circle cx="18" cy="20" r="1.6"/><path d="M2.5 3.5h2.7l2.4 11h11l2-7.5H6.2"/>']];
 items.forEach(function(it){
  var b=el("button",S.view===it[0]?"on":"");
  b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+it[2]+'</svg><span>'+it[1]+'</span>'+
   (it[0]==="cart"&&cartCount()?'<i class="badge">'+cartCount()+'</i>':'');
  b.onclick=function(){S.view=it[0];S.err="";render();window.scrollTo(0,0);};
  n.appendChild(b);
 });
}
function render(){
 if(S.view!=="checkout")S.err="";
 addrBlock();
 var v=document.getElementById("view");
 if(S.view==="home")homeView();
 else if(S.view==="browse")browseView();
 else if(S.view==="cart")cartView();
 else if(S.view==="checkout")checkoutView();
 else if(S.view==="done")doneView();
 else if(S.view==="track"){trackView(S.trackToken);}
 tabbar();
}
function route(){
 var h=(location.hash||"").replace(/^#/,"");
 if(h.indexOf("track=")===0){S.view="track";S.trackToken=h.slice(6);return true;}
 if(h==="browse"){S.view="browse";}
 return false;
}
document.getElementById("q").addEventListener("input",function(e){
 S.q=e.target.value||"";
 if(S.view!=="browse"){S.view="browse";S.cat="";}
 render();
});
window.addEventListener("hashchange",function(){ route(); render(); });
loadCart();
route();
render();
loadData();
if("serviceWorker" in navigator){window.addEventListener("load",function(){
  navigator.serviceWorker.register("./sw.js").catch(function(){});
});}
})();
