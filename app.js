// ===== Armazenamento em IndexedDB (com cópia em memória) =====
const MEM={};let banco=null;
const falhaGravacao=()=>{document.getElementById('aviso').textContent='Atenção: não foi possível gravar os dados neste navegador. Exporte um backup.'};
function gravar(k,v){if(!banco){try{v===undefined?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){falhaGravacao()}return}
try{const t=banco.transaction('kv','readwrite'),s=t.objectStore('kv');v===undefined?s.delete(k):s.put(v,k);t.onerror=t.onabort=falhaGravacao}catch(e){falhaGravacao()}}
const store=new Proxy(MEM,{set(o,k,v){o[k]=String(v);gravar(k,o[k]);return true},deleteProperty(o,k){delete o[k];gravar(k);return true}});
async function carregar(){try{banco=await new Promise((ok,no)=>{const r=indexedDB.open('mb-simulador',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
await new Promise((ok,no)=>{const c=banco.transaction('kv').objectStore('kv').openCursor();c.onsuccess=()=>{const x=c.result;if(!x)return ok();MEM[x.key]=x.value;x.continue()};c.onerror=()=>no(c.error)});navigator.storage?.persist?.()}catch(e){banco=null}
// migra os dados antigos do localStorage na primeira execução
if(!Object.keys(MEM).length)for(const k of Object.keys(localStorage))if(/^mb/.test(k))store[k]=localStorage.getItem(k)}
function substituir(dados){return new Promise((ok,no)=>{if(!banco){for(const k of Object.keys(localStorage))if(/^mb/.test(k))localStorage.removeItem(k);for(const[k,v]of Object.entries(dados))localStorage.setItem(k,v);return ok()}
const t=banco.transaction('kv','readwrite'),s=t.objectStore('kv');s.clear();for(const[k,v]of Object.entries(dados))s.put(v,k);t.oncomplete=ok;t.onerror=t.onabort=()=>no(t.error)})}

// ===== PWA =====
if('serviceWorker' in navigator&&location.protocol!='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
let convite=null;const botao=document.getElementById('instalar');
addEventListener('beforeinstallprompt',e=>{e.preventDefault();convite=e;botao.hidden=false});
botao.addEventListener('click',async()=>{if(!convite)return;convite.prompt();await convite.userChoice;convite=null;botao.hidden=true});
addEventListener('appinstalled',()=>botao.hidden=true);

async function iniciar(){
await carregar();

const SH=Object.keys(D);
const ld=(k,d,s)=>{try{return JSON.parse((s?sessionStorage:store)[k])??d}catch(e){return d}},sv=(k,v,s)=>{try{(s?sessionStorage:store)[k]=JSON.stringify(v)}catch(e){}};
let users=ld('mbUsers',[]),me=ld('mbMe',null,1),sims=ld('mbSims',[]),logs=ld('mbLog',[]),cur=ld('mbCur',{id:null,nome:'',desc:'',in:{}}),tab='Leia-me',cache={};
// motor de fórmulas
const col=s=>[...s].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0),name=n=>n>26?name((n-1)/26|0)+name((n-1)%26+1):String.fromCharCode(64+n),pos=a=>{const m=a.match(/([A-Z]+)(\d+)/);return[col(m[1]),+m[2]]};
function C(s,a){const k=s+'!'+a;if(k in cur.in&&cur.in[k]!==null)return cur.in[k];if(k in cache)return cache[k];const c=D[s].c[a];if(!c)return null;let v=c.v??null;if(c.f){try{v=c.fn()}catch(e){v='#ERRO'}}return cache[k]=v}
function R(s,a){if(s=='Premissas'&&/^[BC]48:/.test(a))a=a.replace(/\d+$/,47+cats.length);if(s=='Listas'&&a=='A2:D20')a='A2:D200';const[x,y]=a.split(':').map(pos),o=[];for(let r=x[1];r<=y[1];r++)for(let c=x[0];c<=y[0];c++)o.push(C(s,name(c)+r));o.w=y[0]-x[0]+1;return o}
const flat=a=>a.flat(9),nums=a=>flat(a).filter(x=>typeof x=='number'),eq=(a,b)=>String(a??'').toLowerCase()==String(b??'').toLowerCase();
const crit=(v,c)=>{const m=String(c).match(/^(<>|>=|<=|>|<|=)?(.*)$/),o=m[1]||'=',t=m[2],n=t!==''&&!isNaN(t)?+t:null;if(o=='=')return eq(v,t);if(o=='<>')return!eq(v,t);return typeof v=='number'&&{'>':v>n,'<':v<n,'>=':v>=n,'<=':v<=n}[o]};
const F={IF:(c,a,b)=>c()?a():b?b():false,IFERROR:(a,b)=>{try{const v=a();return v==='#ERRO'||Number.isNaN(v)||v===Infinity?b():v}catch(e){return b()}},
AND:(...a)=>flat(a).every(Boolean),OR:(...a)=>flat(a).some(Boolean),NOT:a=>!a,SUM:(...a)=>nums(a).reduce((x,y)=>x+y,0),MIN:(...a)=>nums(a).length?Math.min(...nums(a)):0,MAX:(...a)=>nums(a).length?Math.max(...nums(a)):0,ABS:Math.abs,ROUND:(v,d)=>Math.round(v*10**d)/10**d,
INDEX:(a,i,j)=>{if(i===0)return a.filter((_,k)=>k%a.w==j-1);const v=a[(j||i)-1];if(v===undefined)throw 1;return v},MATCH:(v,a)=>{const i=a.findIndex(x=>x!=null&&eq(x,v));if(i<0)throw 1;return i+1},ISNUMBER:v=>typeof v=='number',COUNT:(...a)=>nums(a).length,COUNTA:(...a)=>flat(a).filter(x=>x!=null&&x!=='').length,
COUNTIF:(a,c)=>a.filter(v=>crit(v,c)).length,SUMIF:(a,c,s=a)=>a.reduce((t,v,i)=>t+(crit(v,c)&&typeof s[i]=='number'?s[i]:0),0),RANK:(v,a,asc)=>{if(typeof v!='number')throw 1;return 1+nums([a]).filter(x=>asc?x<v:x>v).length}};
// formatação
const esc=t=>String(t??'').replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
function fmt(v,t){if(v==null)return'';if(typeof v=='boolean')return v?'Sim':'Não';if(typeof v!='number')return String(v);const f=(n,d,m=0)=>n.toLocaleString('pt-BR',{maximumFractionDigits:d,minimumFractionDigits:m,useGrouping:t!=''||Math.abs(n)>9999});
if(t=='p')return f(v*100,2)+'%';if(t=='m'){const s='R$ '+f(Math.abs(v),2,2);return v<=-.005?'('+s+')':s}return f(v,4)}
// permissões
const ABAS=['Minhas Simulações','Análise de Resultados',...SH,'Conferência NF-e',...['Contas a Pagar','Conciliação','Gerencial','Auditoria Financeira','Cadastros Financeiros']],niveis=t=>t=='Listas'?[['view','Só ver'],['hide','Oculta']]:[['edit','Editar'],['view','Só ver (travada)'],['hide','Oculta']];
const acc=(t,u=me)=>{if(u.role=='admin'||t=='Início')return'edit';let v=(u.acc||{})[t]||(SH.slice(1,5).includes(t)?((u.tabs||[]).includes(t)?'edit':'view'):['Minhas Simulações','Conferência NF-e','Contas a Pagar','Conciliação','Cadastros Financeiros'].includes(t)?'edit':'view');return v=='edit'&&(u.role=='view'||t=='Listas')?'view':v};
const can=(s,a)=>acc(s)=='edit'&&!(me.lock||'').toUpperCase().split(/[,; ]+/).includes((s+'!'+a).toUpperCase());
const log=(op,onde='',de='',para='')=>{logs.unshift([new Date().toLocaleString('pt-BR'),me.n,op,onde,de,para]);logs=logs.slice(0,500);sv('mbLog',logs)};
function options(s,a){const d=D[s].dv[a];if(!d)return;if(d.l)return d.l;if(d.r)return R(d.r[0],d.r[1]);const i=['Bem','Produto','Serviço','Encargo'].indexOf(C(s,d.t));return i<0?[]:R('Listas',`${name(i+1)}2:${name(i+1)}20`).filter(Boolean)}
function cell(s,a){const c=D[s].c[a];if(!c)return'';const v=C(s,a),txt=fmt(v,c.t),k=s+'!'+a;if(!c.e)return esc(txt);if(!can(s,a))return`<input disabled title="Bloqueado para o seu perfil" value="${esc(txt)}">`;const o=options(s,a);
if(o)return`<select data-k="${k}">${[...(o.some(x=>x==v)?[]:[v??'']),...o].map(x=>`<option value="${esc(x)}" ${x==v?'selected':''}>${esc(fmt(x,c.t))}</option>`).join('')}</select>`;
return`<input data-k="${k}" value="${esc(txt)}">`}
const REG=['C','D','E','F','G','H'];
function melhores(){if(C('Comparador','D8'))return[];const v=REG.map(k=>C('Comparador',k+'50')),m=Math.min(...v.filter(x=>typeof x=='number'));return REG.filter((k,i)=>typeof v[i]=='number'&&v[i]-m<.005)}
function credito(){const c=D['Apuração'].c,t=+find('Apuração',/^Qual regime/).replace(/\D/g,''),o=Object.keys(c).filter(a=>a[0]=='B'&&pos(a)[1]>t).map(a=>pos(a)[1]).filter(r=>C('Apuração','C'+r)>0&&typeof C('Apuração','E'+r)=='number');const m=Math.max(...o.map(r=>C('Apuração','E'+r)));return o.filter(r=>C('Apuração','E'+r)>=m-1e-9)}
function cards(s){const k=(l,v,c='')=>`<div class="kpi ${c}">${l}<b class="${typeof v=='number'&&v<0?'neg':''}">${typeof v=='number'?fmt(v,'m'):esc(v)}</b></div>`;let h='';
if(s=='Comparador'){const m=melhores();if(m.length)h=k('★ Melhor opção',m.map(x=>C(s,x+'23')).join(' / '),'top')+k('Menor custo líquido',C(s,m[0]+'50'))+k('Economia vs. a mais cara',C(s,'C58'))}
if(s=='Apuração'){const r=pos(find(s,/^TOTAL de tributos/))[1],a=C(s,'C'+r),b=C(s,'D'+r),q=credito();h=k('Total de tributos – ano escolhido',a)+k('Total de tributos – sistema atual',b)+k('Diferença',a-b)+(q.length?k('★ Regime com mais crédito',q.map(x=>C(s,'B'+x)).join(' / '),'top'):'')}
return h&&`<div class="kpis">${h}</div>`}
function conclusao(cr){const c=D.Comparador.c,m=melhores(),notas=Object.keys(c).filter(a=>a[0]=='B'&&pos(a)[1]>cr&&typeof c[a].v=='string'&&c[a].v.length>60).sort((a,b)=>pos(a)[1]-pos(b)[1]).map(a=>c[a].v);
const item=(l,v,cl='')=>`<div class="ci ${cl}"><small>${l}</small><b>${v}</b></div>`;
return`<div class="cd concl"><h3>Conclusão</h3>${m.length?`<div class="cg">${item(m.length>1?'Melhores opções (empate)':'Melhor opção',m.map(k=>`<span>${esc(C('Comparador',k+'23'))}</span>`).join(''),'win')}${item('Custo líquido',fmt(C('Comparador',m[0]+'50'),'m'))}${item('Economia vs. a mais cara',fmt(C('Comparador','C58'),'m'))}</div>`:`<p>${esc(C('Comparador','C57'))}</p>`}<details><summary>Como ler este resultado</summary><ul>${notas.map(n=>`<li>${esc(n)}</li>`).join('')}</ul></details></div>`}
function sheet(s){const cr=s=='Comparador'?pos(find(s,/^Conclusão/))[1]:0;const best=s=='Comparador'?melhores():[],top=s=='Apuração'?credito():[],start=s=='Apuração'?+find(s,/^Qual regime/).replace(/\D/g,''):0;const c=D[s].c,P=Object.keys(c).map(pos),maxC=Math.max(...P.map(p=>p[0])),minC=Math.min(...P.map(p=>p[0])),rows=[...new Set(P.map(p=>p[1]))].sort((a,b)=>a-b);let h='',last=0;
for(const r of cr?rows.filter(r=>r<cr):rows){if(last&&r>last+1)h+='</table></div><div class="cd"><table>';last=r;const rot=Object.keys(c).filter(a=>pos(a)[1]==r).map(a=>String(c[a].v??'').trim()),has=re=>rot.some(t=>re.test(t));h+=`<tr class="${has(/^(CUSTO LÍQUIDO(?! como)|TOTAL de tributos|TOTAL DA NOTA)/i)?'t3':has(/^(Total de créditos|Melhor opção|Economia|Líquido para a MB)/i)?'t2':has(/^Diferença/i)?'t4':has(/^(TOTAL|Total pago)/i)?'t1':rot.some(t=>t.length<70&&/débito|recolher|^ISS devido|destacad|cobrad/i.test(t))?'deb':rot.some(t=>t.length<70&&/crédito/i.test(t))?'cre':''}">`;for(let i=minC;i<=maxC;i++){const a=name(i)+r,x=c[a];if(!x){h+='<td></td>';continue}const v=C(s,a);let span=1;const long=typeof v=='string'&&v.length>18&&!x.e;if(long||x.h==2)while(i+span<=maxC&&!c[name(i+span)+r])span++;
const n=typeof v=='number';h+=`<td colspan="${span}" class="${s=='Apuração'&&r>=22&&r<=33&&i>=8&&i!=13?'aux ':''}${x.f&&n&&!x.e?'calc ':''}${(r>=23&&best.includes(name(i)))||(r>start&&top.includes(r))?'best':''} ${x.h?'h'+x.h:x.b?'b':''} ${n?'num':long?'tx':''} ${n&&v<=-.005?'neg':''}">${cell(s,a)}</td>`;i+=span-1}}
return`<div class="cd"><table>${h}</table></div>`+(cr?conclusao(cr):'')}
const grid=(h,r)=>`<div class="cd"><table><tr>${h.map(x=>`<td class="h1">${x}`).join('')}${r.map(x=>`<tr>${x.map(y=>`<td>${y}`).join('')}`).join('')}</table></div>`;
const find=(s,re)=>Object.keys(D[s].c).find(a=>re.test(D[s].c[a].v));
function inicio(){const r=find('Apuração',/^TOTAL de tributos/),n=r&&pos(r)[1];
return`<div class="cd"><h3>Visão geral</h3><p>Simulações salvas: <b>${sims.length}</b> · Usuários ativos: <b>${users.filter(u=>!u.off).length}</b></p>${SH.filter(s=>acc(s)!='hide').map(s=>`<button data-go="${s}">${s}</button>`).join('')}</div>`+(sims.length&&acc('Comparador')!='hide'&&acc('Apuração')!='hide'?`<div class="cd"><h3>Resultados da simulação aberta</h3><p>Comparador: ${esc(C('Comparador','C57'))}</p><p>Apuração – total de tributos no ano escolhido: ${fmt(C('Apuração','C'+n),'m')}</p></div>`:'<div class="cd">Nenhuma simulação salva. Preencha as abas e clique em “Salvar” para começar.</div>')
+(me.role=='admin'&&logs.length?'<div class="cd"><button class="danger" data-act="limpar">🗑 Apagar todo o histórico</button></div>':'')+grid(['Últimas alterações','Usuário','Operação','Campo'],logs.slice(0,5).map(l=>l.slice(0,4).map(esc)))}
const fld=(id,l,t='text',v='')=>`<label>${l} <input id="${id}" type="${t}" value="${esc(v)}"></label> `;
const TIPOS=['Comparação de fornecedores','Análise de compras','Apuração mensal','Formação de preço','Análise geral'],DEST=['Comparador','Apuração','Apuração','Preço de Venda','Comparador'];
let novo=false,arq=false;
const agora=()=>new Date().toLocaleString('pt-BR'),code=x=>'SIM-'+String(x.id).slice(-6),opts=(a,v)=>a.map(x=>`<option ${x==v?'selected':''}>${x}</option>`).join('');
const atual=()=>sims.find(x=>x.id==cur.id),cria=()=>acc('Minhas Simulações')=='edit',manda=x=>cria()&&(me.role=='admin'||x.user==me.n);
function abrir(x,t){cur={id:x.id,nome:x.nome,desc:x.desc,in:{...(x.draft||x.in)}};tab=t||DEST[TIPOS.indexOf(x.tipo)]||'Comparador'}
function minhas(){if(novo)return`<div class="cd"><h3>Nova simulação</h3><div class="form"><label class="full">Nome da simulação *<input id="nn"></label><label class="full">Descrição (opcional)<input id="nd"></label><label>Ano de referência *<select id="ny">${opts([2026,2027,2028,2029,2030,2031,2032,2033],2027)}</select></label><label>Tipo de análise *<select id="nt">${opts(TIPOS)}</select></label><label>Começar<select id="nb"><option value="">Do zero</option>${sims.map(x=>`<option value="${x.id}">Duplicar: ${esc(x.nome)}</option>`).join('')}</select></label><label>Responsável<input value="${esc(me.n)}" disabled></label></div><p><button class="pri" data-act="criar">Criar simulação</button><button data-act="cancelar">Cancelar</button> <span id="msg"></span></p></div>`;
const L=sims.filter(x=>!!x.arq==arq);
return`<div class="cd">${cria()?'<button class="pri" data-act="nova">+ NOVA SIMULAÇÃO</button>':''}<button data-act="arq">${arq?'Ver ativas':'Ver arquivadas'}</button></div>`+(L.length?grid(['Nome','Código','Tipo de análise','Ano','Criada','Atualizada','Responsável','Status','Ações'],L.map(x=>{const b=(a,l)=>`<button data-act="${a}" data-id="${x.id}">${l}</button>`,m=manda(x);
return[esc(x.nome),code(x),x.tipo||'Análise geral',x.ano,x.criada,x.atual,esc(x.user),x.arq?'Arquivada':m?`<select data-st="${x.id}">${opts(['Em andamento','Salva','Concluída'],x.status||'Salva')}</select>`:x.status||'Salva',b('abrir','Abrir')+(m?b('editar','Editar'):'')+(cria()?b('dup','Duplicar'):'')+(m?b('arquivar',x.arq?'Reativar':'Arquivar')+b('excluir','Excluir'):'')+b('exp','Exportar')]})):'<div class="cd">Nenhuma simulação.</div>')}
function faixa(){const x=atual();return`<div class="cd noprint"><button data-go="Minhas Simulações">← Minhas Simulações</button> <b>${esc(x?x.nome:'Sem simulação')}</b> · Ano ${C('Apuração','C5')} (apuração) · ${esc(x?x.user:me.n)} · <b>${!x?'○ Não salva (rascunho local)':x.draft?'● Alterações não salvas (rascunho guardado)':'✓ Salva'}</b> ${cria()&&(!x||manda(x))?'<button id="save">Salvar</button><button data-act="undo">Descartar alterações</button>':''}<button data-act="xls">Exportar Excel</button>${location.protocol=='file:'?'<button onclick="print()">Imprimir / PDF</button>':''}</div>`}
function analise(){const rows=[];for(let r=23;r<=32;r++){const g=k=>C('Apuração',k+r),n=k=>+g(k)||0;if(n('F'))rows.push({d:g('B')||'Sem descrição',c:g('C'),t:g('D'),r:g('E'),v:n('F'),cr:n('J')+n('K')+n('L'),l:n('M')})}
if(!rows.length)return'<div class="cd">Sem compras lançadas na Apuração.</div>';const sum=k=>rows.reduce((t,x)=>t+x[k],0),k=(l,v)=>`<div class="kpi">${l}<b>${v}</b></div>`;
const bars=(t,key)=>{const o={};rows.forEach(x=>o[x[key]]=(o[x[key]]||0)+x[UI.metrica]);const a=Object.entries(o).sort((a,b)=>b[1]-a[1]);return`<div class="cd"><h3>${({v:'Compras',cr:'Créditos',l:'Custo líquido'})[UI.metrica]} por ${t}</h3>${a.map(([n,v])=>`<div class="bar" title="${esc(n)}: ${fmt(v,'m')}" style="--c:var(--${({v:'blue',cr:'green',l:'purple'})[UI.metrica]})"><span>${esc(n)}</span><span><i style="width:${a[0][1]?v/a[0][1]*100:0}%"></i></span><span>${fmt(v,'m')}</span></div>`).join('')}</div>`};
return`<div class="kpis">${k('Valor total das compras',fmt(sum('v'),'m'))}${k('Total de créditos tributários',fmt(sum('cr'),'m'))}${k('Custo líquido total',fmt(sum('l'),'m'))}${k('Crédito sobre compras',fmt(sum('v')?sum('cr')/sum('v'):0,'p'))}</div>`+cards('Comparador')+`<div class="cd noprint">Gráficos por: ${[['v','Valor'],['cr','Crédito'],['l','Custo líquido']].map(([k,l])=>`<button data-m="${k}" class="${UI.metrica==k?'on':''}">${l}</button>`).join('')}</div>`+bars('categoria','c')+bars('regime do fornecedor','r')+bars('tipo','t')
+grid(['Item comprado','Regime','Valor','Créditos','Custo líquido','Crédito / valor'],[...rows].sort((a,b)=>b.cr/b.v-a.cr/a.v).map(x=>[esc(x.d),esc(x.r),fmt(x.v,'m'),fmt(x.cr,'m'),fmt(x.l,'m'),fmt(x.v?x.cr/x.v:0,'p')]))}
const TP=['Bem','Produto','Serviço','Encargo'],pc0=k=>D.Premissas.c[k]?.v;
const base=Array.from({length:19},(_,i)=>({o:pc0('B'+(48+i)),n:pc0('B'+(48+i)),p:pc0('C'+(48+i)),t:pc0('D'+(48+i)),h:D.Premissas.c['H'+(48+i)]}));
const modelo=['B48','C48','D48'].map(k=>({...D.Premissas.c[k]})),padrao=['Comparador!C8',...Array.from({length:10},(_,i)=>'Apuração!C'+(23+i))].map(k=>{const[t,a]=k.split('!');return[D[t].c[a],D[t].c[a]?.v]});
let cats=ld('mbCats',null)||base.map(({h,...x})=>x),ultima=66;
function aplicar(){const P=D.Premissas.c,L=D.Listas.c,fim=47+cats.length;
for(let r=48;r<=Math.max(ultima,fim);r++)for(const k of 'BCDH')delete P[k+r];
cats.forEach((x,i)=>{const r=48+i;['n','p','t'].forEach((f,j)=>P['BCD'[j]+r]={...modelo[j],v:x[f]});const b=base.find(b=>b.o&&b.o==x.o);if(b&&b.h)P['H'+r]=b.h});ultima=fim;
for(const a in L)if(pos(a)[1]>1)delete L[a];TP.forEach((t,j)=>cats.filter(x=>x.t==t).forEach((x,i)=>L[name(j+1)+(i+2)]={v:x.n,t:''}));
for(const S of Object.values(D))for(const c of Object.values(S.c))if(c.f)c.f=c.f.replace(/"([BC])48:[BC]\d+"/g,(m,k)=>`"${k}48:${k}${fim}"`).replace(/"A2:D\d+"/g,'"A2:D200"');
for(const[c,v]of padrao)if(c)c.v=(cats.find(x=>x.o==v)||{}).n||v;cache={}}
const FN=criarFN(C,R,F);
for(const S of Object.values(D))for(const c of Object.values(S.c))if(c.f)c.fn=FN.get(c.f);
aplicar();
const salvaCats=()=>{sv('mbCats',cats);aplicar()};
function gerirListas(){return grid(['Categoria','Tipo','% de crédito','Ação'],cats.map((x,i)=>[`<input style="min-width:340px" data-cat="${i}" data-f="n" value="${esc(x.n)}">`,`<select data-cat="${i}" data-f="t">${opts(TP,x.t)}</select>`,`<input data-cat="${i}" data-f="p" value="${fmt(x.p,'p')}">`,x.o?'Original da planilha':`<button data-dc="${i}">Excluir</button>`]))+`<div class="cd form"><label>Nova categoria<input id="cn"></label><label>Tipo<select id="ct">${opts(TP)}</select></label><label>% de crédito<input id="cp" value="100%"></label><label>&nbsp;<button data-act="addcat">+ Adicionar categoria</button></label><span id="msg"></span></div>`}
const num=t=>{const n=Number(t.replace(/[%\s]/g,'').replace(',','.'));return n>=0&&n<=100?n/100:null};
const roles={admin:'Administrador',edit:'Editor',view:'Visualizador'};
function usuarios(){return grid(['Usuário','Perfil',...ABAS,'Células bloqueadas','Ações'],users.map((u,i)=>[esc(u.n),`<select data-u="${i}" data-p="role">${Object.entries(roles).map(([k,v])=>`<option value="${k}" ${u.role==k?'selected':''}>${v}</option>`).join('')}</select>`,...ABAS.map(t=>u.role=='admin'?'Total':`<select style="min-width:120px" data-u="${i}" data-acc="${t}">${niveis(t).map(([k,v])=>`<option value="${k}" ${acc(t,u)==k?'selected':''}>${v}</option>`).join('')}</select>`),`<input data-u="${i}" data-p="lock" value="${esc(u.lock||'')}">`,u.n==me.n?'(você)':`<button data-off="${i}">${u.off?'Ativar':'Desativar'}</button><button data-pw="${i}">Redefinir senha</button><button data-ru="${i}">Excluir</button>`]))+`<div class="cd">${fld('u','Usuário')}${fld('s','Senha (mín. 6)','password')}<button id="add">Criar usuário</button> <span id="msg"></span><p>Depois de criar, escolha o que a pessoa pode fazer em cada aba. “Redefinir senha” usa a senha digitada acima.</p></div>`}
const historico=()=>`<div class="cd"><button class="danger" data-act="limpar">🗑 Apagar todo o histórico</button></div>`+grid(['Data e hora','Usuário','Operação','Campo','Antes','Depois','Ação'],logs.map((l,i)=>[...l.map(esc),`<button data-dl="${i}">Apagar</button>`]));
const UI={claro:false,compacta:false,metrica:'v',...ld('mbUI',{})};
const tema=()=>document.documentElement?.classList.toggle('light',UI.claro);
function extras(t){let h='';
if(['Listas','Premissas','Minhas Simulações'].includes(t))h+='<div class="cd noprint"><input type="search" id="busca" placeholder="Filtrar categorias ou simulações" aria-label="Filtrar"></div>';
if(t=='Premissas')h+='<div class="cd alert">⚠ Premissas a validar: IBS de referência é estimativa; ICMS e ISS são médias; 2029–2033 são premissas de trabalho.</div>';
if(t=='Apuração'){const z=[];for(let r=23;r<=32;r++)if(+C(t,'F'+r)&&!+C(t,'H'+r))z.push(esc(C(t,'B'+r)||'linha '+r));if(z.length)h+=`<div class="cd alert">⚠ Compras com crédito zerado: ${z.join(', ')}</div>`;
h+=`<div class="cd noprint"><button id="compacta">${UI.compacta?'Expandir':'Recolher'} colunas da tabela de compras</button>${acc(t)=='edit'?' <label>Importar NF-e (XML) <input type="file" id="xml" accept=".xml"></label> <span id="xmsg" role="status"></span>':''}</div>`}
return h}
async function nfe(f){const alert=m=>{const e=document.getElementById('xmsg');if(e)e.textContent=m};const x=new DOMParser().parseFromString(await f.text(),'text/xml'),g=(t,p=x)=>p.getElementsByTagName(t)[0]?.textContent||'';if(x.getElementsByTagName('parsererror').length)return alert('XML corrompido.');
const tot=x.getElementsByTagName('ICMSTot')[0],v=tot?+g('vNF',tot):0;if(!v)return alert('Este XML não parece ser uma NF-e de produtos.');
let r=23;while(r<=32&&+C('Apuração','F'+r))r++;if(r>32)return alert('As 10 linhas de compras estão ocupadas.');
const em=x.getElementsByTagName('emit')[0],crt=g('CRT',em),desc=(g('xNome',em)+' – NF '+g('nNF')).slice(0,80);
const reg=D.Premissas.c[crt=='4'?'B32':crt=='3'?'B36':'B33'].v,out=cats.find(c=>c.t=='Produto'&&/^Outros/.test(c.n));
const novos={B:desc,C:out?.n,D:'Produto',E:reg,F:v,G:0};
if(Object.keys(novos).some(k=>!can('Apuração',k+r)))return alert('Seu perfil não permite preencher esta linha.');
if(!confirm(`Preencher a linha ${r-22}?\n${desc}\n${fmt(v,'m')}\nRevise categoria e regime (sugeridos: ${reg}).`))return;
for(const k in novos)if(novos[k]!==undefined)cur.in['Apuração!'+k+r]=novos[k];
const y=atual();if(y&&manda(y))y.draft={...cur.in};log('Importou NF-e','Apuração linha '+(r-22),'',desc);keep();draw()}
// ===== Financeiro: contas a pagar =====
const FIN=['Contas a Pagar','Conciliação','Gerencial','Auditoria Financeira','Cadastros Financeiros'];
let CP={tit:[],ext:[],cc:['Administrativo','Frota','Coleta','Aterro','Manutenção'],cls:['Combustível','Peças e manutenção','Serviços de terceiros','Aluguéis e utilidades','Folha','Impostos e taxas','Outros'],...ld('mbCP',{})},cpMsg='',cpF='';
const cpSalva=()=>{try{store.mbCP=JSON.stringify(CP)}catch(e){cpMsg='Armazenamento cheio: os dados não foram salvos.'}};
const hoje=()=>new Date().toLocaleDateString('sv'),br=d=>d?d.split('-').reverse().join('/'):'–',dias=(a,b)=>Math.round((new Date(a)-new Date(b))/864e5),R$=v=>fmt(v,'m'),uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const sit=t=>t.pago?'Pago':!t.venc?'Sem vencimento':t.venc<hoje()?'Vencido':'Em aberto';
const num_=s=>numeroBR(s);const sel_=(attr,l,v,vazio='—')=>`<select ${attr}><option value="">${vazio}</option>${[...new Set([...l,...(v?[v]:[])])].map(o=>`<option ${o==v?'selected':''}>${esc(o)}</option>`).join('')}</select>`;
const kp=(l,v,c='')=>`<div class="kpi ${c}">${l}<b>${v}</b></div>`,arq_=(id,l,ac)=>`<label>${l} <input type="file" id="${id}" accept="${ac}" multiple></label>`;
function cpXML(txt,nome){const n=lerXML(txt,nome);if(n.falha)return n.falha;if(n.chave&&CP.tit.some(t=>t.chave==n.chave))return'Nota já importada';
const x=new DOMParser().parseFromString(txt,'text/xml'),dups=[...x.getElementsByTagNameNS('*','dup')].map(d=>({v:+d.getElementsByTagNameNS('*','vDup')[0]?.textContent||0,venc:d.getElementsByTagNameNS('*','dVenc')[0]?.textContent||''})),l=dups.length?dups:[{v:+n.vNF,venc:''}],conf=conferir(n).st;
l.forEach((d,i)=>CP.tit.push({id:uid(),forn:n.emitNome,cnpj:n.emitCNPJ,doc:n.numero,parc:`${i+1}/${l.length}`,emissao:n.data,venc:d.venc,valor:d.v,total:+n.vNF,cc:'',cls:'',chave:n.chave,conf,pago:''}))}
async function cpImportar(files){let ok=0;const f_=[];for(const f of files){let e;try{e=cpXML(await f.text(),f.name)}catch(x){e='Falha de leitura'}e?f_.push(`${f.name}: ${e}`):ok++}cpMsg=`${ok} nota(s) importada(s). ${f_.join(' | ')}`;log('Importou notas no Contas a Pagar','',String(files.length),ok+' ok');cpSalva();draw()}
function extrato(txt){const out=[];if(/<STMTTRN>/i.test(txt))for(const b of txt.split(/<STMTTRN>/i).slice(1)){const g=t=>(b.match(new RegExp('<'+t+'>([^<\\r\\n]*)','i'))||[])[1]?.trim()||'',d=g('DTPOSTED');out.push({data:`${d.slice(0,4)}-${d.slice(4,6)}-${d.slice(6,8)}`,desc:g('MEMO'),v:+g('TRNAMT').replace(',','.'),ref:g('FITID')})}
else for(const l of txt.split(/\r?\n/)){const c=l.split(';'),m=c[0]?.match(/(\d{2})\/(\d{2})\/(\d{4})/);if(m&&c.length>2)out.push({data:`${m[3]}-${m[2]}-${m[1]}`,desc:c[1],v:num_(c[2]),ref:''})}
const neg=out.some(o=>o.v<0);return out.filter(o=>o.v&&(!neg||o.v<0)).map(o=>({...o,v:Math.abs(o.v),tit:''}))}
async function cpExtrato(files){let q=0;for(const f of files)for(const l of extrato(await f.text())){if(CP.ext.some(e=>e.data==l.data&&e.v==l.v&&e.desc==l.desc&&e.ref==l.ref))continue;CP.ext.push({id:uid(),...l});q++}cpMsg=`${q} lançamento(s) novo(s) no extrato.`;cpSalva();draw()}
const conciliado=t=>CP.ext.some(e=>e.tit==t.id);
const candidatos=e=>CP.tit.filter(t=>!conciliado(t)&&Math.abs(t.valor-e.v)<.005);
const sugestao=e=>{const c=candidatos(e).filter(t=>(t.pago||t.venc)&&Math.abs(dias(e.data,t.pago||t.venc))<=5);return c.length==1?c[0]:null};
function concilia(e,t){e.tit=t.id;e.baixou=!t.pago;if(!t.pago)t.pago=e.data}
function achados(){const a=[],add=(s,m,t)=>a.push([s,m,t?`${t.forn} · NF ${t.doc} (${t.parc})`:'',t?t.valor:0]),vistos={};
for(const t of CP.tit){const k=[t.cnpj||t.forn,t.doc,t.parc,t.valor].join('|');if(t.doc&&vistos[k])add('Alta','Possível pagamento em duplicidade',t);vistos[k]=1;
if(sit(t)=='Vencido')add('Alta','Título vencido em aberto',t);if(!t.venc&&!t.pago)add('Média','Sem vencimento informado',t);if(!t.cc||!t.cls)add('Média','Sem centro de custo ou classificação',t);if(!t.chave)add('Média','Título sem nota fiscal vinculada',t);if(t.pago&&!conciliado(t))add('Média','Pago sem conciliação bancária',t);if(t.conf&&t.conf!='CORRETA')add(t.conf=='ERRO'?'Alta':'Baixa',`Nota com conferência ${t.conf}`,t)}
const g={};CP.tit.filter(t=>t.chave).forEach(t=>(g[t.chave]??=[]).push(t));for(const l of Object.values(g))if(Math.abs(l.reduce((s,t)=>s+t.valor,0)-l[0].total)>.011)add('Alta','Soma das parcelas difere do total da nota',l[0]);
for(const e of CP.ext)if(!e.tit)a.push(['Média','Saída no extrato sem título',`${br(e.data)} · ${e.desc}`,e.v]);return a.sort((x,y)=>['Alta','Média','Baixa'].indexOf(x[0])-['Alta','Média','Baixa'].indexOf(y[0]))}
function barras(tit,pares){const m=Math.max(...pares.map(p=>p[1]),0);return`<div class="cd"><h3>${tit}</h3>${pares.map(([n,v])=>`<div class="bar" style="--c:var(--blue)"><span>${esc(n)}</span><span><i style="width:${m?v/m*100:0}%"></i></span><span>${R$(v)}</span></div>`).join('')||'Sem dados.'}</div>`}
const agrupa=(l,f)=>{const o={};l.forEach(t=>{const k=f(t)||'Não informado';o[k]=(o[k]||0)+t.valor});return Object.entries(o)};
const FINSUB={'Contas a Pagar':'Lançamentos, vencimentos e baixas','Conciliação':'Extrato bancário × títulos','Gerencial':'Vencimentos, fluxo previsto e custos','Auditoria Financeira':'Pendências e possíveis duplicidades','Cadastros Financeiros':'Centros de custo e classificações'};
const cabFin=()=>`<div class="cab"><small>Financeiro</small><h2>${tab}</h2><span>${FINSUB[tab]}</span></div>`;
function financeiro(){const ed=acc(tab)=='edit',soma=l=>l.reduce((s,t)=>s+t.valor,0),ab=CP.tit.filter(t=>!t.pago),msg=`<p id="cpmsg" role="status">${esc(cpMsg)}</p>`,dis=ed?'':'disabled';
if(tab=='Contas a Pagar'){const L=CP.tit.filter(t=>!cpF||sit(t)==cpF).sort((a,b)=>(a.venc||'9').localeCompare(b.venc||'9'));
return`<div class="kpis">${kp('Em aberto',R$(soma(ab)))}${kp('Vencido',R$(soma(ab.filter(t=>sit(t)=='Vencido'))))}${kp('Vence em 7 dias',R$(soma(ab.filter(t=>t.venc&&dias(t.venc,hoje())>=0&&dias(t.venc,hoje())<=7))))}${kp('Pago no mês',R$(soma(CP.tit.filter(t=>t.pago.startsWith(hoje().slice(0,7))))),'top')}</div>`
+(ed?`<div class="cd noprint">${arq_('cpxml','Importar NF-e / NFS-e (XML)','.xml')}</div><div class="cd form noprint"><label>Fornecedor<input id="tf"></label><label>Documento<input id="td"></label><label>Vencimento<input type="date" id="tv"></label><label>Valor (R$)<input id="tval"></label><label>Parcelas mensais<input id="tp" type="number" min="1" value="1"></label><label>&nbsp;<button class="pri" data-cp="novo">+ Lançar título</button></label></div>`:'')+msg
+`<div class="cd noprint">${['','Em aberto','Vencido','Sem vencimento','Pago'].map(s=>`<button data-cp="filtro" data-v="${s}" class="${cpF==s?'on':''}">${s||'Todos'}</button>`).join('')}<button data-cp="csv">Exportar CSV</button></div>`
+grid(['Fornecedor','NF / parcela','Vencimento','Valor','Centro de custo','Classificação','Situação','Ações'],L.map(t=>{const c=`data-id="${t.id}" ${dis}`;return[esc(t.forn),esc(`${t.doc} · ${t.parc}`),`<input type="date" data-cpc="venc" ${c} value="${esc(t.venc)}">`,R$(t.valor),sel_(`data-cpc="cc" ${c}`,CP.cc,t.cc),sel_(`data-cpc="cls" ${c}`,CP.cls,t.cls),`<b style="color:var(--${t.pago?'green':sit(t)=='Vencido'?'pink':'orange'})">${sit(t)}</b>${t.pago?'<br>'+br(t.pago):''}`,ed?`<button data-cp="${t.pago?'estorno':'baixa'}" data-id="${t.id}">${t.pago?'Estornar':'Baixar'}</button><button class="danger" data-cp="del" data-id="${t.id}">Excluir</button>`:'']}))}
if(tab=='Conciliação'){const sem=CP.ext.filter(e=>!e.tit);return`<div class="kpis">${kp('Lançamentos',CP.ext.length)}${kp('Conciliados',CP.ext.length-sem.length,'top')}${kp('Pendentes',sem.length)}${kp('Valor pendente',R$(sem.reduce((s,e)=>s+e.v,0)))}</div>`+(ed?`<div class="cd noprint">${arq_('cpofx','Importar extrato (OFX ou CSV: data;descrição;valor)','.ofx,.csv,.txt')} <button class="pri" data-cp="auto">Conciliar sugeridos</button></div>`:'')+msg
+grid(['Data','Histórico','Valor','Título',''],CP.ext.map(e=>{const t=CP.tit.find(t=>t.id==e.tit),s=!t&&sugestao(e);return[br(e.data),esc(e.desc),R$(e.v),t?esc(`${t.forn} · NF ${t.doc} (${t.parc})`):`<select data-cpc="vinc" data-id="${e.id}" ${dis}><option value="">${s?'Sugestão: '+esc(s.forn)+' · NF '+esc(s.doc):'Escolher título de mesmo valor'}</option>${candidatos(e).map(t=>`<option value="${t.id}">${esc(t.forn)} · NF ${esc(t.doc)} (${t.parc}) · ${br(t.venc)}</option>`).join('')}</select>`,t&&ed?`<button data-cp="desfaz" data-id="${e.id}">Desfazer</button>`:'']}))}
if(tab=='Gerencial'){const fx=t=>{if(!t.venc)return'Sem vencimento';const d=dias(hoje(),t.venc);return d<=0?'A vencer':d<=30?'Vencido até 30 dias':d<=60?'Vencido 31–60 dias':'Vencido há mais de 60 dias'};
return`<div class="kpis">${kp('Total lançado',R$(soma(CP.tit)))}${kp('Total pago',R$(soma(CP.tit.filter(t=>t.pago))),'top')}${kp('Em aberto',R$(soma(ab)))}</div>`+barras('Vencimentos em aberto',agrupa(ab,fx))+barras('Fluxo previsto por mês',agrupa(ab,t=>t.venc.slice(0,7).split('-').reverse().join('/')))+barras('Por centro de custo',agrupa(CP.tit,t=>t.cc))+barras('Por classificação',agrupa(CP.tit,t=>t.cls))+barras('Maiores fornecedores',agrupa(CP.tit,t=>t.forn).sort((a,b)=>b[1]-a[1]).slice(0,10))}
if(tab=='Auditoria Financeira'){const a=achados();return`<div class="kpis">${['Alta','Média','Baixa'].map(s=>kp('Severidade '+s,a.filter(x=>x[0]==s).length)).join('')}</div><div class="cd noprint"><button data-cp="csvaud">Exportar auditoria (CSV)</button></div>`+grid(['Severidade','Achado','Referência','Valor'],a.map(x=>[`<b style="color:var(--${{Alta:'pink',Média:'orange',Baixa:'blue'}[x[0]]})">${x[0]}</b>`,x[1],esc(x[2]),R$(x[3])]))}
return msg+[['cc','Centros de custo'],['cls','Classificações']].map(([k,l])=>`<div class="cd"><h3>${l}</h3>${CP[k].map((n,i)=>`<span class="badge">${esc(n)} ${ed?`<button data-cp="rm" data-v="${k}" data-id="${i}" aria-label="Excluir">×</button>`:''}</span> `).join('')}${ed?`<p><input id="n_${k}"> <button data-cp="add" data-v="${k}">Adicionar</button></p>`:''}</div>`).join('')}
function baixaCSV(nome,rows){const q=v=>{let s=typeof v=='number'?v.toFixed(2).replace('.',','):String(v??'');if(typeof v!='number'&&/^[=+\-@\t\r]/.test(s))s="'"+s;return'"'+s.replace(/"/g,'""')+'"'};const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(q).join(';')).join('\n')],{type:'text/csv'}));a.download=nome;a.click()}
function cliqueCP(b){const{cp:a,id,v}=b.dataset,t=CP.tit.find(t=>t.id==id);
if(a=='filtro'){cpF=v;return draw()}if(a=='csv')return baixaCSV('contas-a-pagar.csv',[['Fornecedor','CNPJ','NF','Parcela','Emissão','Vencimento','Pagamento','Valor','Centro de custo','Classificação','Situação','Chave'],...CP.tit.map(t=>[t.forn,t.cnpj,t.doc,t.parc,br(t.emissao),br(t.venc),br(t.pago),t.valor,t.cc,t.cls,sit(t),t.chave])]);
if(a=='csvaud')return baixaCSV('auditoria-financeira.csv',[['Severidade','Achado','Referência','Valor'],...achados()]);if(acc(tab)!='edit')return;cpMsg='';
if(a=='novo'){const g=i=>document.getElementById(i).value.trim(),f=g('tf'),val=num_(g('tval')),venc=g('tv'),n=Math.min(120,Math.max(1,+g('tp')||1));if(!f||!(val>0)||!venc){cpMsg='Informe fornecedor, vencimento e um valor maior que zero.';return draw()}
const cents=Math.round(val*100),base=Math.floor(cents/n);for(let i=0;i<n;i++){const d=new Date(venc+'T12:00'),dia=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+i);d.setDate(Math.min(dia,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));CP.tit.push({id:uid(),forn:f,cnpj:'',doc:g('td'),parc:`${i+1}/${n}`,emissao:hoje(),venc:d.toLocaleDateString('sv'),valor:(i==n-1?cents-base*(n-1):base)/100,total:val,cc:'',cls:'',chave:'',pago:''})}log('Lançou título',f,'',R$(val))}
if(a=='baixa'){t.pago=hoje();log('Baixou título',t.forn,'',R$(t.valor))}
if(a=='estorno'){t.pago='';CP.ext.forEach(e=>{if(e.tit==id)e.tit=''});log('Estornou pagamento',t.forn,R$(t.valor))}
if(a=='del'){if(armed!==b){armed=b;b.textContent='Confirmar?';return}CP.tit=CP.tit.filter(x=>x!=t);CP.ext.forEach(e=>{if(e.tit==id)e.tit=''});log('Excluiu título',t.forn,R$(t.valor))}
if(a=='auto'){let q=0;for(const e of CP.ext.filter(e=>!e.tit)){const s=sugestao(e);if(s){concilia(e,s);q++}}cpMsg=q+' lançamento(s) conciliado(s).';log('Conciliação automática','','',String(q))}
if(a=='desfaz'){const e=CP.ext.find(e=>e.id==id),t=CP.tit.find(t=>t.id==e.tit);if(t&&e.baixou)t.pago='';e.tit='';log('Desfez conciliação',e.desc)}
if(a=='add'){const n=document.getElementById('n_'+v).value.trim();if(n&&!CP[v].includes(n))CP[v].push(n)}
if(a=='rm'){const n=CP[v][id];if(CP.tit.some(t=>t[v]==n))cpMsg='Em uso por um título; não pode ser excluído.';else CP[v].splice(id,1)}
cpSalva();keep();draw()}
function mudaCP(el){if(el.id=='cpxml')return cpImportar([...el.files]);if(el.id=='cpofx')return cpExtrato([...el.files]);if(acc(tab)!='edit')return;const{cpc:c,id}=el.dataset;
if(c=='vinc'){const e=CP.ext.find(e=>e.id==id),t=CP.tit.find(t=>t.id==el.value);if(e&&t){concilia(e,t);log('Conciliou',t.forn,'',R$(t.valor))}}else{const t=CP.tit.find(t=>t.id==id);log('Alterou título',t.forn,t[c],el.value);t[c]=el.value}cpSalva();keep();setTimeout(draw)}

// ===== Números: aceita vírgula ou ponto =====
function numeroBR(s,pct){s=String(s).replace(/[R$\s%]/g,'');const v=s.lastIndexOf(','),p=s.lastIndexOf('.');
if(v>=0&&p>=0)s=v>p?s.replace(/\./g,'').replace(',','.'):s.replace(/,/g,'');else if(v>=0)s=s.replace(',','.');else if(!pct&&/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(s))s=s.replace(/\./g,'');return s===''?NaN:Number(s)}
document.addEventListener('focusout',e=>{const el=e.target;if(el.id!='tval'&&el.id!='cp')return;const n=numeroBR(el.value,el.id=='cp');if(!isNaN(n))el.value=el.id=='cp'?n.toLocaleString('pt-BR')+'%':n.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})});
// ===== Teclado estilo Excel (Comparador e Apuração) =====
document.addEventListener('keydown',e=>{const el=e.target,k=el.dataset?.k;if(!k||!['Comparador','Apuração'].includes(tab)||e.altKey||e.ctrlKey||e.metaKey)return;
const dir={Enter:[0,1],ArrowDown:[0,1],ArrowUp:[0,-1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];if(!dir)return;
if(el.tagName=='INPUT'&&dir[0]&&!(el.selectionStart==0&&el.selectionEnd==el.value.length)&&el.selectionStart!=(dir[0]<0?0:el.value.length))return;
const xy=x=>pos(x.dataset.k.split('!')[1]),[x,y]=xy(el);const alvo=[...document.querySelectorAll('main [data-k]')].filter(o=>o!=el&&o.offsetParent).map(o=>{const[a,b]=xy(o);return{o,d:dir[0]?(a-x)*dir[0]:(b-y)*dir[1],f:dir[0]?Math.abs(b-y):Math.abs(a-x)}}).filter(c=>c.d>0&&(!dir[0]||!c.f)).sort((a,b)=>a.d-b.d||a.f-b.f)[0];
e.preventDefault();if(alvo){alvo.o.focus();alvo.o.select?.()}else if(e.key=='Enter')el.blur()});
// ===== Backup completo =====
const resumo=async t=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)))].map(b=>b.toString(16).padStart(2,'0')).join('');
async function exportarBackup(){if(me?.role!='admin')return;log('Exportou backup');const dados=Object.fromEntries(Object.entries(MEM));const a=document.createElement('a');
a.href=URL.createObjectURL(new Blob([JSON.stringify({app:'mb-simulador',versao:1,data:new Date().toISOString(),hash:await resumo(JSON.stringify(dados)),dados})],{type:'application/json'}));a.download=`backup-mb-${new Date().toLocaleDateString('sv')}.json`;a.click()}
async function restaurarBackup(f){if(me?.role!='admin')return;try{const b=JSON.parse(await f.text());if(b.app!='mb-simulador'||b.versao!=1||b.hash!=await resumo(JSON.stringify(b.dados)))throw 'arquivo inválido ou alterado';
for(const[k,v]of Object.entries(b.dados)){if(!/^mb\w+$/.test(k))throw 'chave desconhecida';JSON.parse(v)}
if(!JSON.parse(b.dados.mbUsers||'[]').some(u=>u.role=='admin'&&!u.off))throw 'backup sem administrador ativo';
if(!confirm(`Substituir TODOS os dados atuais pelo backup de ${new Date(b.data).toLocaleString('pt-BR')}?`))return;await substituir(b.dados);sessionStorage.clear();location.reload()}catch(e){alert('Não foi possível restaurar: '+(e.message||e))}}
document.addEventListener('click',e=>{if(e.target.id=='bkp')exportarBackup()});document.addEventListener('change',e=>{if(e.target.id=='rst'&&e.target.files[0])restaurarBackup(e.target.files[0])});
function menu(tabs){const bt=t=>`<button data-go="${t}" class="${t==tab?'on':''}">${acc(t)=='view'&&t!='Análise de Resultados'?'🔒 ':''}${t}</button>`;
const G=[['Simulação',['Minhas Simulações','Premissas','Comparador','Apuração','Preço de Venda','Listas']],['Financeiro',FIN],['Auditoria & Reforma',['Conferência NF-e']],['Governança',['Usuários','Histórico']]];
return['Leia-me','Início','Análise de Resultados'].filter(t=>tabs.includes(t)).map(bt).join('')+G.map(([g,l])=>{const v=l.filter(t=>tabs.includes(t));return v.length?`<details name="menu"><summary class="${v.includes(tab)?'on':''}">${g} ▾</summary><div class="menu">${v.map(bt).join('')}${g=='Governança'&&me.role=='admin'?'<button id="bkp">Exportar Backup Completo (JSON)</button><label class="rst">Restaurar Backup<input type="file" id="rst" accept=".json" hidden></label>':''}</div></details>`:''}).join('')+`<button id="out" class="danger">Sair (${esc(me.n)})</button>`}
function draw(){cache={};const nav=document.querySelector('nav'),main=document.querySelector('main');
if(me){const u=users.find(u=>u.n==me.n);if(!u||u.off)me=null;else me=u}
if(!me){nav.innerHTML='';const first=!users.length;main.innerHTML=`<div class="cd" style="max-width:360px;margin:30px auto"><h3>${first?'Primeiro acesso: criar administrador':'Acesso'}</h3>${fld('u','Usuário ou e-mail')}<br><br>${fld('s','Senha (mín. 6)','password')}<br><br><button id="${first?'add':'go'}">Entrar</button><p id="msg"></p><small>Esqueceu a senha? Peça ao administrador para redefinir.</small></div>`;return}
const tabs=['Leia-me','Início','Análise de Resultados',...ABAS.filter(t=>t!='Leia-me'&&t!='Análise de Resultados')].filter(t=>acc(t)!='hide').concat(me.role=='admin'?['Usuários','Histórico']:[]);if(!tabs.includes(tab))tab='Início';nav.innerHTML=menu(tabs);
main.innerHTML=tab=='Início'?inicio():tab=='Usuários'?usuarios():tab=='Histórico'?historico():FIN.includes(tab)?cabFin()+financeiro():tab=='Conferência NF-e'?conferencia():tab=='Minhas Simulações'?extras(tab)+minhas():tab=='Análise de Resultados'?faixa()+analise():faixa()+extras(tab)+(tab=='Listas'&&me.role=='admin'?gerirListas():'')+cards(tab)+sheet(tab)}
const desenha=draw;draw=function(){const k=document.activeElement?.dataset?.k,y=globalThis.scrollY,antes=UI.ultima;desenha();UI.ultima=tab;tema();const m=document.querySelector('main');m.classList?.toggle('compact',UI.compacta);if(antes==tab){if(k)document.querySelector(`[data-k="${k}"]`)?.focus({preventScroll:true});globalThis.scrollTo?.(0,y)}};
document.oninput=e=>{if(e.target.id!='busca')return;const q=e.target.value.toLowerCase();for(const tr of document.querySelectorAll('main table tr'))tr.hidden=tr.rowIndex>0&&!(tr.textContent+[...tr.querySelectorAll('input,select')].map(i=>i.value).join(' ')).toLowerCase().includes(q)};
// ===== Conferência NF-e em lote =====
const NF='Conferência NF-e';let lote=ld('mbLote',[]),fil={st:'',m:''},aberta=null,xmsg='';
const CAMPOS={modelo:'Modelo',numero:'Número',serie:'Série',data:'Data',ano:'Ano',chave:'Chave de acesso',cst:'CST IBS/CBS',cclass:'cClassTrib',nbs:'NBS',ctrib:'Cód. Nac. Serviço',emitCNPJ:'CNPJ emitente',emitNome:'Emitente',destCNPJ:'CNPJ destinatário',destNome:'Destinatário',crt:'CRT',regime:'Regime',tipo:'Tipo',categoria:'Categoria',cfop:'CFOP',ncm:'NCM',redutor:'Redutor IBS/CBS (%)',vProd:'Produtos',vFrete:'Frete',vSeg:'Seguro',vOutro:'Outras despesas',vDesc:'Desconto',vICMSDeson:'ICMS desonerado',vST:'ICMS-ST',vFCPST:'FCP-ST',vII:'II',vIPI:'IPI',vIPIDevol:'IPI devolvido',vServ:'Serviços',vNF:'Total da nota',vICMS:'ICMS',vISS:'ISS',vPIS:'PIS',vCOFINS:'COFINS',vCBS:'CBS',vIBS:'IBS',retencoes:'Retenções'};
const NUM=Object.keys(CAMPOS).filter(k=>/^v[A-Z]|redutor|retencoes/.test(k));
const salvaLote=()=>{try{store.mbLote=JSON.stringify(lote)}catch(e){xmsg='Armazenamento do navegador cheio: o histórico não foi salvo.'}};
const prem=a=>+C('Premissas',a)||0;
function dv(ch){let s=0,p=2;for(let i=ch.length-2;i>=0;i--){s+=(ch.charCodeAt(i)-48)*p;p=p==9?2:p+1}const r=s%11;return r<2?0:11-r}
function conferir(n){if(n.falha)return{st:'ERRO',m:[[n.falha,n.falha]]};const m=[],add=(g,t,e=0)=>m.push([g,t,e]),v=k=>+n[k]||0;
const sv_=n.modelo=='NFS-e';const soma=sv_?v('vServ')-v('vDesc')-v('retencoes'):v('vProd')-v('vDesc')-v('vICMSDeson')+['vST','vFCPST','vFrete','vSeg','vOutro','vII','vIPI','vIPIDevol','vServ'].reduce((t,k)=>t+v(k),0);
if(Math.abs(soma-v('vNF'))>.011)add('Total divergente',`Total informado ${fmt(v('vNF'),'m')}, soma ${fmt(soma,'m')}`,1);
const ch=String(n.chave||'').toUpperCase();if(ch.length!=(sv_?50:44)||!/^[0-9A-Z]+\d$/.test(ch)||dv(ch)!=+ch.slice(-1))add('Chave inválida','Tamanho ou dígito verificador incorreto',1);
else if(ch.slice(...(sv_?[9,23]:[6,20]))!=String(n.emitCNPJ).replace(/[^0-9A-Z]/gi,'').toUpperCase().padStart(14,'0'))add('CNPJ divergente','CNPJ da chave difere do emitente',1);
const i=['B32','B33','B34','B35','B36','B37'].findIndex(a=>C('Premissas',a)==n.regime),r=32+i,ano=+n.ano;
if(i<0)add('Regime','Regime não reconhecido');else{if(!(n.crt=='4'?[0]:n.crt=='1'||n.crt=='2'?[1,2]:n.crt=='3'?[3,4,5]:[0,1,2,3,4,5]).includes(i))add('Regime',`CRT ${n.crt} não combina com ${n.regime}`);
if(ano>2033||!ano)add('Ano','Data fora do cronograma até 2033');else if(ano>=2026){const l=20+ano-2026,serv=n.tipo=='Serviço',bem=n.tipo=='Bem'||n.tipo=='Produto',f=prem('F'+l),base=v('vProd')+v('vServ')-v('vDesc'),dest=C('Premissas','C'+r)=='Sim';
const liq=base*(1-prem((bem?'E':'G')+r)*f)*(dest?1-v('redutor')/100:0),pc=ano==2026&&C('Premissas','F'+r)=='Sim'?base*prem('C11'):0;
const sn=['1','2','4'].includes(String(n.crt));if(sn&&ano==2026){if(v('vCBS')+v('vIBS'))add('Simples/MEI em 2026','IBS/CBS destacado, mas o destaque só é exigido a partir de 2027')}else for(const[nome,info,esp]of[['CBS',v('vCBS'),liq*(ano==2026?prem('C9'):prem('C'+l))],['IBS',v('vIBS'),liq*(ano==2026?prem('C10'):prem('D'+l))],['ICMS',v('vICMS'),bem?base*prem('E'+r)*f:0],['ISS',v('vISS'),serv?base*prem('G'+r)*f:0],['PIS/COFINS',v('vPIS')+v('vCOFINS'),pc]])
if((ano==2026||nome!='PIS/COFINS')&&!(sn&&sv_&&(nome=='ISS'||nome=='PIS/COFINS'))&&Math.abs(info-esp)>Math.max(.05,esp*.02))add('Imposto fora do esperado',`${nome}: informado ${fmt(info,'m')}, estimado ${fmt(esp,'m')}`,1)}}
const c=cats.find(c=>c.n==n.categoria);if(!c||c.t!=n.tipo)add('Crédito','Categoria não pertence ao tipo');else if(!c.p)add('Crédito','Categoria sem direito a crédito');else if(i==0)add('Crédito','Fornecedor MEI não gera crédito');
if(sv_&&(!n.nbs||!n.ctrib))add('Código ausente','Falta NBS ou Código Nacional do serviço');if(n.crt=='3'&&+n.ano>=2026&&(!n.cst||!n.cclass))add('Código ausente','Falta CST ou cClassTrib');
if(n.destNome&&!/^MB\b|MB ENGENHARIA/i.test(n.destNome))add('Tomador',`A nota não é para a MB: ${n.destNome}`);if(n.tpAmb=='2')add('Ambiente de teste','XML de homologação/teste, sem valor fiscal');
if(n.dup)add('Duplicada','Chave já existente no histórico');
return{st:m.some(x=>/Total|Chave|CNPJ/.test(x[0]))?'ERRO':m.length?'REVISAR':'CORRETA',m}}
const nova=o=>({id:Date.now()+Math.random(),arquivo:'manual',modelo:'55',ano:2027,crt:'3',regime:C('Premissas','B36'),tipo:'Produto',categoria:(cats.find(c=>c.t=='Produto'&&/^Outros/.test(c.n))||{}).n,...Object.fromEntries(NUM.map(k=>[k,0])),...o});
function lerNFSe(x,arquivo){const q=(p,t)=>p?.getElementsByTagNameNS('*',t)[0],g=(p,t)=>q(p,t)?.textContent.trim()||'',inf=q(x,'infNFSe'),dps=q(inf,'infDPS'),prest=q(dps,'prest'),toma=q(dps,'toma'),emit=q(inf,'emit');
if(!dps||!prest)return{arquivo,falha:'Estrutura de NFS-e ausente'};const data=g(dps,'dCompet')||g(dps,'dhEmi').slice(0,10),op=g(prest,'opSimpNac'),crt={1:'3',2:'4',3:'1'}[op]||'',ibs=[...inf.children].find(e=>e.localName=='IBSCBS'),tot=q(ibs,'totCIBS');
const o=nova({arquivo,modelo:'NFS-e',numero:g(inf,'nNFSe'),serie:g(dps,'serie'),data,ano:+data.slice(0,4),chave:(inf.getAttribute('Id')||'').replace(/^NFS/,''),emitCNPJ:g(emit,'CNPJ')||g(prest,'CNPJ')||g(prest,'CPF'),emitNome:g(emit,'xNome')||g(prest,'xNome'),destCNPJ:g(toma,'CNPJ')||g(toma,'CPF'),destNome:g(toma,'xNome'),crt,regime:C('Premissas',crt=='4'?'B32':crt=='1'?'B33':'B36'),tipo:'Serviço',categoria:(cats.find(c=>c.t=='Serviço'&&/^Outros/.test(c.n))||{}).n,cst:g(q(dps,'gIBSCBS'),'CST'),cclass:g(q(dps,'gIBSCBS'),'cClassTrib'),nbs:g(dps,'cNBS'),ctrib:g(dps,'cTribNac'),tpAmb:g(dps,'tpAmb')});
const n=(p,t)=>+g(p,t)||0,val=[...inf.children].find(e=>e.localName=='valores');o.vServ=n(q(dps,'vServPrest'),'vServ');o.vDesc=n(dps,'vDescIncond')+n(dps,'vDescCond');o.retencoes=n(val,'vTotalRet');o.vNF=n(val,'vLiq');o.vISS=n(val,'vISSQN');o.vPIS=n(dps,'vPis');o.vCOFINS=n(dps,'vCofins');o.vCBS=n(q(tot,'gCBS'),'vCBS');o.vIBS=n(q(tot,'gIBS'),'vIBSTot');return o}
function lerXML(txt,arquivo){const x=new DOMParser().parseFromString(txt,'text/xml');if(x.getElementsByTagName('parsererror').length)return{arquivo,falha:'XML corrompido'};if(x.getElementsByTagNameNS('*','infNFSe').length)return lerNFSe(x,arquivo);
const q=(p,t)=>p?.getElementsByTagName(t)[0],g=(p,t)=>q(p,t)?.textContent.trim()||'',inf=q(x,'infNFe'),ide=q(inf,'ide'),em=q(inf,'emit'),tot=q(q(inf,'total'),'ICMSTot');
if(!inf||!ide||!em||!tot)return{arquivo,falha:'Estrutura de NF-e ausente'};
const de=q(inf,'dest'),all=q(inf,'total'),det=[...inf.getElementsByTagName('det')],lista=t=>[...new Set(det.map(d=>g(d,t)).filter(Boolean))].join(', '),data=(g(ide,'dhEmi')||g(ide,'dEmi')).slice(0,10),crt=g(em,'CRT');
const o=nova({arquivo,modelo:g(ide,'mod'),numero:g(ide,'nNF'),serie:g(ide,'serie'),data,ano:+data.slice(0,4),chave:(inf.getAttribute('Id')||'').replace(/^NFe/,'')||g(x,'chNFe'),emitCNPJ:g(em,'CNPJ')||g(em,'CPF'),emitNome:g(em,'xNome'),destCNPJ:g(de,'CNPJ')||g(de,'CPF'),destNome:g(de,'xNome'),crt,regime:C('Premissas',crt=='4'?'B32':crt=='1'||crt=='2'?'B33':'B36'),cfop:lista('CFOP'),ncm:lista('NCM'),cst:[...new Set(det.map(d=>g(q(d,'IBSCBS'),'CST')).filter(Boolean))].join(', '),cclass:lista('cClassTrib')});
for(const k of NUM)if(g(tot,k))o[k]=+g(tot,k);
o.vCBS=+g(q(all,'gCBS'),'vCBS')||0;o.vIBS=+g(q(all,'gIBS'),'vIBS')||0;o.vISS=+g(q(all,'ISSQNtot'),'vISS')||0;o.vServ=+g(q(all,'ISSQNtot'),'vServ')||0;
const ret=q(all,'retTrib');o.retencoes=ret?[...ret.children].filter(e=>!/^vBC/.test(e.tagName)).reduce((t,e)=>t+(+e.textContent||0),0):0;return o}
const aviso=t=>{xmsg=t;const e=document.getElementById('xmsg');if(e)e.textContent=t};
let lendo=false;
async function importar(files){if(lendo||acc(NF)!='edit')return;const l=[...files].filter(f=>/\.xml$/i.test(f.name));if(!l.length)return aviso('Nenhum arquivo .xml selecionado.');lendo=true;let falhas=0,k=0;
for(const f of l){aviso(`Lendo ${++k} de ${l.length}: ${f.name}`);let n;try{n=lerXML(await f.text(),f.name)}catch(e){n={arquivo:f.name,falha:'Falha de leitura'}}
if(n.falha){falhas++;n.id=Date.now()+Math.random()}else n.dup=lote.some(y=>y.chave&&y.chave==n.chave);lote.push(n);await new Promise(r=>setTimeout(r))}
lendo=false;xmsg=`${l.length} arquivo(s) processado(s), ${falhas} com falha de leitura.`;log('Importou lote de XML','',String(l.length),falhas+' falha(s)');salvaLote();keep();draw()}
function conferencia(){const ed=acc(NF)=='edit',R=lote.map(n=>({n,...conferir(n)})),cont=s=>R.filter(x=>x.st==s).length,mot={};R.forEach(x=>new Set(x.m.map(y=>y[0])).forEach(g=>mot[g]=(mot[g]||0)+1));
const k=(l,v,c='')=>`<div class="kpi ${c}">${l}<b>${v}</b></div>`,chip=(p,v,t)=>`<button data-f${p}="${esc(v)}" class="${fil[p]==v?'on':''}">${esc(t)}</button>`;
let h=(ed?`<div class="cd noprint" id="drop" style="border:2px dashed var(--blue);text-align:center">Arraste os XMLs aqui ou <input type="file" id="lotef" accept=".xml" multiple> <button data-nf="nova">+ Nota manual</button></div>`:'')+`<p id="xmsg" role="status">${esc(xmsg)}</p><div class="kpis">${k('XMLs / notas',R.length)}${k('CORRETA',cont('CORRETA'),'top')}${k('REVISAR',cont('REVISAR'))}${k('ERRO',cont('ERRO'))}${k('Divergências',R.reduce((t,x)=>t+x.m.length,0))}</div>`
+`<div class="cd noprint">${chip('st','','Todas')}${['CORRETA','REVISAR','ERRO'].map(s=>chip('st',s,s)).join('')}<br>${chip('m','','Todos os motivos')}${Object.entries(mot).map(([g,q])=>chip('m',g,`${g} (${q})`)).join('')}<br><button data-nf="csv">Exportar relatório CSV</button>${ed&&R.length?'<button class="danger" data-nf="limpar">Limpar lote</button>':''}</div>`;
const a=lote.find(n=>n.id==aberta);
if(a&&!a.falha){const c=conferir(a);h+=`<div class="cd"><h3>Conferência detalhada: ${c.st}</h3><ul>${c.m.map(x=>`<li>${esc(x[1])}`).join('')||'<li>Sem divergências.'}</ul><div class="form">${Object.entries(CAMPOS).map(([f,l])=>{const val=a[f]??'',op={tipo:['Bem','Produto','Serviço','Encargo'],categoria:cats.filter(c=>c.t==a.tipo).map(c=>c.n),regime:[32,33,34,35,36,37].map(r=>C('Premissas','B'+r))}[f],dis=ed?'':'disabled';return`<label>${l}${op?`<select data-n="${f}" ${dis}>${[...(op.includes(val)?[]:[val]),...op].map(o=>`<option ${o==val?'selected':''}>${esc(o)}</option>`).join('')}</select>`:`<input data-n="${f}" ${dis} ${NUM.includes(f)?'type="number" step="0.01"':''} value="${esc(val)}">`}</label>`}).join('')}</div><p>${ed?'<button class="pri" data-nf="salvar">Salvar no histórico</button><button class="danger" data-nf="excluir">Excluir nota</button>':''}<button data-nf="fechar">Fechar</button></p></div>`}
const L=R.filter(x=>(!fil.st||x.st==fil.st)&&(!fil.m||x.m.some(y=>y[0]==fil.m)));
return h+grid(['Status','Arquivo','Nota','Emitente','Total','Motivos','Ação'],L.map(x=>[`<b style="color:var(--${{CORRETA:'green',REVISAR:'orange',ERRO:'pink'}[x.st]})">${x.st}</b>`,esc(x.n.arquivo),esc(x.n.numero),esc(x.n.emitNome),x.n.falha?'–':fmt(+x.n.vNF,'m'),x.m.map(y=>esc(y[1])).join('<br>'),x.n.falha?'–':`<button data-open-nf="${x.n.id}">Abrir</button>`]))}
function csv(){const q=v=>{let t=typeof v=='number'?v.toFixed(2).replace('.',','):String(v??'');if(typeof v!='number'&&/^[=+\-@\t\r]/.test(t))t="'"+t;return'"'+t.replace(/"/g,'""')+'"'};
const rows=[['Status','Arquivo','Chave','Número','Emitente','CNPJ','Total','Divergências','Motivos','CST','cClassTrib','NBS','CodNacServ'],...lote.map(n=>{const c=conferir(n);return[c.st,n.arquivo,n.chave,n.numero,n.emitNome,n.emitCNPJ,n.falha?'':+n.vNF,String(c.m.length),c.m.map(x=>x[1]).join(' | '),n.cst,n.cclass,n.nbs,n.ctrib]})];
const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(q).join(';')).join('\n')],{type:'text/csv'}));a.download='conferencia-nfe.csv';a.click()}
function cliqueNF(b){const q=b.dataset;if(q.fst!==undefined)fil.st=q.fst;else if(q.fm!==undefined)fil.m=q.fm;else if(q.openNf)aberta=+q.openNf;else if(q.nf=='csv')return csv();else if(q.nf=='fechar')aberta=null;
else{if(acc(NF)!='edit')return;if(q.nf=='nova'){const n=nova();lote.push(n);aberta=n.id}
if(q.nf=='limpar'||q.nf=='excluir'){if(armed!==b){armed=b;b.textContent='Confirmar?';return}log(q.nf=='limpar'?'Limpou o lote':'Excluiu nota do lote');lote=q.nf=='limpar'?[]:lote.filter(n=>n.id!=aberta);aberta=null}
if(q.nf=='salvar'){const n=lote.find(n=>n.id==aberta);if(!n)return;for(const e of document.querySelectorAll('[data-n]'))n[e.dataset.n]=NUM.includes(e.dataset.n)?+e.value||0:e.value.trim();n.dup=lote.some(y=>y!=n&&y.chave&&y.chave==n.chave);log('Salvou conferência','Nota '+(n.numero||''));xmsg='Nota salva no histórico local.'}
salvaLote();keep()}draw()}
for(const ev of['dragover','drop'])document['on'+ev]=e=>{if(tab!=NF||!me)return;e.preventDefault();if(ev=='drop')importar(e.dataTransfer.files)};
const hash=async(s,p)=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s+p)))].map(b=>b.toString(16).padStart(2,'0')).join('');
const $=id=>document.getElementById(id),keep=()=>{sv('mbCur',cur);sv('mbUsers',users);sv('mbSims',sims)};
users.forEach(u=>{u.role=u.role||(u.admin?'admin':'edit');u.tabs=u.tabs||SH.slice(1,5)});
// ===== CAMADA DE AUTENTICAÇÃO (LOCAL) =====
// BACKEND FUTURO: troque o corpo de pass(), add() e login() por chamadas como
// supabase.auth.signUp / signInWithPassword ou Firebase createUserWithEmailAndPassword /
// signInWithEmailAndPassword, e valide perfis e permissões NO SERVIDOR (RLS / Security Rules).
async function pass(u,p){u.salt=[...crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,'0')).join('');u.h=await hash(u.salt,p)}
async function add(){const n=$('u').value.trim(),p=$('s').value;if(!n||p.length<6||users.some(u=>u.n.toLowerCase()==n.toLowerCase()))return $('msg').textContent='Use um usuário novo e senha com 6 ou mais caracteres.';
const u={n,role:users.length?'edit':'admin',tabs:SH.slice(1,5)};await pass(u,p);users.push(u);if(!me){me=u;sv('mbMe',u,1)}log('Criou usuário',n);keep();draw()}
async function login(){const u=users.find(u=>u.n.toLowerCase()==$('u').value.trim().toLowerCase());if(u&&!u.off&&await hash(u.salt,$('s').value)==u.h){me=u;sv('mbMe',u,1);draw()}else $('msg').textContent='Usuário ou senha incorretos.'}
function excel(){if(!window.XLSX)return alert('Exportação indisponível sem internet.');const w=XLSX.utils.book_new();for(const s of SH.filter(s=>acc(s)!='hide')){const o={};let mc=1,mr=1;for(const[a,c]of Object.entries(D[s].c)){const v=C(s,a),[x,y]=pos(a);if(v==null)continue;mc=Math.max(mc,x);mr=Math.max(mr,y);o[a]={v,t:typeof v=='number'?'n':typeof v=='boolean'?'b':'s'};if(c.t=='m')o[a].z='"R$" #,##0.00;[Red]("R$" #,##0.00);"R$" #,##0.00';if(c.t=='p')o[a].z='0.00%'}o['!ref']='A1:'+name(mc)+mr;o['!cols']=Array(mc).fill({wch:24});XLSX.utils.book_append_sheet(w,o,s)}XLSX.writeFile(w,(cur.nome||'simulacao')+'.xlsx')}
let armed;
document.onclick=e=>{const b=e.target.closest('button');if(!b)return;const q=b.dataset,id=b.id,now=new Date().toLocaleString('pt-BR');
if(id=='tema'||id=='compacta'){const p=id=='tema'?'claro':'compacta';UI[p]=!UI[p];sv('mbUI',UI);return draw()}
if(q.m){UI.metrica=q.m;return draw()}
if(armed&&armed!==b)armed=null;
if(tab=='Conferência NF-e'&&(q.nf||q.openNf||q.fst!==undefined||q.fm!==undefined))return cliqueNF(b);
if(q.cp)return cliqueCP(b);
if(q.go){tab=q.go;novo=false;return draw()}
if(q.dl!==undefined||q.dc!==undefined||q.act=='limpar'){if(me.role!='admin')return;if(armed!==b){armed=b;b.textContent='Confirmar?';return}
if(q.dl!==undefined)logs.splice(q.dl,1);else if(q.act=='limpar'){logs=[];log('Apagou todo o histórico')}else{const r=48+ +q.dc;for(const o of [cur.in,...sims.flatMap(x=>[x.in,x.draft])])if(o)for(const k in o)if(/^Premissas!C\d+$/.test(k)&&+k.slice(11)>=r)delete o[k];log('Excluiu categoria',cats[q.dc].n);cats.splice(q.dc,1);salvaCats();keep()}
sv('mbLog',logs);return draw()}
if(q.act=='addcat'){const n=$('cn').value.trim(),p=num($('cp').value);if(me.role!='admin')return;if(!n||p===null||cats.some(x=>x.n.toLowerCase()==n.toLowerCase()))return $('msg').textContent='Informe um nome novo e um % entre 0 e 100.';cats.push({n,p,t:$('ct').value});log('Criou categoria',n);salvaCats();return draw()}if(id=='add')return add();if(id=='go')return login();if(id=='out'){me=null;tab='Leia-me';sv('mbMe',null,1);return draw()}
const act=q.act||(id=='save'?'salvar':''),x=sims.find(y=>y.id==q.id);
if(q.ru||act=='excluir'){if(armed!==b){armed=b;b.textContent='Confirmar exclusão?';return}}
if(act=='nova'){novo=true}if(act=='cancelar')novo=false;if(act=='arq')arq=!arq;
if(act=='criar'){const nome=$('nn').value.trim();if(!nome)return $('msg').textContent='Informe o nome.';const base=sims.find(y=>y.id==$('nb').value),ano=+$('ny').value,d={...(base?base.draft||base.in:{})};
if(!base){d['Comparador!C5']='';for(const c of 'CDEFGH')d['Comparador!'+c+'24']=0;for(let r=23;r<=32;r++){d['Apuração!B'+r]='';d['Apuração!F'+r]=0}}
d['Comparador!C6']=d['Apuração!C5']=ano;if(ano>2026)d['Preço de Venda!C5']=ano;
const n={id:Date.now(),nome,desc:$('nd').value,tipo:$('nt').value,ano,user:me.n,criada:agora(),atual:agora(),status:'Em andamento',in:d};sims.push(n);log('Criou simulação',nome);novo=false;abrir(n)}
if(act=='salvar'){let y=atual();if(!y){y={id:Date.now(),nome:'Simulação '+(sims.length+1),desc:'',tipo:'Análise geral',user:me.n,criada:agora()};sims.push(y);cur.id=y.id}Object.assign(y,{in:{...cur.in},atual:agora(),ano:C('Apuração','C5'),status:y.status=='Concluída'?'Concluída':'Salva'});delete y.draft;log('Salvou simulação',y.nome)}
if(act=='undo'){const y=atual();if(y)delete y.draft;cur.in={...(y?y.in:{})}}
if(act=='abrir')abrir(x);if(act=='editar'){abrir(x)}
if(act=='dup'){const n={...structuredClone(x),id:Date.now(),nome:x.nome+' (cópia)',user:me.n,criada:agora(),atual:agora(),arq:false};sims.push(n);log('Duplicou simulação',n.nome)}
if(act=='arquivar'){x.arq=!x.arq;log(x.arq?'Arquivou simulação':'Reativou simulação',x.nome)}
if(act=='excluir'){log('Excluiu simulação',x.nome);sims.splice(sims.indexOf(x),1);if(cur.id==x.id)cur={id:null,nome:'',desc:'',in:{}}}
if(act=='xls')return excel();
if(act=='exp'){const old=cur;cur={nome:x.nome,in:x.draft||x.in};cache={};excel();cur=old}
if(q.ru){log('Excluiu usuário',users[q.ru].n);users.splice(q.ru,1)}
if(q.off){const u=users[q.off];u.off=!u.off;log(u.off?'Desativou usuário':'Ativou usuário',u.n)}
if(q.pw){const p=$('s').value;if(p.length<6)return $('msg').textContent='Digite a nova senha no campo Senha.';return pass(users[q.pw],p).then(()=>{log('Redefiniu senha',users[q.pw].n);keep();draw()})}
keep();draw()};
document.onchange=e=>{const el=e.target,q=el.dataset;if(el.id=='cpxml'||el.id=='cpofx'||q.cpc)return mudaCP(el);if(el.id=='lotef')return importar(el.files);if(q.n){if(q.n=='tipo'){const n=lote.find(n=>n.id==aberta);n.tipo=el.value;n.categoria=(cats.find(c=>c.t==el.value)||{}).n;draw()}return}if(el.id=='xml')return el.files[0]&&nfe(el.files[0]);
if(q.acc){const u=users[q.u];u.acc={...u.acc,[q.acc]:el.value};log('Alterou permissão',u.n,q.acc,el.value);keep();return draw()}
if(q.cat){if(me.role!='admin')return;const x=cats[q.cat],f=q.f,old=x[f],v=f=='p'?num(el.value):el.value.trim();if(v===null||v===''||(f=='n'&&cats.some(y=>y!=x&&y.n.toLowerCase()==v.toLowerCase()))){alert('Valor inválido ou nome repetido.');return draw()}
x[f]=v;if(f=='n')for(const o of [cur.in,...sims.flatMap(y=>[y.in,y.draft])])if(o)for(const k in o)if(o[k]===old)o[k]=v;log('Alterou categoria',x.n,String(old),String(v));salvaCats();keep();return setTimeout(draw)}
if(q.st){const y=sims.find(y=>y.id==q.st);y.status=el.value;log('Alterou status',y.nome,'',el.value);keep();return draw()}
if(q.u){const u=users[q.u];if(q.tab)u.tabs=el.checked?[...u.tabs,q.tab]:u.tabs.filter(t=>t!=q.tab);else u[q.p]=el.value;log('Alterou permissão',u.n,'',q.tab||el.value);keep();return draw()}
if(!q.k)return;const[s,a]=q.k.split('!'),c=D[s].c[a],old=C(s,a);let v=el.value.trim();
const texto=typeof c.v=='string'||/Descri/.test(D[s].c[a.replace(/\d+/,'22')]?.v);
if(v==='')v=c.f?null:texto?'':0;else if(!texto){const neg=/^\(.*\)$|^-/.test(v),n=numeroBR(v.replace(/[()-]/g,''),c.t=='p');if(!isNaN(n))v=(neg?-n:n)/(c.t=='p'?100:1);else if(el.tagName=='INPUT'&&c.t){alert('Digite um número válido.');return draw()}}
cur.in[q.k]=v;cache={};const y=atual();if(y){if(manda(y)){y.draft={...cur.in};y.atual=agora()}}log('Alterou valor',q.k,fmt(old,c.t),fmt(v,c.t));keep();setTimeout(draw)};
document.onkeydown=e=>{if(e.key=='Enter'&&!me)users.length?login():add()};
const fecha=x=>{for(const d of document.querySelectorAll('nav details[open]'))if(d!=x)d.open=false};
document.addEventListener?.('click',e=>fecha(e.target.closest?.('details')));document.addEventListener?.('keydown',e=>{if(e.key=='Escape')fecha()});
draw();

}
iniciar();
