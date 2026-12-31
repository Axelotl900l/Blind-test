const $=s=>document.querySelector(s),audio=new Audio();
const mix=a=>a.map(v=>[Math.random(),v]).sort((x,y)=>x[0]-y[0]).map(x=>x[1]);
const norm=s=>s.normalize("NFD").replace(/[^a-z0-9]/gi,"").toLowerCase();
const label=s=>{const a=s.split("|");return a[2]||a[0]+" : "+a[1]};
const SH=["▲","◆","●","■"];
let n=0,timer,g;
const conf={cats:["Tubes français"],count:5,base:1000,time:45},PREFIX="blindtest-axl-";
let code="";
const phones=[];
function el(tag,text,cls,f){const e=document.createElement(tag);e.textContent=text==null?"":text;if(cls)e.className=cls;if(f)e.onclick=f;return e}
let phase="setup",q=null,note="";
function lev(a,b){let r=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){const c=[i];for(let j=1;j<=b.length;j++)c[j]=Math.min(c[j-1]+1,r[j]+1,r[j-1]+(a[i-1]!==b[j-1]));r=c}return r[b.length]}
const forms=s=>{const b=s.replace(/\(.*?\)/g,"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();return [b,b.replace(/^(the |le |la |les |l['’])/,"")].map(norm).filter(Boolean)};
function match(typed,entry){const a=entry.split("|");return forms(typed).some(x=>(a[2]?[a[2]]:[a[0],a[1]]).some(t=>forms(t).some(y=>lev(x,y)<=Math.floor(y.length/5))))}
const joined=()=>phones.filter(p=>p.conn.open);
function itunes(term){return new Promise((res,rej)=>{
  const cb="it"+(++n),s=document.createElement("script");
  const end=()=>{s.remove();clearTimeout(t);window[cb]=()=>{}};
  const t=setTimeout(()=>{end();rej()},8000);
  window[cb]=d=>{end();res(d.results.filter(r=>r.previewUrl))};
  s.onerror=()=>{end();rej()};
  s.src="https://itunes.apple.com/search?media=music&entity=song&country=FR&limit=50&callback="+cb+"&term="+encodeURIComponent(term);
  document.body.append(s);
})}


function render(){
  const s=$("#screen");s.replaceChildren();
  if(phase==="setup"){
    s.append(el("h2","Écran principal"),el("p","Code du salon"),el("div",code,"code"),el("p","Les joueurs ouvrent cette même page, choisissent « Rejoindre » et tapent ce code."));
    const c=el("div","","grid cats");
    Object.keys(THEMES).forEach(t=>{const l=el("label"),i=el("input");i.type="checkbox";i.checked=conf.cats.includes(t);i.onchange=()=>{conf.cats=i.checked?[...conf.cats,t]:conf.cats.filter(x=>x!==t)};l.append(i,t);c.append(l)});
    const set=el("div","","grid");
    [["Points maximum","base",[100,500,1000]]].forEach(([t,k,v])=>{const l=el("label",t),x=el("select");v.forEach(o=>x.append(new Option(o,o)));x.value=conf[k];x.onchange=()=>conf[k]=+x.value;l.append(x);set.append(l)});
    const ml=el("label","Mode de réponse"),ms=el("select");ms.append(new Option("Propositions","choix"),new Option("Écrire la réponse","ecrit"));ms.value=conf.mode||"choix";ms.onchange=()=>{conf.mode=ms.value;save("salon",conf)};ml.append(ms);set.append(ml);
    const nl=el("label","Nombre de questions"),ni=el("input");ni.type="number";ni.min=1;ni.inputMode="numeric";ni.value=conf.count;ni.oninput=()=>{conf.count=Math.max(1,Math.floor(+ni.value)||1);};nl.append(ni);set.append(nl);
    const tl=el("label","Temps par question (secondes)"),ts=el("select");[30,45,60,90].forEach(v=>ts.append(new Option(v,v)));ts.value=conf.time;ts.onchange=()=>conf.time=+ts.value;tl.append(ts);set.append(tl);
    s.append(c,set,el("p",note||"Joueurs connectés : "+(joined().map(p=>p.name).join(", ")||"aucun")),el("button","Lancer la partie","main big",start));
  }else if(phase==="load")s.append(el("p","Chargement de l'extrait…"));
  else if(phase==="play"||phase==="reveal"){
    s.append(el("p",q.cat+", extrait "+(g.i+1)+" sur "+g.total));
    if(phase==="play"){const b=el("div","","bar"),f=el("i");f.id="fill";f.style.width=q.left/conf.time*100+"%";b.append(f);s.append(el("div","","disc spin"),b,el("p",joined().filter(p=>p.pick!=null).length+" réponse(s) sur "+joined().length));if(q.blocked)s.append(el("button","Lancer le son","main",play))}
    else s.append(el("h2","C'était "+label(q.s)));
    const a=el("div","","ans");if(conf.mode!=="ecrit"||q.late)q.opts.forEach((o,i)=>a.append(el("div",SH[i]+" "+o,"c"+i+(phase==="reveal"&&o!==label(q.s)?" dim":""))));s.append(a);
    if(phase==="reveal"){rank().forEach((p,i)=>s.append(el("p",(i+1)+". "+p.name+" : "+p.score+" points")));s.append(el("button","Continuer","main",()=>{g.i++;next()}))}
  }else{
    s.append(el("h1","Podium"),...rank().map((p,i)=>el("h2",(i+1)+". "+p.name+" : "+p.score)),el("button","Retour au salon","main",()=>{phase="setup";render()}));
  }
  sync();
}
function sync(){
  phones.forEach(p=>{if(p.conn.open)p.conn.send({phase,mode:conf.mode==="ecrit"&&!(q&&q.late)?"ecrit":"choix",round:g?g.i:0,n:q?q.opts.length:4,done:p.pick!=null,score:p.score,gain:p.gain,name:p.name})});
}
const check=()=>{if(phase==="play"&&joined().length&&joined().every(p=>p.pick!=null))reveal();else render()};
function host(){
  code=String(1000+Math.floor(Math.random()*9000));
  $("#screen").replaceChildren(el("p","Création du salon…"));
  if(!window.Peer)return fail("La connexion n'a pas pu se charger. Vérifie internet et recharge la page.");
  const peer=new Peer(PREFIX+code);
  peer.on("open",render);
  peer.on("disconnected",()=>{if(!peer.destroyed)peer.reconnect()});
  peer.on("error",e=>{if(e.type==="unavailable-id"){peer.destroy();host()}else if(!peer.open)fail("Impossible de créer le salon ("+e.type+").")});
  peer.on("connection",conn=>{
    conn.on("data",m=>{
      let p=phones.find(x=>x.conn===conn);
      if(!p&&typeof m.join==="string"){
        const name=m.join.trim().slice(0,20);
        p=phones.find(x=>x.name===name);
        if(!name||(p&&p.conn.open))return conn.send({error:"Ce pseudo est déjà pris."});
        if(p)p.conn=conn;else phones.push({name,conn,score:0,pick:null,gain:0,left:0});
        return check();
      }
      if(p&&phase==="play"&&p.pick==null&&m.round===g.i&&m.answer!=null){
        const typed=typeof m.answer==="string";
        if(typed?conf.mode!=="ecrit":conf.mode==="ecrit"&&!q.late)return;
        p.pick=typed?m.answer.slice(0,80):m.answer;p.late=!typed&&conf.mode==="ecrit";p.left=q.left;check();
      }
    });
    conn.on("close",()=>check());
  });
  addEventListener("beforeunload",e=>e.preventDefault());
}
function fail(text){$("#screen").replaceChildren(el("p",text),el("button","Retour au menu","main",()=>location.reload()))}
function menu(){
  const box=el("div","","grid");
  box.append(el("button","Créer une partie","main big",host),el("button","Rejoindre une partie","main big",join));
  $("#screen").replaceChildren(el("p","Crée le salon sur le grand écran, rejoins-le depuis ton téléphone."),box);
}
function join(){
  const c=el("input"),n=el("input"),msg=el("p"),box=el("div","","grid");
  c.placeholder="Code du salon";c.inputMode="numeric";c.maxLength=4;n.placeholder="Ton pseudo";n.maxLength=20;
  let peer,last="";
  const go=el("button","Rejoindre","main",()=>{
    if(!c.value.trim()||!n.value.trim())return msg.textContent="Remplis le code et le pseudo.";
    if(!window.Peer)return fail("La connexion n'a pas pu se charger. Recharge la page.");
    msg.textContent="Connexion…";go.disabled=true;
    if(peer)peer.destroy();
    peer=new Peer();
    const stop=t=>{clearTimeout(wait);msg.textContent=t;go.disabled=false};
    const wait=setTimeout(()=>stop("Connexion impossible. Essaie un autre réseau."),15000);
    peer.on("error",e=>stop(e.type==="peer-unavailable"?"Salon introuvable. Vérifie le code.":"Erreur de connexion ("+e.type+")."));
    peer.on("open",()=>{
      const conn=peer.connect(PREFIX+c.value.trim(),{reliable:true});
      conn.on("open",()=>conn.send({join:n.value}));
      conn.on("data",m=>{
        clearTimeout(wait);
        if(m.error)return stop(m.error);
        const key=JSON.stringify(m);if(key!==last){last=key;player(m,conn)}
      });
      conn.on("close",()=>fail("Connexion avec l'écran principal perdue. Reviens avec le même pseudo pour garder tes points."));
    });
  });
  box.append(c,n,go);
  $("#screen").replaceChildren(box,msg,el("button","Retour","",()=>{if(peer)peer.destroy();menu()}));
}
function player(m,conn){
  const d=el("div","","phone");d.append(el("p",m.name+" : "+m.score+" points"));
  const send=v=>{conn.send({answer:v,round:m.round});d.replaceChildren(el("h2","Réponse envoyée"))};
  if(m.phase==="play"&&!m.done&&m.mode==="ecrit"){
    const i=el("input");i.placeholder="Ta réponse";const ok=()=>{if(i.value.trim())send(i.value)};i.onkeydown=e=>{if(e.key==="Enter")ok()};d.append(i,el("button","Envoyer","main",ok));
  }else if(m.phase==="play"&&!m.done){
    const a=el("div","","ans");SH.slice(0,m.n).forEach((x,k)=>a.append(el("button",x,"c"+k,()=>send(k))));d.append(a);
  }else if(m.phase==="play")d.append(el("h2","Réponse envoyée"));
  else if(m.phase==="reveal")d.append(el("h2",m.gain?"Bravo, +"+m.gain:"Raté"));
  else d.append(el("p",m.phase==="end"?"Partie terminée.":"Connecté. Regarde l'écran principal."));
  $("#screen").replaceChildren(d);
}
const rank=()=>joined().sort((a,b)=>b.score-a.score);
function start(){
  if(!joined().length){note="Fais d'abord rejoindre au moins un téléphone.";return render()}
  const queue=mix(conf.cats.flatMap(cat=>THEMES[cat].map(s=>({s,cat}))));
  if(!queue.length){note="Coche au moins une catégorie.";return render()}
  note="";phones.forEach(p=>p.score=0);g={used:new Set(),queue,i:0,total:Math.min(conf.count,queue.length)};next();
}
async function next(){
  clearInterval(timer);audio.pause();
  if(g.i>=g.total){phase="end";return render()}
  phase="load";render();
  const {s,cat}=g.queue[g.i],[artist,title]=s.split("|");
  let hit;
  try{
    if(artist==="*"){
      const l=(await itunes(title+" soundtrack")).filter(r=>norm(r.collectionName||"").includes(norm(title))&&!/karaoke|tribute|cover|lullab|8.?bit|made famous|piano/i.test(r.collectionName+r.trackName+r.artistName)&&!g.used.has(r.previewUrl));
      hit=l[Math.floor(Math.random()*l.length)];
    }else hit=(await itunes(artist+" "+title)).find(r=>norm(r.artistName).includes(norm(artist))&&norm(r.trackName).includes(norm(title)));
  }catch{}
  if(hit)g.used.add(hit.previewUrl);
  if(!hit){g.queue.splice(g.i,1);g.total=Math.min(g.total,g.queue.length);if(!g.queue.length){phase="setup";note="Aucun extrait chargé. Vérifie ta connexion.";return render()}return next()}
  phones.forEach(p=>{p.pick=null;p.gain=0;p.text=""});
  q={s,cat,url:hit.previewUrl,left:conf.time,late:false,opts:mix([label(s),...mix([...new Set(THEMES[cat].map(label))].filter(x=>x!==label(s))).slice(0,3)])};
  phase="play";render();play();
}
function play(){
  audio.src=q.url;audio.loop=true;
  audio.play().then(()=>{q.blocked=false;render();clearInterval(timer);timer=setInterval(()=>{q.left-=.1;const f=$("#fill");if(f)f.style.width=q.left/conf.time*100+"%";if(q.left<=0)return reveal();if(conf.mode==="ecrit"&&!q.late&&q.left<=15){q.late=true;render()}},100)}).catch(()=>{q.blocked=true;render()});
}
function reveal(){
  clearInterval(timer);phase="reveal";
  joined().forEach(p=>{p.gain=p.pick!=null&&(typeof p.pick==="string"?match(p.pick,q.s):q.opts[p.pick]===label(q.s))?Math.round(conf.base*(.5+Math.max(p.left,0)/(2*conf.time))*(p.late?.5:1)):0;p.score+=p.gain});
  render();
}
menu();
