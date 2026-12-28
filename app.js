const db=supabase.createClient(CFG.url,CFG.key);
const app=document.getElementById('app'),nav=document.getElementById('nav');
let me=null,recovering=false;
const h=(tag,props={},...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids.flat().filter(Boolean));return e};
const say=t=>document.getElementById('msg').textContent=t;
const ok=({data,error})=>{if(error)throw error;return data};
const btn=(label,fn)=>{const b=h('button',{type:'button',textContent:label});b.onclick=async()=>{b.disabled=true;say('Working…');try{say('');await fn()}catch(e){say(e.message)}b.disabled=false};return b};
const input=(placeholder,type='text')=>h('input',{placeholder,type,ariaLabel:placeholder});
const staff=()=>me&&me.role!=='student';

function auth(){
  const name=input('Full name (sign up only)'),email=input('Email','email'),pass=input('Password (8+ characters)','password');
  app.replaceChildren(h('section',{},h('h1',{textContent:'Sign in'}),name,email,pass,
    btn('Log in',async()=>{ok(await db.auth.signInWithPassword({email:email.value,password:pass.value}))}),' ',
    btn('Sign up',async()=>{if(pass.value.length<8)throw Error('Password needs 8+ characters');ok(await db.auth.signUp({email:email.value,password:pass.value,options:{data:{name:name.value},emailRedirectTo:location.origin}}));say('Check your email to confirm.')}),' ',
    btn('Reset password',async()=>{ok(await db.auth.resetPasswordForEmail(email.value,{redirectTo:location.origin}));say('Reset link sent.')})));
}
function newPassword(){
  const p=input('New password','password');
  app.replaceChildren(h('section',{},p,btn('Save password',async()=>{if(p.value.length<8)throw Error('Password needs 8+ characters');ok(await db.auth.updateUser({password:p.value}));recovering=false;await home();say('Password saved.')})));
}
async function home(){
  const topics=ok(await db.from('topics').select('*').order('subject').order('title'));
  const search=input('Search subject, topic or subtopic'),list=h('div');
  const draw=()=>{const q=search.value.toLowerCase();const found=topics.filter(t=>`${t.subject} ${t.title} ${t.subtopic}`.toLowerCase().includes(q));
    list.replaceChildren(...(found.length?found.map(t=>h('section',{},h('h3',{textContent:`${t.subject}: ${t.title}`}),h('p',{textContent:t.subtopic+(t.published?'':' (draft)')}),btn('Open',()=>topic(t)))):[h('p',{textContent:'No topics yet.'})]))};
  search.oninput=draw;draw();
  app.replaceChildren(staff()?creator():'',search,list,btn('My quiz results',results));
}
function creator(){
  const s=input('Subject'),t=input('Topic'),st=input('Subtopic'),lang=input('Language');lang.value='English';
  const level=h('select',{ariaLabel:'Difficulty'},['easy','medium','hard'].map(x=>h('option',{textContent:x})));
  return h('section',{},h('h2',{textContent:'Generate a topic'}),s,t,st,lang,level,btn('Generate draft',async()=>{
    if(!s.value.trim()||!t.value.trim())throw Error('Subject and topic are required');
    say('Generating. This can take a minute…');
    const {error}=await db.functions.invoke('generate',{body:{subject:s.value,title:t.value,subtopic:st.value,language:lang.value,level:level.value}});
    if(error){const d=await error.context?.json?.().catch(()=>null);throw Error(d?.error||error.message)}
    await home();say('Draft created. Review it before publishing.')}));
}
async function topic(t){
  const art=h('article',{},h('h1',{textContent:t.title}),h('p',{textContent:`${t.subject} / ${t.subtopic}`}),h('div',{className:'text',textContent:t.body}));
  const tools=h('div',{className:'noprint'},btn('Back',home),' ',btn('Print or save PDF',()=>print()),' ',
    btn('Play audio',()=>{speechSynthesis.cancel();t.body.match(/[^.!?\n]+[.!?]*/g)?.forEach(x=>speechSynthesis.speak(new SpeechSynthesisUtterance(x)))}),' ',
    btn('Pause',()=>speechSynthesis.pause()),' ',btn('Resume',()=>speechSynthesis.resume()),' ',btn('Stop',()=>speechSynthesis.cancel()),' ',btn('Take quiz',()=>quiz(t)));
  if(/^https:\/\//.test(t.video_url||''))tools.append(h('p',{},h('a',{href:t.video_url,target:'_blank',rel:'noopener',textContent:'Watch video'})));
  app.replaceChildren(art,tools);
  if(staff()&&(me.role==='admin'||t.owner===me.id))await editor(t,tools);
}
async function editor(t,tools){
  const body=h('textarea',{rows:12,value:t.body}),video=input('Video link (https)');video.value=t.video_url||'';
  const qs=ok(await db.from('questions').select('*').eq('topic_id',t.id).order('id'));
  const save=published=>async()=>{const d=ok(await db.from('topics').update({body:body.value,video_url:video.value,published}).eq('id',t.id).select().single());await topic(d);say(published?'Published.':'Saved as draft.')};
  tools.append(h('section',{},h('h2',{textContent:'Faculty review'}),body,video,btn('Save draft',save(false)),' ',btn('Publish',save(true)),' ',
    btn('Delete topic',async()=>{if(confirm('Delete this topic, its questions and results?')){ok(await db.from('topics').delete().eq('id',t.id));await home()}}),
    qs.map((q,i)=>h('p',{className:'text',textContent:`${i+1}. ${q.prompt}\n${q.options.map((o,j)=>(j===q.answer?'✔ ':'• ')+o).join('\n')}`},h('br'),btn('Remove question',async()=>{ok(await db.from('questions').delete().eq('id',q.id));await topic(t)})))));
}
async function quiz(t){
  speechSynthesis.cancel();
  const qs=ok(await db.rpc('get_quiz',{t:t.id}));
  if(!qs.length)return say('No questions for this topic.');
  const boxes=qs.map((q,i)=>h('section',{},h('p',{textContent:`${i+1}. ${q.prompt}`}),q.options.map((o,j)=>h('label',{},h('input',{type:'radio',name:'q'+q.id,value:j}),' '+o))));
  app.replaceChildren(h('h1',{textContent:t.title}),...boxes,btn('Submit answers',async()=>{
    const a={};for(const q of qs){const c=app.querySelector(`[name="q${q.id}"]:checked`);if(!c)throw Error('Answer every question');a[q.id]=Number(c.value)}
    const r=ok(await db.rpc('submit_quiz',{t:t.id,a}));
    app.replaceChildren(h('h1',{textContent:`Score: ${r.score} / ${r.total}`}),...r.review.map(x=>h('section',{},h('p',{textContent:x.prompt}),h('p',{textContent:'Correct answer: '+x.correct}),h('p',{textContent:x.explanation}))),btn('Back',home))}),' ',btn('Cancel',home));
}
async function results(){
  const rows=ok(await db.from('attempts').select('score,total,created_at,user_id,topics(title),profiles(name)').order('created_at',{ascending:false}).limit(200));
  app.replaceChildren(h('h1',{textContent:'Quiz results'}),...(rows.length?rows.map(r=>h('section',{textContent:`${staff()?r.profiles?.name+' | ':''}${r.topics?.title}: ${r.score}/${r.total} on ${new Date(r.created_at).toLocaleDateString()}`})):[h('p',{textContent:'No attempts yet.'})]),btn('Back',home));
}
async function start(session){
  try{
    nav.replaceChildren();me=null;
    if(!session)return auth();
    me=ok(await db.from('profiles').select('*').eq('id',session.user.id).single());
    nav.append(btn(`Log out (${me.role})`,async()=>{speechSynthesis.cancel();ok(await db.auth.signOut())}));
    recovering?newPassword():await home();
  }catch(e){app.textContent='';say('Could not load: '+e.message+'. Did you run schema.sql?')}
}
let uid;
db.auth.onAuthStateChange((ev,s)=>{if(ev==='PASSWORD_RECOVERY')recovering=true;else if(s?.user.id===uid&&ev!=='INITIAL_SESSION')return;uid=s?.user.id;setTimeout(()=>start(s),0)});
