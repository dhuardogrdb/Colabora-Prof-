/* Meus planos no Firebase: texto do plano em usuarios/{uid}/planos, estilo guardado uma vez em usuarios/{uid}/estilos */
const G='https://www.gstatic.com/firebasejs/11.10.0/';
const ler=(k,v)=>{try{return JSON.parse(localStorage.getItem(k))??v}catch(e){return v}};
const gravar=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};

async function liga(){
  const m=await import('./firebase-config.js'),cfg=m.firebaseConfig;
  const [A,C,U,F]=await Promise.all(['app','app-check','auth','firestore'].map(n=>import(G+'firebase-'+n+'.js')));
  let app;try{app=A.getApp()}catch(e){app=A.initializeApp(cfg)}
  const chave=m.recaptchaSiteKey||cfg.recaptchaSiteKey;
  try{if(chave)C.initializeAppCheck(app,{provider:new C.ReCaptchaEnterpriseProvider(chave),isTokenAutoRefreshEnabled:true})}catch(e){}
  const auth=U.getAuth(app);
  await new Promise(ok=>{const off=U.onAuthStateChanged(auth,()=>{ok();setTimeout(()=>off(),0)})});
  const uid=auth.currentUser?auth.currentUser.uid:'';
  gravar('cp_uid',uid);
  return {F,db:F.getFirestore(app),uid};
}
const base=liga();
const ref=(n,col,id)=>n.F.doc(n.db,'usuarios',n.uid,col,id);
const chaveDe=id=>encodeURIComponent(id).slice(0,700);
function hash(s){let h=5381;for(let i=0;i<s.length;i++)h=(h*33^s.charCodeAt(i))>>>0;return h.toString(36)+'-'+s.length}

async function envia(p){
  const n=await base;if(!n.uid||p.uid!==n.uid)return false;
  if(new Blob([p.html]).size>900000)return false;
  const estilo=hash(p.css),marca='cp_estilo_'+n.uid+estilo;
  if(!ler(marca)){await n.F.setDoc(ref(n,'estilos',estilo),{css:p.css});gravar(marca,1)}
  const {css,nuvem,uid,...dados}=p;
  await n.F.setDoc(ref(n,'planos',chaveDe(p.id)),{...dados,estilo,apagado:false,enviado:n.F.serverTimestamp()});
  return true;
}
async function apaga(id){
  const n=await base;if(!n.uid)return;
  const k='cp_apagar_'+n.uid,fila=ler(k,[]);
  if(id&&!fila.includes(id))gravar(k,fila.concat(id));
  for(const x of ler(k,[])){
    await n.F.setDoc(ref(n,'planos',chaveDe(x)),{id:x,apagado:true,enviado:n.F.serverTimestamp()});
    gravar(k,ler(k,[]).filter(y=>y!==x));
  }
}
/* banco(modo,acao) é o IndexedDB da própria página */
async function sincroniza(banco){
  const n=await base;if(!n.uid)return;
  await apaga();
  const k='cp_ultimo_'+n.uid,estilos={};let ultimo=ler(k,0);
  const q=await n.F.getDocsFromServer(n.F.query(n.F.collection(n.db,'usuarios',n.uid,'planos'),n.F.where('enviado','>',n.F.Timestamp.fromMillis(ultimo))));
  for(const d of q.docs){
    const {estilo,apagado,enviado,...p}=d.data();
    const local=await banco('readonly',s=>s.get(p.id));
    if(apagado){if(local)await banco('readwrite',s=>s.delete(p.id))}
    else if(!local||local.salvo<p.salvo){
      if(!(estilo in estilos)){const e=await n.F.getDoc(ref(n,'estilos',estilo));estilos[estilo]=e.exists()?e.data().css:''}
      await banco('readwrite',s=>s.put({...p,css:estilos[estilo],uid:n.uid,nuvem:p.salvo}));
    }
    ultimo=Math.max(ultimo,enviado.toMillis());
  }
  gravar(k,ultimo);
  for(const p of await banco('readonly',s=>s.getAll())){
    if(p.uid===n.uid&&p.nuvem!==p.salvo&&await envia(p))await banco('readwrite',s=>s.put({...p,nuvem:p.salvo}));
  }
}
window.colaboraNuvem={envia,apaga,sincroniza};
