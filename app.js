const m=document.getElementById('m');
const cfgErro=/SEU-PROJETO|SUA-CHAVE/.test(SUPABASE_URL+SUPABASE_KEY)?'Falta preencher o arquivo config.js com o endereço e a chave pública do Supabase.':/^sb_secret_/.test(SUPABASE_KEY.trim())?'A chave no config.js é a SECRETA. Troque pela chave pública (sb_publishable_) e apague a secreta no Supabase.':'';
if(cfgErro){m.innerHTML='<h1>Quase pronto</h1><p id="cfg"></p>';document.getElementById('cfg').textContent=cfgErro;throw new Error(cfgErro)}
const db=supabase.createClient(new URL(SUPABASE_URL.trim()).origin,SUPABASE_KEY.trim());
const CATS=['Entradas','Pratos principais','Massas','Sobremesas','Pães e bolos','Bebidas','Festas'];
let me=null,admin=false,unlocked=false;
const e=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const ok=r=>{if(r.error)throw r.error;return r.data};
const $=id=>document.getElementById(id);
const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const full=p=>p?p.nome+' '+p.sobrenome:'';
const img=(p,cls='',alt='')=>p?`<img data-p="${e(p)}" class="${cls}" alt="${alt}">`:'';
const go=h=>{location.hash==h?route():location.hash=h};
const urls={};
async function fotos(box){const imgs=[...box.querySelectorAll('img[data-p]')],now=Date.now(),falta=[...new Set(imgs.map(i=>i.dataset.p))].filter(p=>!(urls[p]?.t>now));
if(falta.length){const{data}=await db.storage.from('fotos').createSignedUrls(falta,3600);(data||[]).forEach(d=>{if(d.signedUrl)urls[d.path]={u:d.signedUrl,t:now+3e6}})}
imgs.forEach(i=>{const x=urls[i.dataset.p];if(x)i.src=x.u})}
function show(html){m.innerHTML=html;fotos(m);scrollTo(0,0)}
const limpar=async l=>{l=l.filter(Boolean);if(l.length)await db.storage.from('fotos').remove(l)};
const MSG=[[/invalid login/i,'E-mail ou senha incorretos.'],[/already registered/i,'Este e-mail já tem conta. Toque em "Já tenho conta".'],[/database error saving/i,'Este convite não vale mais. Peça um novo link.'],[/failed to fetch|networkerror|load failed/i,'Sem conexão com o banco de dados. Confira a internet. Se continuar, o projeto pode estar pausado no Supabase.'],[/schema cache/i,'O banco de dados ainda não foi preparado. Execute o schema.sql no Supabase.'],[/password/i,'O Supabase recusou a senha. Use uma senha mais forte e confira a senha atual.'],[/decoded|image/i,'Não consegui abrir essa foto. Envie em JPG ou PNG.'],[/JSON object requested|0 rows/i,'Esta página não existe mais ou você não tem acesso.']];
const erro=x=>{const t=x?.message||String(x);return MSG.find(([k])=>k.test(t))?.[1]||'Não foi possível concluir: '+t};
addEventListener('unhandledrejection',v=>{m.querySelectorAll('button').forEach(b=>b.disabled=false);alert(erro(v.reason))});
async function upload(input,folder){const f=input.files[0];if(!f)return null;
const b=await createImageBitmap(f),k=Math.min(1,1600/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=b.width*k;c.height=b.height*k;c.getContext('2d').drawImage(b,0,0,c.width,c.height);
const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.8)),path=folder+'/'+crypto.randomUUID()+'.jpg';ok(await db.storage.from('fotos').upload(path,blob,{contentType:'image/jpeg'}));return path}
async function sair(){await db.auth.signOut();unlocked=admin=false;me=null;go('#/')}

async function login(page,arg,novo){document.querySelector('header').hidden=true;
const setup=ok(await db.rpc('needs_setup')),fam=!setup&&page=='convite'?ok(await db.rpc('invite_family',{c:arg||''})):null;
if(page=='convite'&&!setup&&!fam)return show('<h1>Convite vencido</h1><p>Este link de convite não vale mais. Peça um novo a quem convidou você.</p><p><a href="#/">Já tenho conta</a></p>');
novo=setup||(fam&&novo!==false);
show(`<h1>${setup?'Primeiro acesso':novo?'Criar sua conta':'Entrar'}</h1>${setup?'<p>Crie a conta do administrador. Só a primeira conta vira administradora.</p>':fam?`<p class="faixa">Convite: família ${e(fam)}</p>`:''}
<form id="lf">${novo?'<label>Nome<input id="n" required autocomplete="given-name"></label><label>Sobrenome<input id="s" required autocomplete="family-name"></label>':''}<label>E-mail<input id="em" type="email" required autocomplete="email"></label><label>Senha${novo?' (mínimo 8 caracteres)':''}<input id="pw" type="password" required ${novo?'minlength="8" autocomplete="new-password"':'autocomplete="current-password"'}></label><button>${novo?'Criar conta':'Entrar'}</button></form>
${fam?`<p><a id="t">${novo?'Já tenho conta':'Quero criar minha conta'}</a></p>`:setup?'':'<p>Para criar uma conta, abra o link de convite que você recebeu. Esqueceu a senha? Peça uma nova ao administrador.</p>'}`);
if(fam)$('t').onclick=()=>login(page,arg,!novo);
$('lf').onsubmit=async v=>{v.preventDefault();$('lf').querySelector('button').disabled=true;const email=$('em').value.trim(),password=$('pw').value;
if(!novo){ok(await db.auth.signInWithPassword({email,password}));return route()}
const d=ok(await db.auth.signUp({email,password,options:{data:{nome:$('n').value.trim(),sobrenome:$('s').value.trim(),convite:arg||''}}}));
if(!d.session){alert('A conta foi criada, mas o Supabase está pedindo confirmação por e-mail. Desligue "Confirm email" no Supabase, apague essa conta em Authentication > Users e tente de novo.');return route()}
go(setup?'#/admin':'#/boas')}}

async function route(){try{const [,page='',arg]=location.hash.split('/');
const{data:{session}}=await db.auth.getSession();
if(!session)return await login(page,arg);
if(page=='convite'){const{error}=await db.rpc('join_family',{c:arg||''});if(error)alert('Este convite não vale mais. Peça um novo link.');return go('#/')}
const p=ok(await db.from('profiles').select().eq('id',session.user.id).maybeSingle());if(!p){await db.auth.signOut();return await login()}
me=p;admin=ok(await db.rpc('is_admin'));
document.querySelector('header').hidden=false;
await({'':home,nova:form,editar:form,receita:ver,familias,membro,perfil,boas,admin:painel}[page]||home)(arg)
}catch(x){show('<h1>Algo deu errado</h1><p id="er"></p><p><a href="#/">Voltar ao início</a></p>');$('er').textContent=erro(x);console.error(x)}}

async function home(){const fams=ok(await db.from('families').select().order('name')),rs=ok(await db.from('recipes').select().order('title'));
show(`<h1>Livro de receitas</h1><p><a class="botao" href="#/nova">+ Adicionar receita</a></p>
<select id="ff" aria-label="Família"><option value="">Todas as minhas famílias</option>${fams.map(f=>`<option value="${f.id}">${e(f.name)}</option>`).join('')}</select>
<select id="fc" aria-label="Categoria"><option value="">Todas as categorias</option>${CATS.map(c=>`<option>${c}</option>`).join('')}</select>
<select id="fo" aria-label="Ordenar"><option value="az">Ordem alfabética (A a Z)</option><option value="novo">Ano: mais recentes primeiro</option><option value="velho">Ano: mais antigas primeiro</option></select>
<input id="fq" placeholder="Buscar pelo nome"><input id="fi" placeholder="Buscar por ingredientes (ex.: ovo, leite)"><div class="grade" id="g"></div>`);
const list=()=>{const l=rs.filter(r=>(!$('ff').value||r.family_id==$('ff').value)&&(!$('fc').value||r.category==$('fc').value)&&norm(r.title).includes(norm($('fq').value))&&$('fi').value.split(',').every(x=>norm(r.ingredients).includes(norm(x)))),o=$('fo').value,az=(a,b)=>a.title.localeCompare(b.title,'pt-BR');
// Recipes without a year always go last when sorting by year.
l.sort((a,b)=>o=='az'?az(a,b):(!a.year-!b.year)||(o=='novo'?b.year-a.year:a.year-b.year)||az(a,b));
$('g').innerHTML=l.map(r=>`<article class="${r.photo?'comfoto':''}">${img(r.photo)}<h2><a href="#/receita/${r.id}">${e(r.title)}</a></h2>${e(r.category)}<br>Receita de ${e(r.owner)} ${r.year||''}</article>`).join('')||`<p>${rs.length?'Nenhuma receita encontrada.':'Nenhuma receita ainda. Adicione a primeira!'}</p>`;
fotos($('g'))};
['ff','fc','fo','fq','fi'].forEach(i=>$(i).oninput=list);list()}

function mais(id){const x=$(id).lastElementChild.cloneNode(true);x.value='';$(id).append(x);x.focus()}
async function form(id){const fams=ok(await db.from('families').select()),r=id?ok(await db.from('recipes').select().eq('id',id).single()):{};
if(!fams.length)return show(`<h1>Nova receita</h1><p>${admin?'Primeiro crie uma família na <a href="#/admin">página do administrador</a>.':'Você precisa de um convite para uma família.'}</p>`);
const boxes=(k,tag,v)=>(v||'').split('\n').map(x=>tag=='input'?`<input name="${k}" value="${e(x)}">`:`<textarea name="${k}">${e(x)}</textarea>`).join('');
show(`<h1>${id?'Editar':'Nova'} receita</h1><label>Família<select id="fam" ${id?'disabled':''}>${fams.map(f=>`<option value="${f.id}" ${f.id==r.family_id?'selected':''}>${e(f.name)}</option>`).join('')}</select></label>
<label>Categoria<select id="cat">${CATS.map(c=>`<option ${c==r.category?'selected':''}>${c}</option>`).join('')}</select></label>
<label>Nome da receita<input id="ti" value="${e(r.title)}"></label><label>De quem é a receita<input id="ow" value="${e(r.owner)}"></label><label>Ano<input id="yr" type="number" value="${r.year||''}"></label>
<label>A história por trás<textarea id="st">${e(r.story)}</textarea></label><label>Porções<input id="sv" type="number" min="1" value="${r.servings||4}"></label>
<h2>Ingredientes</h2><div id="ing">${boxes('ing','input',r.ingredients)}</div><button onclick="mais('ing')">+ Adicionar ingrediente</button>
<h2>Modo de preparo</h2><div id="stp">${boxes('stp','textarea',r.steps)}</div><button onclick="mais('stp')">+ Adicionar passo</button>
<label>Foto de capa<input id="f1" type="file" accept="image/*"></label><label>Receita no papel<input id="f2" type="file" accept="image/*"></label><button id="b">Salvar receita</button>`);
$('b').onclick=async()=>{const lines=k=>[...$(k).children].map(x=>x.value.replace(/\s+/g,' ').trim()).filter(Boolean).join('\n');
const d={title:$('ti').value.trim(),owner:$('ow').value.trim(),year:+$('yr').value||null,category:$('cat').value,story:$('st').value.trim(),servings:+$('sv').value||4,ingredients:lines('ing'),steps:lines('stp')};
if(!d.title||!d.owner||!d.ingredients||!d.steps)return alert('Preencha nome, dono, ingredientes e preparo.');
$('b').disabled=true;const fam=id?r.family_id:+$('fam').value;
const p=await upload($('f1'),'f/'+fam),q=await upload($('f2'),'f/'+fam);if(p)d.photo=p;if(q)d.paper=q;
const saved=ok(await(id?db.from('recipes').update(d).eq('id',id):db.from('recipes').insert({...d,family_id:fam})).select().single());await limpar([p&&r.photo,q&&r.paper]);go('#/receita/'+saved.id)}}

async function toggle(t,id,on){ok(on?await db.from(t).delete().match({recipe_id:id,user_id:me.id}):await db.from(t).insert({recipe_id:id}));route()}
async function ver(id){const r=ok(await db.from('recipes').select().eq('id',id).single()),com=ok(await db.from('comments').select('*,profiles(*)').eq('recipe_id',id).order('id')),
made=ok(await db.from('made').select('*,profiles(*)').eq('recipe_id',id)),fav=ok(await db.from('favorites').select().match({recipe_id:id,user_id:me.id})).length>0,did=made.some(x=>x.user_id==me.id),ings=r.ingredients.split('\n');
show(`<h1>${e(r.title)}</h1><p>${r.category?e(r.category)+'. ':''}Receita de ${e(r.owner)} ${r.year||''}</p><button id="cz">Modo cozinha</button> <button id="fv">${fav?'Remover das favoritas':'Favoritar'}</button> <button id="fz">${did?'✓ ':''}Eu fiz! (${made.length})</button> ${admin||r.author==me.id?`<a href="#/editar/${r.id}">Editar</a>`:''}
<p>${made.map(x=>x.profiles?e(full(x.profiles)):'Ex-membro').join(', ')}</p><div id="capa">${img(r.photo,'','Foto da receita')}</div>
${r.paper?`<p><label><input type="checkbox" id="pp"> Ver receita no papel</label></p><div id="papel" hidden>${img(r.paper,'','Receita no papel')}</div>`:''}
${r.story?`<h2>A história</h2><p class="pre">${e(r.story)}</p>`:''}<h2>Ingredientes</h2><label>Porções<input id="pc" type="number" min="1" value="${r.servings}"></label>
<ul>${ings.map(l=>`<li><label><input type="checkbox"> <span class="ig">${e(l)}</span></label></li>`).join('')}</ul><button id="cp">Copiar lista de compras</button>
<h2>Modo de preparo</h2><p class="pre">${e(r.steps)}</p><h2>Quem já fez</h2>
${com.map(c=>`<article>${c.profiles?`<b><a href="#/membro/${c.user_id}">${e(full(c.profiles))}</a></b>`:'<b>Ex-membro</b>'}<p class="pre">${e(c.text)}</p>${img(c.photo)}</article>`).join('')}
<textarea id="tx" placeholder="Como ficou?"></textarea><input id="ft" type="file" accept="image/*"><button id="pb">Publicar comentário</button>`);
const spans=[...m.querySelectorAll('.ig')];
$('pc').oninput=()=>{const k=$('pc').value/r.servings;if(!k)return;spans.forEach((s,i)=>s.textContent=ings[i].replace(/^(\d+ \d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?)/,n=>(+(n.split(' ').reduce((t,x)=>{const[a,b]=x.replace(',','.').split('/');return t+a/(b||1)},0)*k).toFixed(2)).toLocaleString('pt-BR')))};
$('cz').onclick=()=>slides(spans.map(s=>s.textContent),r.steps.split('\n'));
$('fv').onclick=()=>toggle('favorites',r.id,fav);$('fz').onclick=()=>toggle('made',r.id,did);
if(r.paper)$('pp').onchange=()=>{$('papel').hidden=!$('pp').checked;$('capa').hidden=$('pp').checked};
$('cp').onclick=()=>navigator.clipboard.writeText(spans.filter(s=>!s.previousElementSibling.checked).map(s=>s.textContent).join('\n')).then(()=>$('cp').textContent='Lista copiada');
$('pb').onclick=async()=>{$('pb').disabled=true;const photo=await upload($('ft'),'f/'+r.family_id),text=$('tx').value.trim();if(text||photo)ok(await db.from('comments').insert({recipe_id:r.id,text,photo}));route()}}

async function familias(){const fams=ok(await db.from('families').select('*,members(profiles(*))').order('name'));
show('<h1>Famílias</h1>'+(fams.map(f=>`<h2>Família ${e(f.name)}</h2>${f.members.map(({profiles:p})=>`<article><a href="#/membro/${p.id}">${e(full(p))}</a></article>`).join('')}`).join('')||'<p>Peça um link de convite ao administrador.</p>'))}
async function sections(p){const rs=ok(await db.from('recipes').select()),fav=ok(await db.from('favorites').select('recipe_id').eq('user_id',p.id)).map(x=>x.recipe_id),com=ok(await db.from('comments').select('*,recipes(title)').eq('user_id',p.id));
const links=l=>l.map(r=>`<p><a href="#/receita/${r.id}">${e(r.title)}</a></p>`).join('')||'<p>Nada por aqui ainda.</p>';
return `<h2>Receitas</h2>${links(rs.filter(r=>r.author==p.id||norm(r.owner)==norm(full(p))))}<h2>Favoritas</h2>${links(rs.filter(r=>fav.includes(r.id)))}<h2>Comentários</h2>${com.map(c=>`<article><a href="#/receita/${c.recipe_id}">${e(c.recipes.title)}</a><p>${e(c.text)}</p></article>`).join('')||'<p>Nenhum ainda.</p>'}`}
async function membro(id){const p=ok(await db.from('profiles').select().eq('id',id).single());show(`<h1>${e(full(p))}</h1><p class="pre">${e(p.bio)}</p>${await sections(p)}`)}
function editor(next){return `<label>Nome<input id="n" value="${e(me.nome)}"></label><label>Sobrenome<input id="s" value="${e(me.sobrenome)}"></label><label>Sobre mim<textarea id="bio">${e(me.bio)}</textarea></label><button onclick="salvar('${next}')">Salvar</button>`}
async function salvar(next){const d={nome:$('n').value.trim()||me.nome,sobrenome:$('s').value.trim()||me.sobrenome,bio:$('bio').value.trim()};ok(await db.from('profiles').update(d).eq('id',me.id));go(next)}
async function perfil(){show(`<h1>Meu perfil</h1>${admin?'<p><a class="botao" href="#/admin">Página do administrador</a></p>':''}${editor('#/perfil')}${await sections(me)}
<h2>Trocar senha</h2><form id="ts"><label>Senha atual<input id="p0" type="password" required autocomplete="current-password"></label><label>Senha nova (mínimo 8 caracteres)<input id="p1" type="password" minlength="8" required autocomplete="new-password"></label><button>Trocar senha</button></form>`);
$('ts').onsubmit=async v=>{v.preventDefault();const{data:{user}}=await db.auth.getUser(),current_password=$('p0').value;ok(await db.auth.signInWithPassword({email:user.email,password:current_password}));ok(await db.auth.updateUser({password:$('p1').value,current_password}));alert('Senha trocada.');route()}}
function boas(){show(`<h1>Bem-vindo, ${e(me.nome)}!</h1><p>Conte algo sobre você, se quiser.</p>${editor('#/')}<p><a href="#/">Pular</a></p>`)}

async function painel(){if(!admin)return go('#/');
if(!unlocked){const tem=ok(await db.rpc('admin_has_password'));
show(`<h1>Área do administrador</h1>${tem?'':'<p>Crie uma senha só para esta página. Ela será pedida toda vez que você entrar aqui.</p>'}<form id="af"><label>Senha do administrador<input id="pw" type="password" required ${tem?'':'minlength="8" autocomplete="new-password"'}></label><button>${tem?'Entrar':'Criar senha'}</button></form>`);
$('af').onsubmit=async v=>{v.preventDefault();const p=$('pw').value;if(!tem)ok(await db.rpc('admin_set_password',{p}));unlocked=!tem||ok(await db.rpc('admin_check',{p}));unlocked?route():alert('Senha incorreta.')};return}
const fams=ok(await db.from('families').select('*,invites(code),members(user_id,profiles(*))').order('name')),rs=ok(await db.from('recipes').select().order('title')),com=ok(await db.from('comments').select('*,profiles(*),recipes(title,family_id)'));
const base=location.origin+location.pathname,fotosDe=l=>[...l.flatMap(r=>[r.photo,r.paper]),...com.filter(c=>l.some(r=>r.id==c.recipe_id)).map(c=>c.photo)];
show(`<h1>Administração</h1><h2>Links de convite</h2><p>Mande o link por mensagem. Quem abrir cria a própria conta e entra na família. Nenhum e-mail é enviado.</p>
${fams.map(f=>{const i=[f.invites].flat()[0];return `<article data-f="${f.id}"><h2>Família ${e(f.name)}</h2><input readonly class="lk" aria-label="Link de convite" value="${e(base+'#/convite/'+(i?i.code:''))}"><p class="acoes"><button data-a="copiar">Copiar link</button>${navigator.share?'<button data-a="enviar">Enviar link</button>':''}<button data-a="novo">Gerar novo link</button></p>
${f.members.map(x=>`<div class="pessoa" data-u="${x.user_id}"><span>${e(full(x.profiles))}</span>${x.user_id==me.id?'<small>você</small>':'<button data-a="senha">Nova senha</button><button data-a="tirar">Remover</button>'}</div>`).join('')}<p><button data-a="apagar">Apagar família</button></p></article>`}).join('')||'<p>Crie a primeira família abaixo para receber o link.</p>'}
<h2>Criar família</h2><form id="cf"><input id="nf" placeholder="Nome da família" aria-label="Nome da família" required><button>Criar e gerar link</button></form>
<h2>Receitas</h2>${rs.map(r=>`<article><a href="#/editar/${r.id}">${e(r.title)}</a> <button data-r="${r.id}">Apagar</button></article>`).join('')||'<p>Nenhuma.</p>'}
<h2>Comentários</h2>${com.map(c=>`<article>${e(c.recipes.title)}, ${e(full(c.profiles))}: ${e(c.text)} <button data-c="${c.id}">Apagar</button></article>`).join('')||'<p>Nenhum.</p>'}
<h2>Cópia de segurança</h2><button id="bk">Baixar textos (sem fotos)</button>`);
$('cf').onsubmit=async v=>{v.preventDefault();const n=$('nf').value.trim();if(n){ok(await db.rpc('create_family',{n}));route()}};
const apagar=async(t,match,l)=>{ok(await db.from(t).delete().match(match));await limpar(l);route()};
const rodar=async f=>ok(await db.from('invites').update({code:crypto.randomUUID().replaceAll('-','')}).eq('family_id',f));
m.querySelectorAll('[data-a]').forEach(b=>b.onclick=async()=>{const art=b.closest('[data-f]'),f=+art.dataset.f,lk=art.querySelector('.lk'),u=b.closest('[data-u]')?.dataset.u,quem=u&&b.parentElement.querySelector('span').textContent,fam=fams.find(x=>x.id==f);
({copiar:async()=>{await navigator.clipboard.writeText(lk.value);b.textContent='Link copiado'},
enviar:()=>navigator.share({text:`Você foi convidado para as receitas da família ${fam.name}: ${lk.value}`}).catch(()=>{}),
novo:async()=>{if(confirm('O link antigo deixará de funcionar. Quem já tem conta continua.')){await rodar(f);route()}},
tirar:async()=>{if(confirm(`Remover ${quem}? O link de convite também será trocado.`)){ok(await db.from('members').delete().match({family_id:f,user_id:u}));await rodar(f);route()}},
senha:async()=>{const p=prompt(`Senha nova para ${quem} (mínimo 8 caracteres). Depois, conte a senha para a pessoa.`);if(p==null)return;if(p.length<8)return alert('Use pelo menos 8 caracteres.');ok(await db.rpc('reset_password',{u,p}));alert('Senha trocada.')},
apagar:async()=>{if(confirm(`Apagar a família ${fam.name} e TODAS as receitas dela? Não dá para desfazer.`))await apagar('families',{id:f},fotosDe(rs.filter(r=>r.family_id==f)))}})[b.dataset.a]()});
m.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{if(confirm('Apagar esta receita de forma permanente?'))return apagar('recipes',{id:+b.dataset.r},fotosDe(rs.filter(r=>r.id==b.dataset.r)))});
m.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{if(confirm('Apagar este comentário?'))return apagar('comments',{id:+b.dataset.c},[com.find(c=>c.id==b.dataset.c).photo])});
$('bk').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({families:fams.map(f=>({id:f.id,name:f.name,members:f.members.map(x=>full(x.profiles))})),recipes:rs,comments:com.map(({profiles,recipes,...c})=>({...c,by:full(profiles),recipe:recipes.title}))},null,1)]));a.download='receitas-backup.json';a.click()}}

function slides(ings,steps){let n=0;const d=document.createElement('div'),done={};d.id='cook';document.body.append(d);navigator.wakeLock?.request('screen').then(l=>window.trava=l).catch(()=>{});
const sai=()=>{window.trava?.release();d.remove()};
const draw=()=>{d.innerHTML=`<p>${n+1} de ${steps.length+1}</p><h1>${n?'Passo '+n:'Ingredientes'}</h1>${(n?[steps[n-1]]:ings).map((x,i)=>`<label style="display:block"><input type="checkbox" data-k="${n}-${i}" ${done[n+'-'+i]?'checked':''}> ${e(x)}</label>`).join('')}${n?'<button id="v">Voltar</button>':''}<button id="p">${n<steps.length?'Próximo':'Terminar'}</button><button id="x">Sair</button>`;
d.querySelectorAll('input').forEach(c=>c.onchange=()=>done[c.dataset.k]=c.checked);if(n)d.querySelector('#v').onclick=()=>{n--;draw()};d.querySelector('#p').onclick=()=>n<steps.length?(n++,draw()):sai();d.querySelector('#x').onclick=sai};draw()}

// Command+A (Mac) or Ctrl+A (Windows) opens the administrator page with the invite links.
addEventListener('keydown',v=>{if((v.metaKey||v.ctrlKey)&&v.key.toLowerCase()=='a'&&(admin||!me)&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){v.preventDefault();unlocked=false;go('#/admin')}});
addEventListener('hashchange',()=>{document.getElementById('cook')?.remove();route()});route();
