/* SK Jewellers — MCX बाज़ार समय के हिसाब से भाव
   खुला: सोम–शुक्र सुबह 9:00 से रात 11:30 (अमेरिका गर्मी-समय में 11:55) IST
   बंद: बंद होने के समय का भाव अगले कारोबारी दिन सुबह 9:00 तक एक ही रहता है */
(function(){
/* ALWAYS=true: अंतरराष्ट्रीय बाज़ार की तरह 24×7 लाइव भाव (रात/छुट्टी में भी)। MCX समय वाला रुका भाव चाहिए तो false करें */
var ALWAYS=true;
var IST=19800000,DAY=864e5,MIN=6e4;
function dst(t){var y=new Date(t).getUTCFullYear();function sun(m,n){var x=new Date(Date.UTC(y,m,1)).getUTCDay();return Date.UTC(y,m,1+(7-x)%7+7*(n-1))}
 return t>=sun(2,2)+7*36e5&&t<sun(10,1)+6*36e5}
function cmin(d0){return dst(d0+12*36e5)?1435:1410}
function wk(w){return w>=1&&w<=5}
function state(t){t=t||Date.now();var i=new Date(t+IST),w=i.getUTCDay(),mn=i.getUTCHours()*60+i.getUTCMinutes(),d0=Date.UTC(i.getUTCFullYear(),i.getUTCMonth(),i.getUTCDate())-IST,cm=cmin(d0);
 if(wk(w)&&mn>=540&&mn<cm)return{open:true,from:d0+540*MIN,close:d0+cm*MIN};
 var d=d0,dw=w;if(!(wk(w)&&mn>=cm)){do{d-=DAY;dw=(dw+6)%7}while(!wk(dw))}
 var n=d0,nw=w;if(!(wk(w)&&mn<540)){do{n+=DAY;nw=(nw+1)%7}while(!wk(nw))}
 return{open:false,from:d+540*MIN,close:d+cmin(d)*MIN,next:n+540*MIN,key:"c"+d}}
function ls(k,v){try{if(v===undefined)return JSON.parse(localStorage.getItem(k)||"null");localStorage.setItem(k,JSON.stringify(v))}catch(e){return null}}
function jg(u){var c=new AbortController(),tm=setTimeout(function(){c.abort()},8000);return fetch(u,{signal:c.signal,cache:"no-store"}).then(function(r){clearTimeout(tm);if(!r.ok)throw 0;return r.json()})}
/* बंद होने के समय का भाव — Coinbase PAXG (सोने से जुड़ा टोकन) के 5 मिनट वाले भाव से, सभी फ़ोन पर एक जैसा */
function closeGold(m,igNow){var s=new Date(m.close-45*MIN).toISOString(),e=new Date(m.close).toISOString();
 return Promise.all([jg("https://api.exchange.coinbase.com/products/PAXG-USD/candles?granularity=300&start="+s+"&end="+e),jg("https://api.coinbase.com/v2/prices/PAXG-USD/spot").then(function(j){return+j.data.amount}).catch(function(){return 0})]).then(function(a){
  var c=(a[0]||[]).filter(function(x){return x[0]*1000<=m.close}).sort(function(x,y){return y[0]-x[0]})[0];if(!c||!(a[1]>0)||!(igNow>0))return 0;
  return igNow*(+c[4])/a[1]}).catch(function(){return 0})}
/* v = अभी का भाव {g,s} (₹/ग्राम, अंतरराष्ट्रीय); sh = ERP से सेव आख़िरी भाव {ig,is,ts} */
function hold(v,sh){var now=Date.now(),m=state(now);v=v||{};
 if(ALWAYS){var o2=ls("skj_msnap")||{};if(v.g>0||v.s>0){ls("skj_msnap",{ig:v.g>0?v.g:o2.ig,is:v.s>0?v.s:o2.is,ts:now});return Promise.resolve({ig:v.g>0?v.g:o2.ig,is:v.s>0?v.s:o2.is,ts:now,open:true})}return Promise.resolve({ig:o2.ig||0,is:o2.is||0,ts:o2.ts||0,open:true})}
 if(m.open){if(v.g>0||v.s>0){var o=ls("skj_msnap")||{};ls("skj_msnap",{ig:v.g>0?v.g:o.ig,is:v.s>0?v.s:o.is,ts:now})}return Promise.resolve({ig:v.g,is:v.s,ts:now,open:true})}
 var fz=ls("skj_mfz");if(fz&&fz.k==m.key&&fz.ig>0&&fz.src=="gh")return Promise.resolve(out(fz));
 /* सबसे पहले: GitHub पर रोज़ रात बनी close.json — हर फ़ोन/ERP पर एक ही भाव */
 return jg((window.SKJ_BASE||"")+"close.json?t="+Math.floor(now/6e4)).catch(function(){return null}).then(function(cj){
  if(cj&&cj.k==m.key&&cj.ig>0){var g={k:m.key,ig:+cj.ig,is:+cj.is||0,ts:+cj.ts||m.close,src:"gh"};ls("skj_mfz",g);return out(g)}
  return local()});
 function local(){
 if(fz&&fz.k==m.key&&fz.ig>0&&!(fz.src=="now"&&sh&&sh.ts>=m.close-20*MIN&&sh.ts<=m.close+5*MIN))return Promise.resolve(out(fz));
 var ok=function(x){return x&&x.ig>0&&x.ts>=m.from&&x.ts<=m.close+5*MIN},near=function(x){return ok(x)&&x.ts>=m.close-20*MIN};
 var cand=[sh,ls("skj_msnap")].filter(ok).sort(function(a,b){return b.ts-a.ts});
 var p=near(sh)?Promise.resolve(0):closeGold(m,v.g);
 return p.then(function(cg){var f;
  if(near(sh))f={ig:sh.ig,is:sh.is||(cand[1]&&cand[1].is)||v.s,ts:sh.ts};
  else if(cg>0)f={ig:cg,is:(cand[0]&&cand[0].is)||v.s,ts:m.close};
  else if(cand[0])f={ig:cand[0].ig,is:cand[0].is||v.s,ts:cand[0].ts};
  else if(v.g>0)f={ig:v.g,is:v.s,ts:now,src:"now"};
  else return{ig:0,is:0,ts:0,open:false,next:m.next};
  f.k=m.key;ls("skj_mfz",f);return out(f)})}
 function out(f){return{ig:f.ig,is:f.is||v.s,ts:f.ts,open:false,next:m.next,close:m.close}}}
function label(r,en){if(ALWAYS)return"";if(!r||r.open!==false)return"";var n=new Date(r.next),tm=new Date(r.next+IST),td=new Date(Date.now()+IST),tom=new Date(Date.now()+IST+DAY),
 day=tm.getUTCDate()==td.getUTCDate()?(en?"today":"आज"):tm.getUTCDate()==tom.getUTCDate()?(en?"tomorrow":"कल"):n.toLocaleDateString(en?"en-IN":"hi-IN",{weekday:"long",timeZone:"Asia/Kolkata"});
 return en?"🔴 Market closed · opens "+day+" 9 AM":"🔴 बाज़ार बंद · "+day+" सुबह 9 बजे खुलेगा"}
/* 24×7 सोना (USD/औंस): gold-api का भाव; वह रुका हो (छुट्टी/शनि-रवि) तो Coinbase PAXG (सोने से जुड़ा, 24×7 चलता) की चाल से आगे बढ़ाएँ।
   एंकर = gold-api के आख़िरी अपडेट के समय का PAXG भाव — हर फ़ोन पर एक जैसा, इसलिए सब जगह एक ही भाव */
function xau(){var now=Date.now();
 return jg("https://api.gold-api.com/price/XAU").catch(function(){return null}).then(function(j){var p=j&&+j.price,ut=j&&Date.parse(j.updatedAt||"");
  var pax=function(){return jg("https://api.coinbase.com/v2/prices/PAXG-USD/spot").then(function(x){return+x.data.amount}).catch(function(){return 0})};
  if(!(p>0))return pax();
  if(!(ut>0)||now-ut<20*MIN)return p;
  var ak="skj_pxa",a=ls(ak);
  var anc=a&&a.ut==ut&&a.px>0?Promise.resolve(a.px):jg("https://api.exchange.coinbase.com/products/PAXG-USD/candles?granularity=60&start="+new Date(ut-10*MIN).toISOString()+"&end="+new Date(ut+MIN).toISOString()).then(function(c){
    var k=(c||[]).filter(function(x){return x[0]*1000<=ut+MIN}).sort(function(x,y){return y[0]-x[0]})[0];var px=k?+k[4]:0;if(px>0)ls(ak,{ut:ut,px:px});return px}).catch(function(){return 0});
  return Promise.all([anc,pax()]).then(function(r){var k=r[0]>0&&r[1]>0?r[1]/r[0]:1;if(k<.9||k>1.1)k=1;return p*k})})}
window.SKJ_MKT={state:state,hold:hold,label:label,xau:xau};
})();
