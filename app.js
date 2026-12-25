const m=document.getElementById('m');
// ---- Language. L('Portuguese','English') picks the text for the current language. ----
let en=false;try{en=localStorage.getItem('lang')=='en'}catch{}
const L=(pt,ing)=>en?ing:pt;
const cfgErro=/SEU-PROJETO|SUA-CHAVE/.test(SUPABASE_URL+SUPABASE_KEY)?L('Falta preencher o arquivo config.js com o endereço e a chave pública do Supabase.','The config.js file still needs your Supabase address and public key.'):/^sb_secret_/.test(SUPABASE_KEY.trim())?L('A chave no config.js é a SECRETA. Troque pela chave pública (sb_publishable_) e apague a secreta no Supabase.','The key in config.js is the SECRET one. Replace it with the public key (sb_publishable_) and delete the secret one in Supabase.'):'';
if(cfgErro){m.innerHTML='<p id="cfg"></p>';document.getElementById('cfg').textContent=cfgErro;throw new Error(cfgErro)}
const db=supabase.createClient(new URL(SUPABASE_URL.trim()).origin,SUPABASE_KEY.trim());
// Categories are stored in Portuguese and only shown in English.
const CATS={'Entradas':'Appetizers','Pratos principais':'Main dishes','Massas':'Pasta','Sobremesas':'Desserts','Pães e bolos':'Breads and cakes','Bebidas':'Drinks','Festas':'Holidays and parties'};
const catN=c=>en&&CATS[c]||c||'';
let me=null,admin=false,unlocked=false;
const e=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const ok=r=>{if(r.error)throw r.error;return r.data};
const $=id=>document.getElementById(id);
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const full=p=>p?p.nome+' '+p.sobrenome:'';
const img=(p,cls='',alt='')=>p?`<img data-p="${e(p)}" class="${cls}" alt="${alt}">`:'';
const go=h=>{location.hash==h?route():location.hash=h};
// A recipe can have several paper pages: their paths are kept in one column, one per line.
const paginas=r=>(r.paper||'').split('\n').filter(Boolean);
const fotosReceita=r=>[r.photo,...paginas(r)];
const urls={};
async function fotos(box){const imgs=[...box.querySelectorAll('img[data-p]')],now=Date.now(),falta=[...new Set(imgs.map(i=>i.dataset.p))].filter(p=>!(urls[p]?.t>now));
if(falta.length){const{data}=await db.storage.from('fotos').createSignedUrls(falta,3600);(data||[]).forEach(d=>{if(d.signedUrl)urls[d.path]={u:d.signedUrl,t:now+3e6}})}
imgs.forEach(i=>{const x=urls[i.dataset.p];if(x)i.src=x.u})}
function show(html){m.innerHTML=html;fotos(m);scrollTo(0,0)}
const limpar=async l=>{l=l.filter(Boolean);if(l.length)await db.storage.from('fotos').remove(l)};
// Supabase returns at most 1000 rows at a time, so long lists are read in pages.
async function tudo(t,sel='*',...ord){const out=[];for(;;){let q=db.from(t).select(sel);ord.forEach(o=>q=q.order(o));const d=ok(await q.range(out.length,out.length+999));out.push(...d);if(d.length<1000)return out}}
const MSG=[[/invalid login/i,'E-mail ou senha incorretos.','Wrong email or password.'],[/already registered/i,'Este e-mail já tem conta. Toque em "Já tenho conta".','This email already has an account. Tap "I already have an account".'],[/database error saving/i,'Este convite não vale mais. Peça um novo link.','This invitation is no longer valid. Ask for a new link.'],[/failed to fetch|networkerror|load failed/i,'Sem conexão com o banco de dados. Confira a internet. Se continuar, o projeto pode estar pausado no Supabase.','Cannot reach the database. Check your internet. If it continues, the project may be paused in Supabase.'],[/schema cache/i,'O banco de dados ainda não foi preparado. Execute o schema.sql no Supabase.','The database is not set up yet. Run schema.sql in Supabase.'],[/signups? (are|not)/i,'O cadastro está desligado no Supabase (Authentication > Sign In / Providers).','Sign-ups are turned off in Supabase (Authentication > Sign In / Providers).'],[/password/i,'O Supabase recusou a senha. Use uma senha mais forte e confira a senha atual.','Supabase refused the password. Use a stronger one and check your current password.'],[/decoded|image/i,'Não consegui abrir essa foto. Envie em JPG ou PNG.','Could not open that photo. Send it as JPG or PNG.'],[/JSON object requested|0 rows/i,'Esta página não existe mais ou você não tem acesso.','This page no longer exists or you do not have access.']];
const erro=x=>{const t=x?.message||String(x),k=MSG.find(([k])=>k.test(t));return k?L(k[1],k[2]):L('Não foi possível concluir: ','Could not finish: ')+t};
addEventListener('unhandledrejection',v=>{m.querySelectorAll('button').forEach(b=>b.disabled=false);alert(erro(v.reason))});

// Yes/no box inside the page. Resolves true only when the "yes" button is pressed.
function pergunta(texto,sim=L('Continuar','Continue')){document.getElementById('dlg')?.close();return new Promise(res=>{const d=document.createElement('dialog');d.id='dlg';d.innerHTML=`<p></p><p class="acoes"><button id="nao">${L('Cancelar','Cancel')}</button><button id="sim">${e(sim)}</button></p>`;d.querySelector('p').textContent=texto;
let r=false;d.onclose=()=>{d.remove();res(r)};d.querySelector('#nao').onclick=()=>d.close();d.querySelector('#sim').onclick=()=>{r=true;d.close()};document.body.append(d);d.showModal()})}
const simApagar=()=>L('Sim, apagar','Yes, delete');
// Unsaved recipe: the form sets sujo() to say whether something changed.
const limpo=()=>false;let sujo=limpo;
const podeSair=async()=>{if(sujo()&&!await pergunta(L('Esta receita tem alterações que não foram salvas. Sair sem salvar?','This recipe has unsaved changes. Leave without saving?'),L('Sair sem salvar','Leave without saving')))return false;sujo=limpo;return true};
addEventListener('beforeunload',v=>{if(sujo())v.preventDefault()});

const guardar=async(blob,pasta)=>{const path=pasta+'/'+crypto.randomUUID()+'.jpg';ok(await db.storage.from('fotos').upload(path,blob,{contentType:'image/jpeg'}));return path};
async function upload(f,pasta){if(!f)return null;
const b=await createImageBitmap(f),k=Math.min(1,1600/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=b.width*k;c.height=b.height*k;c.getContext('2d').drawImage(b,0,0,c.width,c.height);
return guardar(await new Promise(r=>c.toBlob(r,'image/jpeg',.8)),pasta)}
async function sair(){if(!await podeSair())return;await db.auth.signOut();unlocked=admin=false;me=null;go('#/')}

function cabecalho(){document.documentElement.lang=L('pt-BR','en');document.title=L('Receitas da Família','Family Recipes');
$('nv').innerHTML=`<a href="#/">${L('Receitas da Família','Family Recipes')}</a><a href="#/familias">${L('Famílias','Families')}</a><a href="#/perfil">${L('Meu perfil','My profile')}</a><a onclick="sair()">${L('Sair','Sign out')}</a>`;
$('lg').textContent=L('English','Português')}
$('lg').onclick=async()=>{if(!await podeSair())return;
en=!en;try{localStorage.setItem('lang',en?'en':'pt')}catch{}cabecalho();document.getElementById('cook')?.remove();route()};
cabecalho();

async function login(page,arg,novo){$('nv').hidden=true;
const setup=ok(await db.rpc('needs_setup')),fam=!setup&&page=='convite'?ok(await db.rpc('invite_family',{c:arg||''})):null;
if(page=='convite'&&!setup&&!fam)return show(`<h1>${L('Convite vencido','Invitation expired')}</h1><p>${L('Este link de convite não vale mais. Peça um novo a quem convidou você.','This invitation link is no longer valid. Ask whoever invited you for a new one.')}</p><p><a href="#/">${L('Já tenho conta','I already have an account')}</a></p>`);
novo=setup||(fam&&novo!==false);const criar=L('Criar conta','Create account'),entrar=L('Entrar','Sign in');
show(`<h1>${setup?L('Primeiro acesso','First visit'):novo?L('Criar sua conta','Create your account'):entrar}</h1>${setup?`<p>${L('Crie a conta do administrador. Só a primeira conta vira administradora.','Create the administrator account. Only the first account becomes the administrator.')}</p>`:fam?`<p class="faixa">${L('Convite: família','Invitation: family')} ${e(fam)}</p>`:''}
<form id="lf">${novo?`<label>${L('Nome','First name')}<input id="n" required autocomplete="given-name"></label><label>${L('Sobrenome','Last name')}<input id="s" required autocomplete="family-name"></label>`:''}<label>E-mail<input id="em" type="email" required autocomplete="email"></label><label>${L('Senha','Password')}${novo?L(' (mínimo 8 caracteres)',' (at least 8 characters)'):''}<input id="pw" type="password" required ${novo?'minlength="8" autocomplete="new-password"':'autocomplete="current-password"'}></label><button>${novo?criar:entrar}</button></form>
${fam?`<p><a id="t">${novo?L('Já tenho conta','I already have an account'):L('Quero criar minha conta','I want to create my account')}</a></p>`:setup?'':`<p>${L('Para criar uma conta, abra o link de convite que você recebeu. Esqueceu a senha? Peça uma nova ao administrador.','To create an account, open the invitation link you received. Forgot your password? Ask the administrator for a new one.')}</p>`}`);
if(fam)$('t').onclick=()=>login(page,arg,!novo);
$('lf').onsubmit=async v=>{v.preventDefault();$('lf').querySelector('button').disabled=true;const email=$('em').value.trim(),password=$('pw').value;
if(!novo){ok(await db.auth.signInWithPassword({email,password}));return route()}
const d=ok(await db.auth.signUp({email,password,options:{data:{nome:$('n').value.trim(),sobrenome:$('s').value.trim(),convite:arg||''}}}));
if(!d.session){alert(L('A conta foi criada, mas o Supabase está pedindo confirmação por e-mail. Desligue "Confirm email" no Supabase, apague essa conta em Authentication > Users e tente de novo.','The account was created, but Supabase is asking for email confirmation. Turn off "Confirm email" in Supabase, delete that account in Authentication > Users and try again.'));return route()}
go(setup?'#/admin':'#/boas')}}

async function route(){sujo=limpo;try{const [,page='',arg]=location.hash.split('/');
const{data:{session}}=await db.auth.getSession();
if(!session)return await login(page,arg);
if(page=='convite'){const{error}=await db.rpc('join_family',{c:arg||''});if(error)alert(L('Este convite não vale mais. Peça um novo link.','This invitation is no longer valid. Ask for a new link.'));return go('#/')}
const p=ok(await db.from('profiles').select().eq('id',session.user.id).maybeSingle());if(!p){await db.auth.signOut();return await login()}
me=p;admin=ok(await db.rpc('is_admin'));
$('nv').hidden=false;
await({'':home,nova:form,editar:form,receita:ver,familias,membro,perfil,boas,admin:painel}[page]||home)(arg)
}catch(x){show(`<h1>${L('Algo deu errado','Something went wrong')}</h1><p id="er"></p><p><a href="#/">${L('Voltar ao início','Back to the start')}</a></p>`);$('er').textContent=erro(x);console.error(x)}}

const receitaDe=r=>`${L('Receita de','Recipe by')} ${e(r.owner)} ${r.year||''}`;
async function home(){const fams=ok(await db.from('families').select().order('name')),rs=await tudo('recipes','*','title','id');
const busca=L('Buscar pelo nome','Search by name'),buscaI=L('Buscar por ingredientes (ex.: ovo, leite)','Search by ingredients (e.g. egg, milk)');
show(`<h1>${L('Livro de receitas','Recipe book')}</h1><p><a class="botao" href="#/nova">+ ${L('Adicionar receita','Add recipe')}</a></p>
<select id="ff" aria-label="${L('Família','Family')}"><option value="">${L('Todas as minhas famílias','All my families')}</option>${fams.map(f=>`<option value="${f.id}">${e(f.name)}</option>`).join('')}</select>
<select id="fc" aria-label="${L('Categoria','Category')}"><option value="">${L('Todas as categorias','All categories')}</option>${Object.keys(CATS).map(c=>`<option value="${c}">${catN(c)}</option>`).join('')}</select>
<select id="fo" aria-label="${L('Ordenar','Sort')}"><option value="az">${L('Ordem alfabética (A a Z)','Alphabetical (A to Z)')}</option><option value="novo">${L('Ano: mais recentes primeiro','Year: newest first')}</option><option value="velho">${L('Ano: mais antigas primeiro','Year: oldest first')}</option></select>
<input id="fq" placeholder="${busca}" aria-label="${busca}"><input id="fi" placeholder="${buscaI}" aria-label="${buscaI}"><div class="grade" id="g"></div>`);
const list=()=>{const l=rs.filter(r=>(!$('ff').value||r.family_id==$('ff').value)&&(!$('fc').value||r.category==$('fc').value)&&norm(r.title).includes(norm($('fq').value))&&$('fi').value.split(',').every(x=>norm(r.ingredients).includes(norm(x)))),o=$('fo').value,az=(a,b)=>a.title.localeCompare(b.title,'pt-BR');
// Recipes without a year always go last when sorting by year.
l.sort((a,b)=>o=='az'?az(a,b):(!a.year-!b.year)||(o=='novo'?b.year-a.year:a.year-b.year)||az(a,b));
$('g').innerHTML=l.map(r=>`<article class="${r.photo?'comfoto':''}">${img(r.photo)}<h2><a href="#/receita/${r.id}">${e(r.title)}</a></h2>${e(catN(r.category))}<br>${receitaDe(r)}</article>`).join('')||`<p>${rs.length?L('Nenhuma receita encontrada.','No recipes found.'):L('Nenhuma receita ainda. Adicione a primeira!','No recipes yet. Add the first one!')}</p>`;
fotos($('g'))};
['ff','fc','fo','fq','fi'].forEach(i=>$(i).oninput=list);list()}

function mais(id){const x=$(id).lastElementChild.cloneNode(true);x.value='';$(id).append(x);x.focus()}
async function form(id){const fams=ok(await db.from('families').select()),r=id?ok(await db.from('recipes').select().eq('id',id).single()):{};
const titulo=id?L('Editar receita','Edit recipe'):L('Nova receita','New recipe');
if(!fams.length)return show(`<h1>${titulo}</h1><p>${admin?`<a href="#/admin">${L('Primeiro crie uma família na página do administrador.','First create a family on the administrator page.')}</a>`:L('Você precisa de um convite para uma família.','You need an invitation to a family.')}</p>`);
const boxes=(k,tag,v)=>(v||'').split('\n').map(x=>tag=='input'?`<input name="${k}" value="${e(x)}">`:`<textarea name="${k}">${e(x)}</textarea>`).join('');
show(`<h1>${titulo}</h1><label>${L('Família','Family')}<select id="fam" ${id?'disabled':''}>${fams.map(f=>`<option value="${f.id}" ${f.id==r.family_id?'selected':''}>${e(f.name)}</option>`).join('')}</select></label>
<label>${L('Categoria','Category')}<select id="cat">${Object.keys(CATS).map(c=>`<option value="${c}" ${c==r.category?'selected':''}>${catN(c)}</option>`).join('')}</select></label>
<label>${L('Nome da receita','Recipe name')}<input id="ti" value="${e(r.title)}"></label><label>${L('De quem é a receita','Whose recipe is it')}<input id="ow" value="${e(r.owner)}"></label><label>${L('Ano','Year')}<input id="yr" type="number" value="${r.year||''}"></label>
<label>${L('A história por trás','The story behind it')}<textarea id="st">${e(r.story)}</textarea></label><label>${L('Porções','Servings')}<input id="sv" type="number" min="1" value="${r.servings||4}"></label>
<h2>${L('Ingredientes','Ingredients')}</h2><div id="ing">${boxes('ing','input',r.ingredients)}</div><button onclick="mais('ing')">+ ${L('Adicionar ingrediente','Add ingredient')}</button>
<h2>${L('Modo de preparo','Instructions')}</h2><div id="stp">${boxes('stp','textarea',r.steps)}</div><button onclick="mais('stp')">+ ${L('Adicionar passo','Add step')}</button>
<h2>${L('Fotos','Photos')}</h2><label>${L('Foto de capa','Cover photo')}<input id="f1" type="file" accept="image/*"></label>
<label>${L('Receita no papel (pode escolher várias páginas)','Paper recipe (you can choose several pages)')}<input id="f2" type="file" accept="image/*" multiple></label><div id="pgs"></div><button id="b">${L('Salvar receita','Save recipe')}</button>`);
// Paper pages: saved ones have a path (p), newly chosen ones a file (f).
let pgs=paginas(r).map(p=>({p}));
const desenha=()=>{$('pgs').innerHTML=pgs.map((x,i)=>`<div class="pessoa">${x.p?img(x.p,'mini'):`<img class="mini" src="${x.u}" alt="">`}<span>${L('Página','Page')} ${i+1}</span>${i?`<button data-s="${i}">${L('Subir','Move up')}</button>`:''}<button data-x="${i}">${L('Tirar','Remove')}</button></div>`).join('');fotos($('pgs'));
$('pgs').querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>{pgs.splice(+b.dataset.x,1);desenha()});
$('pgs').querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{const i=+b.dataset.s;[pgs[i-1],pgs[i]]=[pgs[i],pgs[i-1]];desenha()})};
$('f2').onchange=()=>{pgs.push(...[...$('f2').files].map(f=>({f,u:URL.createObjectURL(f)})));$('f2').value='';desenha()};desenha();
const estado=()=>JSON.stringify([...m.querySelectorAll('input:not([type=file]),select,textarea')].map(x=>x.value).concat($('f1').value,pgs.map(x=>x.p||x.u))),inicial=estado();sujo=()=>estado()!=inicial;
$('b').onclick=async()=>{const lines=k=>[...$(k).children].map(x=>x.value.replace(/\s+/g,' ').trim()).filter(Boolean).join('\n');
const d={title:$('ti').value.trim(),owner:$('ow').value.trim(),year:+$('yr').value||null,category:$('cat').value,story:$('st').value.trim(),servings:+$('sv').value||4,ingredients:lines('ing'),steps:lines('stp')};
if(!d.title||!d.owner||!d.ingredients||!d.steps)return alert(L('Preencha nome, dono, ingredientes e preparo.','Fill in the name, whose recipe it is, ingredients and instructions.'));
m.querySelectorAll('button').forEach(b=>b.disabled=true);$('b').textContent=L('Salvando...','Saving...');
try{const fam=id?r.family_id:+$('fam').value,p=await upload($('f1').files[0],'f/'+fam);if(p)d.photo=p;
for(const x of pgs)if(!x.p)x.p=await upload(x.f,'f/'+fam);
d.paper=pgs.map(x=>x.p).join('\n')||null;
const saved=ok(await(id?db.from('recipes').update(d).eq('id',id):db.from('recipes').insert({...d,family_id:fam})).select().single());
await limpar([p&&r.photo,...paginas(r).filter(x=>!pgs.some(y=>y.p==x))]);sujo=limpo;go('#/receita/'+saved.id)
}finally{if($('b'))$('b').textContent=L('Salvar receita','Save recipe')}}}

async function apagarReceita(r){if(!await pergunta(L(`Apagar a receita "${r.title}"? As fotos e os comentários dela também serão apagados. Não dá para desfazer.`,`Delete the recipe "${r.title}"? Its photos and comments will be deleted too. This cannot be undone.`),simApagar()))return false;
const com=ok(await db.from('comments').select('photo').eq('recipe_id',r.id));if(!ok(await db.from('recipes').delete().eq('id',r.id).select()).length)throw new Error(semPoder());await limpar([...fotosReceita(r),...com.map(c=>c.photo)]);return true}
async function apagarComentario(c){if(!await pergunta(L('Apagar este comentário? Não dá para desfazer.','Delete this comment? This cannot be undone.'),simApagar()))return false;
if(!ok(await db.from('comments').delete().eq('id',c.id).select()).length)throw new Error(semPoder());await limpar([c.photo]);return true}
const semPoder=()=>L('o administrador precisa executar o atualizacao.sql no Supabase.','the administrator needs to run atualizacao.sql in Supabase.');
async function toggle(t,id,on){ok(on?await db.from(t).delete().match({recipe_id:id,user_id:me.id}):await db.from(t).insert({recipe_id:id}));route()}
const exMembro=()=>L('Ex-membro','Former member');
async function ver(id){const r=ok(await db.from('recipes').select().eq('id',id).single()),com=ok(await db.from('comments').select('*,profiles(*)').eq('recipe_id',id).order('id')),
made=ok(await db.from('made').select('*,profiles(*)').eq('recipe_id',id)),fav=ok(await db.from('favorites').select().match({recipe_id:id,user_id:me.id})).length>0,did=made.some(x=>x.user_id==me.id),ings=r.ingredients.split('\n'),pg=paginas(r);
show(`<h1>${e(r.title)}</h1><p>${r.category?e(catN(r.category))+'. ':''}${receitaDe(r)}</p><button id="cz">${L('Modo cozinha','Cook mode')}</button> <button id="fv">${fav?L('Remover das favoritas','Remove from favorites'):L('Favoritar','Add to favorites')}</button> <button id="fz">${did?'✓ ':''}${L('Eu fiz!','I made it!')} (${made.length})</button> <button id="im">${L('Imprimir','Print')}</button> ${admin||r.author==me.id?`<a class="np" href="#/editar/${r.id}">${L('Editar','Edit')}</a> <button id="ap">${L('Apagar receita','Delete recipe')}</button>`:''}
<p class="np">${made.map(x=>x.profiles?e(full(x.profiles)):exMembro()).join(', ')}</p><div id="capa">${img(r.photo,'',L('Foto da receita','Recipe photo'))}</div>
${pg.length?`<p class="np"><label><input type="checkbox" id="pp"> ${L('Ver receita no papel','See the recipe on paper')}${pg.length>1?` (${pg.length} ${L('páginas','pages')})`:''}</label></p><div id="papel" class="np" hidden>${pg.map((p,i)=>`<figure>${img(p,'',L('Receita no papel, página','Paper recipe, page')+' '+(i+1))}${pg.length>1?`<figcaption>${L('Página','Page')} ${i+1} ${L('de','of')} ${pg.length}</figcaption>`:''}</figure>`).join('')}</div>`:''}
${r.story?`<h2>${L('A história','The story')}</h2><p class="pre">${e(r.story)}</p>`:''}<h2>${L('Ingredientes','Ingredients')}</h2><label>${L('Porções','Servings')}<input id="pc" type="number" min="1" value="${r.servings}"></label>
<ul class="lista">${ings.map(l=>`<li><label><input type="checkbox"> <span class="ig">${e(l)}</span></label></li>`).join('')}</ul><button id="cp">${L('Copiar lista de compras','Copy shopping list')}</button>
<h2>${L('Modo de preparo','Instructions')}</h2><p class="pre">${e(r.steps)}</p><section class="np"><h2>${L('Quem já fez','Who has made it')}</h2>
${com.map(c=>`<article>${c.profiles?`<b><a href="#/membro/${c.user_id}">${e(full(c.profiles))}</a></b>`:`<b>${exMembro()}</b>`}<p class="pre">${e(c.text)}</p>${img(c.photo)}${admin||c.user_id==me.id?`<p><button data-ac="${c.id}">${L('Apagar comentário','Delete comment')}</button></p>`:''}</article>`).join('')}
<textarea id="tx" placeholder="${L('Como ficou?','How did it turn out?')}" aria-label="${L('Comentário','Comment')}"></textarea><input id="ft" type="file" accept="image/*" aria-label="${L('Foto','Photo')}"><button id="pb">${L('Publicar comentário','Post comment')}</button></section>`);
$('im').onclick=()=>window.print();
if($('ap'))$('ap').onclick=async()=>{if(await apagarReceita(r))go('#/')};
m.querySelectorAll('[data-ac]').forEach(b=>b.onclick=async()=>{if(await apagarComentario(com.find(c=>c.id==b.dataset.ac)))route()});
const spans=[...m.querySelectorAll('.ig')];
$('pc').oninput=()=>{const k=$('pc').value/r.servings;if(!k)return;spans.forEach((s,i)=>s.textContent=ings[i].replace(/^(\d+ \d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?)/,n=>(+(n.split(' ').reduce((t,x)=>{const[a,b]=x.replace(',','.').split('/');return t+a/(b||1)},0)*k).toFixed(2)).toLocaleString(L('pt-BR','en-US'))))};
$('cz').onclick=()=>slides(spans.map(s=>s.textContent),r.steps.split('\n'));
$('fv').onclick=()=>toggle('favorites',r.id,fav);$('fz').onclick=()=>toggle('made',r.id,did);
if(pg.length)$('pp').onchange=()=>{$('papel').hidden=!$('pp').checked;$('capa').hidden=$('pp').checked};
$('cp').onclick=()=>navigator.clipboard.writeText(spans.filter(s=>!s.previousElementSibling.checked).map(s=>s.textContent).join('\n')).then(()=>$('cp').textContent=L('Lista copiada','List copied'));
$('pb').onclick=async()=>{$('pb').disabled=true;const photo=await upload($('ft').files[0],'f/'+r.family_id),text=$('tx').value.trim();if(text||photo)ok(await db.from('comments').insert({recipe_id:r.id,text,photo}));route()}}

const tFam=f=>`${L('Família','Family')} ${e(f.name)}`;
async function familias(){const fams=ok(await db.from('families').select('*,members(profiles(*))').order('name'));
show(`<h1>${L('Famílias','Families')}</h1>`+(fams.map(f=>`<h2>${tFam(f)}</h2>${f.members.map(({profiles:p})=>`<article><a href="#/membro/${p.id}">${e(full(p))}</a></article>`).join('')}`).join('')||`<p>${L('Peça um link de convite ao administrador.','Ask the administrator for an invitation link.')}</p>`))}
async function sections(p){const rs=await tudo('recipes','*','title','id'),fav=ok(await db.from('favorites').select('recipe_id').eq('user_id',p.id)).map(x=>x.recipe_id),com=ok(await db.from('comments').select('*,recipes(title)').eq('user_id',p.id));
const links=l=>l.map(r=>`<p><a href="#/receita/${r.id}">${e(r.title)}</a></p>`).join('')||`<p>${L('Nada por aqui ainda.','Nothing here yet.')}</p>`;
return `<h2>${L('Receitas','Recipes')}</h2>${links(rs.filter(r=>r.author==p.id||norm(r.owner)==norm(full(p))))}<h2>${L('Favoritas','Favorites')}</h2>${links(rs.filter(r=>fav.includes(r.id)))}<h2>${L('Comentários','Comments')}</h2>${com.map(c=>`<article><a href="#/receita/${c.recipe_id}">${e(c.recipes.title)}</a><p>${e(c.text)}</p></article>`).join('')||`<p>${L('Nenhum ainda.','None yet.')}</p>`}`}
async function membro(id){const p=ok(await db.from('profiles').select().eq('id',id).single());show(`<h1>${e(full(p))}</h1><p class="pre">${e(p.bio)}</p>${await sections(p)}`)}
function editor(next){return `<label>${L('Nome','First name')}<input id="n" value="${e(me.nome)}"></label><label>${L('Sobrenome','Last name')}<input id="s" value="${e(me.sobrenome)}"></label><label>${L('Sobre mim','About me')}<textarea id="bio">${e(me.bio)}</textarea></label><button onclick="salvar('${next}')">${L('Salvar','Save')}</button>`}
async function salvar(next){ok(await db.from('profiles').update({nome:$('n').value.trim()||me.nome,sobrenome:$('s').value.trim()||me.sobrenome,bio:$('bio').value.trim()}).eq('id',me.id));go(next)}
async function perfil(){const tr=L('Trocar senha','Change password');show(`<h1>${L('Meu perfil','My profile')}</h1>${admin?`<p><a class="botao" href="#/admin">${L('Página do administrador','Administrator page')}</a></p>`:''}${editor('#/perfil')}${await sections(me)}
<h2>${tr}</h2><form id="ts"><label>${L('Senha atual','Current password')}<input id="p0" type="password" required autocomplete="current-password"></label><label>${L('Senha nova (mínimo 8 caracteres)','New password (at least 8 characters)')}<input id="p1" type="password" minlength="8" required autocomplete="new-password"></label><button>${tr}</button></form>`);
$('ts').onsubmit=async v=>{v.preventDefault();const{data:{user}}=await db.auth.getUser(),current_password=$('p0').value;ok(await db.auth.signInWithPassword({email:user.email,password:current_password}));ok(await db.auth.updateUser({password:$('p1').value,current_password}));alert(L('Senha trocada.','Password changed.'));route()}}
function boas(){show(`<h1>${L('Bem-vindo','Welcome')}, ${e(me.nome)}!</h1><p>${L('Conte algo sobre você, se quiser.','Tell us something about yourself, if you like.')}</p>${editor('#/')}<p><a href="#/">${L('Pular','Skip')}</a></p>`)}

// ---- Administrator page ----
async function painel(){if(!admin)return go('#/');
if(!unlocked){const tem=ok(await db.rpc('admin_has_password'));
show(`<h1>${L('Área do administrador','Administrator area')}</h1>${tem?'':`<p>${L('Crie uma senha só para esta página. Ela será pedida toda vez que você entrar aqui.','Create a password just for this page. You will be asked for it every time you come here.')}</p>`}<form id="af"><label>${L('Senha do administrador','Administrator password')}<input id="pw" type="password" required ${tem?'':'minlength="8" autocomplete="new-password"'}></label><button>${tem?L('Entrar','Sign in'):L('Criar senha','Create password')}</button></form>`);
$('af').onsubmit=async v=>{v.preventDefault();const p=$('pw').value;if(!tem)ok(await db.rpc('admin_set_password',{p}));unlocked=!tem||ok(await db.rpc('admin_check',{p}));unlocked?route():alert(L('Senha incorreta.','Wrong password.'))};return}
const fams=ok(await db.from('families').select('*,invites(code),members(user_id,profiles(*))').order('name')),rs=await tudo('recipes','*','title','id'),com=await tudo('comments','*,profiles(*),recipes(title,family_id)','id');
const base=location.origin+location.pathname,fotosDe=l=>[...l.flatMap(fotosReceita),...com.filter(c=>l.some(r=>r.id==c.recipe_id)).map(c=>c.photo)],tLink=L('Link de convite','Invitation link'),del=L('Apagar','Delete');
show(`<h1>${L('Administração','Administration')}</h1><h2>${L('Links de convite','Invitation links')}</h2><p>${L('Mande o link por mensagem. Quem abrir cria a própria conta e entra na família. Nenhum e-mail é enviado.','Send the link in a message. Whoever opens it creates their own account and joins the family. No email is sent.')}</p>
${fams.map(f=>{const i=[f.invites].flat()[0];return `<article data-f="${f.id}"><h2>${tFam(f)}</h2><input readonly class="lk" aria-label="${tLink}" value="${e(base+'#/convite/'+(i?i.code:''))}"><p class="acoes"><button data-a="copiar">${L('Copiar link','Copy link')}</button>${navigator.share?`<button data-a="enviar">${L('Enviar link','Send link')}</button>`:''}<button data-a="novo">${L('Gerar novo link','Make a new link')}</button></p>
${f.members.map(x=>`<div class="pessoa" data-u="${x.user_id}"><span>${e(full(x.profiles))}</span>${x.user_id==me.id?`<small>${L('você','you')}</small>`:`<button data-a="senha">${L('Nova senha','New password')}</button><button data-a="tirar">${L('Remover','Remove')}</button>`}</div>`).join('')}<p><button data-a="apagar">${L('Apagar família','Delete family')}</button></p></article>`}).join('')||`<p>${L('Crie a primeira família abaixo para receber o link.','Create the first family below to get its link.')}</p>`}
<h2>${L('Criar família','Create family')}</h2><form id="cf"><input id="nf" placeholder="${L('Nome da família','Family name')}" aria-label="${L('Nome da família','Family name')}" required><button>${L('Criar e gerar link','Create and get link')}</button></form>
<h2>${L('Cópia de segurança','Backup')}</h2><article><p>${L('Baixa um arquivo com todas as famílias, receitas, fotos e comentários. Guarde fora deste computador também.','Downloads one file with every family, recipe, photo and comment. Keep a copy outside this computer too.')}</p><button id="bk">${L('Exportar tudo','Export everything')}</button>
<p>${L('Importar devolve o que estiver faltando. Nada do que já existe é apagado ou alterado.','Importing puts back whatever is missing. Nothing that already exists is deleted or changed.')}</p><label>${L('Arquivo de backup (.zip)','Backup file (.zip)')}<input id="im" type="file" accept=".zip,application/zip"></label><button id="ib">${L('Importar','Import')}</button><p id="sts" role="status"></p></article>
<h2>${L('Receitas','Recipes')}</h2>${rs.map(r=>`<article><a href="#/editar/${r.id}">${e(r.title)}</a> <button data-r="${r.id}">${del}</button></article>`).join('')||`<p>${L('Nenhuma.','None.')}</p>`}
<h2>${L('Comentários','Comments')}</h2>${com.map(c=>`<article>${e(c.recipes.title)}, ${e(full(c.profiles))}: ${e(c.text)} <button data-c="${c.id}">${del}</button></article>`).join('')||`<p>${L('Nenhum.','None.')}</p>`}`);
$('cf').onsubmit=async v=>{v.preventDefault();const n=$('nf').value.trim();if(n){ok(await db.rpc('create_family',{n}));route()}};
const apagar=async(t,match,l)=>{ok(await db.from(t).delete().match(match));await limpar(l);route()};
const rodar=async f=>ok(await db.from('invites').update({code:crypto.randomUUID().replaceAll('-','')}).eq('family_id',f));
m.querySelectorAll('[data-a]').forEach(b=>b.onclick=async()=>{const art=b.closest('[data-f]'),f=+art.dataset.f,lk=art.querySelector('.lk'),u=b.closest('[data-u]')?.dataset.u,quem=u&&b.parentElement.querySelector('span').textContent,fam=fams.find(x=>x.id==f);
await({copiar:async()=>{await navigator.clipboard.writeText(lk.value);b.textContent=L('Link copiado','Link copied')},
enviar:()=>navigator.share({text:`${L('Você foi convidado para as receitas da família','You are invited to the recipes of the family')} ${fam.name}: ${lk.value}`}).catch(()=>{}),
novo:async()=>{if(await pergunta(L('O link antigo deixará de funcionar. Quem já tem conta continua.','The old link will stop working. People who already have an account stay.'))){await rodar(f);route()}},
tirar:async()=>{if(await pergunta(L(`Remover ${quem}? O link de convite também será trocado.`,`Remove ${quem}? The invitation link will also change.`),L('Sim, remover','Yes, remove'))){ok(await db.from('members').delete().match({family_id:f,user_id:u}));await rodar(f);route()}},
senha:async()=>{const p=prompt(L(`Senha nova para ${quem} (mínimo 8 caracteres). Depois, conte a senha para a pessoa.`,`New password for ${quem} (at least 8 characters). Then tell them the password.`));if(p==null)return;if(p.length<8)return alert(L('Use pelo menos 8 caracteres.','Use at least 8 characters.'));ok(await db.rpc('reset_password',{u,p}));alert(L('Senha trocada.','Password changed.'))},
apagar:async()=>{if(await pergunta(L(`Apagar a família ${fam.name} e TODAS as receitas dela? Não dá para desfazer.`,`Delete the family ${fam.name} and ALL its recipes? This cannot be undone.`),simApagar()))await apagar('families',{id:f},fotosDe(rs.filter(r=>r.family_id==f)))}})[b.dataset.a]()});
m.querySelectorAll('[data-r]').forEach(b=>b.onclick=async()=>{if(await apagarReceita(rs.find(r=>r.id==b.dataset.r)))route()});
m.querySelectorAll('[data-c]').forEach(b=>b.onclick=async()=>{if(await apagarComentario(com.find(c=>c.id==b.dataset.c)))route()});
const ocupado=async f=>{const st=t=>{if($('sts'))$('sts').textContent=t};m.querySelectorAll('button').forEach(b=>b.disabled=true);try{await f(st)}catch(x){st('');throw x}finally{m.querySelectorAll('button').forEach(b=>b.disabled=false)}};
$('bk').onclick=()=>ocupado(exportar);
$('ib').onclick=()=>{const f=$('im').files[0];return f?ocupado(st=>importar(f,st)):alert(L('Escolha primeiro o arquivo de backup.','Choose the backup file first.'))}}

// ---- Backup: a normal .zip holding receitas.json and the photos ----
const CRC=Uint32Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xEDB88320^n>>>1:n>>>1;return n});
const crc=b=>{let c=-1;for(const x of b)c=CRC[(c^x)&255]^c>>>8;return(c^-1)>>>0};
function zipar(files){const parts=[],dir=[];let pos=0;const enc=new TextEncoder();
for(const{name,blob,sum}of files){const nm=enc.encode(name),h=new DataView(new ArrayBuffer(30)),c=new DataView(new ArrayBuffer(46));
h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x800,true);h.setUint16(12,33,true);h.setUint32(14,sum,true);h.setUint32(18,blob.size,true);h.setUint32(22,blob.size,true);h.setUint16(26,nm.length,true);
c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x800,true);c.setUint16(14,33,true);c.setUint32(16,sum,true);c.setUint32(20,blob.size,true);c.setUint32(24,blob.size,true);c.setUint16(28,nm.length,true);c.setUint32(42,pos,true);
parts.push(h.buffer,nm,blob);dir.push(c.buffer,nm);pos+=30+nm.length+blob.size}
const tam=dir.reduce((t,x)=>t+x.byteLength,0),f=new DataView(new ArrayBuffer(22));f.setUint32(0,0x06054b50,true);f.setUint16(8,files.length,true);f.setUint16(10,files.length,true);f.setUint32(12,tam,true);f.setUint32(16,pos,true);
return new Blob([...parts,...dir,f.buffer],{type:'application/zip'})}
async function abrirZip(file){const ruim=()=>new Error(L('este arquivo não é um backup deste site.','this file is not a backup from this site.')),dv=async(a,b)=>new DataView(await file.slice(a,b).arrayBuffer());
const ini=Math.max(0,file.size-65558),t=await dv(ini,file.size);let i=t.byteLength-22;while(i>=0&&t.getUint32(i,true)!=0x06054b50)i--;if(i<0)throw ruim();
const n=t.getUint16(i+10,true),p0=t.getUint32(i+16,true),d=await dv(p0,p0+t.getUint32(i+12,true)),map={};
for(let k=0,p=0;k<n;k++){const nl=d.getUint16(p+28,true);map[new TextDecoder().decode(new Uint8Array(d.buffer,p+46,nl))]={met:d.getUint16(p+10,true),tam:d.getUint32(p+20,true),pos:d.getUint32(p+42,true)};p+=46+nl+d.getUint16(p+30,true)+d.getUint16(p+32,true)}
// If the backup was unzipped and zipped again, everything sits inside a folder.
const json=Object.keys(map).find(k=>/(^|\/)receitas\.json$/.test(k)&&!k.startsWith('__MACOSX'));if(!json)throw ruim();const pre=json.slice(0,-13);
const ler=async(nome,type)=>{const x=map[pre+nome];if(!x)return null;const h=await dv(x.pos,x.pos+30),a=x.pos+30+h.getUint16(26,true)+h.getUint16(28,true),b=file.slice(a,a+x.tam);
return x.met?new Response(b.stream().pipeThrough(new DecompressionStream('deflate-raw')),{headers:{'content-type':type}}).blob():b.slice(0,b.size,type)};
const dados=JSON.parse(await(await ler('receitas.json','application/json')).text());if(dados.formato!=1||!Array.isArray(dados.recipes))throw ruim();return{dados,ler}}

async function exportar(st){st(L('Lendo as receitas...','Reading the recipes...'));
const dados={formato:1,data:new Date().toISOString(),families:await tudo('families','id,name','id'),people:await tudo('profiles','id,nome,sobrenome,bio','id'),members:await tudo('members','*','family_id','user_id'),recipes:await tudo('recipes','*','id'),comments:await tudo('comments','*','id'),favorites:await tudo('favorites','*','recipe_id','user_id'),made:await tudo('made','*','recipe_id','user_id')};
const paths=[...new Set([...dados.recipes.flatMap(fotosReceita),...dados.comments.map(c=>c.photo)].filter(Boolean))],files=[];let falhas=0;
for(const[i,p]of paths.entries()){st(`${L('Baixando fotos','Downloading photos')}: ${i+1} / ${paths.length}`);const{data}=await db.storage.from('fotos').download(p);
if(data)files.push({name:'fotos/'+p,blob:data,sum:crc(new Uint8Array(await data.arrayBuffer()))});else falhas++}
const j=new Blob([JSON.stringify(dados,null,1)]);files.unshift({name:'receitas.json',blob:j,sum:crc(new Uint8Array(await j.arrayBuffer()))});
const a=document.createElement('a'),h=new Date();a.href=URL.createObjectURL(zipar(files));a.download=`receitas-backup-${h.getFullYear()}-${String(h.getMonth()+1).padStart(2,'0')}-${String(h.getDate()).padStart(2,'0')}.zip`;a.click();
st(L(`Backup pronto: ${dados.recipes.length} receitas e ${paths.length-falhas} fotos.`,`Backup ready: ${dados.recipes.length} recipes and ${paths.length-falhas} photos.`)+(falhas?L(` ATENÇÃO: ${falhas} fotos não puderam ser baixadas. Tente de novo.`,` WARNING: ${falhas} photos could not be downloaded. Try again.`):''))}

async function importar(file,st){st(L('Abrindo o backup...','Opening the backup...'));const{dados,ler}=await abrirZip(file);
let fams=ok(await db.from('families').select('id,name'));const jaR=await tudo('recipes','*','id'),gente=await tudo('profiles','*','id');
const nomeF=Object.fromEntries(dados.families.map(f=>[f.id,f.name])),achaF=n=>fams.find(f=>norm(f.name)==norm(n));
const chave=(r,f)=>[norm(f),norm(r.title),norm(r.owner),r.year||''].join('|'),tem=new Set(jaR.map(r=>chave(r,fams.find(f=>f.id==r.family_id)?.name)));
const novas=dados.recipes.filter(r=>!tem.has(chave(r,nomeF[r.family_id]))),novasF=dados.families.filter(f=>!achaF(f.name));
if(!novas.length&&!novasF.length){st(L('Nada para importar: tudo deste backup já está no site.','Nothing to import: everything in this backup is already on the site.'));return}
if(!await pergunta(L(`Importar ${novas.length} receitas? ${dados.recipes.length-novas.length} já estão no site e serão puladas.`,`Import ${novas.length} recipes? ${dados.recipes.length-novas.length} are already on the site and will be skipped.`)))return st('');
for(const f of novasF)if(!achaF(f.name)){ok(await db.rpc('create_family',{n:f.name}));fams=ok(await db.from('families').select('id,name'))}
// Match people by account first, then by name (for relatives who made new accounts).
const antigo=Object.fromEntries(dados.people.map(p=>[p.id,p])),quem=id=>gente.find(p=>p.id==id)?.id||(antigo[id]&&gente.find(p=>norm(full(p))==norm(full(antigo[id])))?.id);
let semFoto=0,n=0;
for(const r of novas){st(`${L('Importando','Importing')}: ${++n} / ${novas.length}`);const fam=achaF(nomeF[r.family_id]).id,subidas=[];
const foto=async p=>{if(!p)return null;const b=await ler('fotos/'+p,'image/jpeg');if(!b){semFoto++;return null}const x=await guardar(b,'f/'+fam);subidas.push(x);return x};
let nova;try{const{id,family_id,author,photo,paper,...resto}=r,pg=[];const capa=await foto(photo);for(const p of paginas(r)){const x=await foto(p);if(x)pg.push(x)}
nova=ok(await db.from('recipes').insert({...resto,family_id:fam,author:quem(author)||me.id,photo:capa,paper:pg.join('\n')||null}).select().single());
for(const c of dados.comments.filter(c=>c.recipe_id==r.id)){const u=quem(c.user_id);ok(await db.from('comments').insert({recipe_id:nova.id,user_id:u||me.id,text:u?c.text:`${full(antigo[c.user_id])||exMembro()}: ${c.text||''}`,photo:await foto(c.photo)}))}
for(const t of['favorites','made']){const us=new Set(dados[t].filter(x=>x.recipe_id==r.id).map(x=>quem(x.user_id)).filter(Boolean));for(const user_id of us)ok(await db.from(t).insert({recipe_id:nova.id,user_id}))}
}catch(x){if(nova)await db.from('recipes').delete().eq('id',nova.id);await limpar(subidas);
if(/row-level security/i.test(x.message))throw new Error(L('execute o arquivo atualizacao.sql no Supabase e tente de novo.','run the atualizacao.sql file in Supabase and try again.'));throw x}}
alert(L(`Pronto: ${novas.length} receitas importadas.`,`Done: ${novas.length} recipes imported.`)+(semFoto?L(` ${semFoto} fotos não estavam no backup.`,` ${semFoto} photos were not in the backup.`):''));route()}

function slides(ings,steps){let n=0;const d=document.createElement('div'),done={};d.id='cook';document.body.append(d);navigator.wakeLock?.request('screen').then(l=>window.trava=l).catch(()=>{});
const sai=()=>{window.trava?.release();d.remove()};
const draw=()=>{d.innerHTML=`<p>${n+1} ${L('de','of')} ${steps.length+1}</p><h1>${n?L('Passo','Step')+' '+n:L('Ingredientes','Ingredients')}</h1>${(n?[steps[n-1]]:ings).map((x,i)=>`<label style="display:block"><input type="checkbox" data-k="${n}-${i}" ${done[n+'-'+i]?'checked':''}> ${e(x)}</label>`).join('')}${n?`<button id="v">${L('Voltar','Back')}</button>`:''}<button id="p">${n<steps.length?L('Próximo','Next'):L('Terminar','Finish')}</button><button id="x">${L('Sair','Exit')}</button>`;
d.querySelectorAll('input').forEach(c=>c.onchange=()=>done[c.dataset.k]=c.checked);if(n)d.querySelector('#v').onclick=()=>{n--;draw()};d.querySelector('#p').onclick=()=>n<steps.length?(n++,draw()):sai();d.querySelector('#x').onclick=sai};draw()}

// Command+A (Mac) or Ctrl+A (Windows) opens the administrator page with the invite links.
addEventListener('keydown',v=>{if((v.metaKey||v.ctrlKey)&&v.key.toLowerCase()=='a'&&(admin||!me)&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){v.preventDefault();unlocked=false;go('#/admin')}});
let atual=location.hash;
async function mudou(){const alvo=location.hash;if(alvo==atual)return;
if(sujo()){location.hash=atual;if(await podeSair())location.hash=alvo;return}
atual=alvo;document.getElementById('dlg')?.close();document.getElementById('cook')?.remove();route()}
addEventListener('hashchange',mudou);route();
