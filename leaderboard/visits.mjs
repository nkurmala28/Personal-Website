// The visitor count: one row a day, three numbers in it. Nothing about who came is received or stored.
export const START = 0;   // the first visitor is NO. 1: the ring shows how many different people have been here

const today = () => new Date().toISOString().slice(0, 10);

export async function addVisit(db, body) {
  const first = body.first === true, fresh = first || body.today === true;
  await db.prepare('INSERT INTO visits(day,visits,people,fresh) VALUES(?,1,?,?) ON CONFLICT(day) DO UPDATE SET visits=visits+1, people=people+excluded.people, fresh=fresh+excluded.fresh').bind(today(), fresh ? 1 : 0, first ? 1 : 0).run();
  const all = await db.prepare('SELECT COALESCE(SUM(fresh),0) AS n FROM visits').first();
  return { number: START + all.n };
}

export async function readVisits(db) {
  const total = await db.prepare('SELECT COALESCE(SUM(visits),0) AS visits, COALESCE(SUM(fresh),0) AS people, MIN(day) AS since FROM visits').first();
  const days = (await db.prepare('SELECT day, visits, people, fresh FROM visits ORDER BY day DESC LIMIT 60').all()).results;
  return { today: today(), start: START, total, days };
}

// The owner's page. It holds no numbers itself: they come only after the right password.
export const page = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Visitors</title>
<style>
:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;background:#10151d;color:#eef1f5;font:15px/1.5 system-ui,-apple-system,sans-serif}main{max-width:760px;margin:0 auto;padding:32px 20px 60px}h1{font-size:22px;margin:0 0 20px}h2{font-size:14px;font-weight:600;margin:32px 0 12px}
form{display:flex;gap:8px;flex-wrap:wrap}input,button{font:inherit;font-size:16px;padding:10px 12px;border-radius:8px;border:1px solid #3a4553;background:#171e29;color:inherit}button{cursor:pointer}#msg{color:#aab4c0;min-height:1.5em}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:20px}.tiles div{border-top:1px solid #2c3542;padding-top:10px}.tiles span{display:block;color:#aab4c0;font-size:13px}.tiles b{font-size:30px;font-weight:600;line-height:1.2}
#plot{position:relative;padding-left:34px}#bars{position:relative;height:150px;display:flex;border-bottom:1px solid #3a4553}.tick{position:absolute;left:0;right:0;border-top:1px solid #232c38;color:#aab4c0;font-size:11px;line-height:1}.tick i{position:absolute;left:-34px;top:-6px;width:28px;text-align:right;font-style:normal}
.bar{position:relative;flex:1;display:flex;align-items:flex-end;justify-content:center;padding:0 1px;background:none;border:0;border-radius:0;height:100%;outline-offset:-1px}.bar i{display:block;width:100%;max-width:24px;background:#c98f2c;border-radius:4px 4px 0 0}.bar:hover i,.bar:focus i{background:#e6b356}
#ends{display:flex;justify-content:space-between;padding-left:34px;color:#aab4c0;font-size:12px;margin-top:6px}#tip{position:absolute;top:-8px;transform:translate(-50%,-100%);background:#1d2633;border:1px solid #3a4553;border-radius:8px;padding:6px 10px;font-size:12px;white-space:nowrap;pointer-events:none}#tip b{display:block;font-size:14px}
table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}th,td{text-align:right;padding:7px 0;border-bottom:1px solid #232c38}th{color:#aab4c0;font-weight:500;font-size:13px}th:first-child,td:first-child{text-align:left}[hidden]{display:none!important}
</style><main><h1>Visitors to the watch</h1><form id="ask"><input id="key" type="password" autocomplete="current-password" aria-label="Password" placeholder="Password" required><button>Show</button></form><p id="msg" role="status"></p>
<section id="out" hidden><div class="tiles"><div><span>Different visitors so far</span><b id="t1"></b></div><div><span>Visits so far</span><b id="t2"></b></div><div><span>Visitors today</span><b id="t3"></b></div><div><span>On the watch</span><b id="t4"></b></div></div>
<h2>Visitors per day, last 30 days</h2><div id="plot"><div id="bars"></div><div id="tip" hidden><b></b><span></span></div></div><div id="ends"><span></span><span></span></div>
<h2>Day by day</h2><table><thead><tr><th scope="col">Day</th><th scope="col">Visits</th><th scope="col">Visitors</th><th scope="col">New</th></tr></thead><tbody></tbody></table><p style="color:#aab4c0;font-size:13px">Days follow UTC. One person on a phone and a laptop counts as two.</p></section></main>
<script>
const $=id=>document.getElementById(id),num=n=>n.toLocaleString('en-US'),name=d=>new Date(d+'T00:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
function draw(s){const by=Object.fromEntries(s.days.map(d=>[d.day,d])),now=Date.parse(s.today+'T00:00:00Z'),list=Array.from({length:30},(_,i)=>{const day=new Date(now-(29-i)*864e5).toISOString().slice(0,10);return by[day]||{day,visits:0,people:0,fresh:0}});
$('t1').textContent=num(s.total.people);$('t2').textContent=num(s.total.visits);$('t3').textContent=num(list[29].people);$('t4').textContent='No. '+(s.start+s.total.people);
const top=Math.max(4,...list.map(d=>d.people)),unit=10**Math.floor(Math.log10(top/2)),step=[1,2,5,10].map(k=>k*unit).find(k=>k>=top/3)||top,max=Math.ceil(top/step)*step,bars=$('bars');bars.replaceChildren();
for(let v=step;v<=max;v+=step){const t=document.createElement('div'),l=document.createElement('i');t.className='tick';t.style.bottom=v/max*100+'%';l.textContent=num(v);t.append(l);bars.append(t)}
list.forEach(d=>{const b=document.createElement('button'),i=document.createElement('i');b.type='button';b.className='bar';b.setAttribute('aria-label',name(d.day)+': '+d.people+' visitors, '+d.visits+' visits');i.style.height=d.people/max*100+'%';b.append(i);
const show=()=>{const t=$('tip');t.hidden=false;t.firstChild.textContent=num(d.people)+(d.people===1?' visitor':' visitors');t.lastChild.textContent=name(d.day)+', '+num(d.visits)+(d.visits===1?' visit':' visits');const w=$('plot').clientWidth,x=34+b.offsetLeft+b.offsetWidth/2,h=t.offsetWidth/2;t.style.left=Math.min(w-h,Math.max(h,x))+'px'},hide=()=>{$('tip').hidden=true};
b.onpointerenter=b.onfocus=show;b.onpointerleave=b.onblur=hide;bars.append(b)});
$('ends').firstChild.textContent=name(list[0].day);$('ends').lastChild.textContent='Today';
document.querySelector('tbody').replaceChildren(...s.days.map(d=>{const r=document.createElement('tr');[name(d.day),num(d.visits),num(d.people),num(d.fresh)].forEach(x=>{const c=document.createElement('td');c.textContent=x;r.append(c)});return r}));$('out').hidden=false;$('ask').hidden=true;$('msg').textContent=s.days.length?'':'Nobody counted yet.'}
async function load(key){$('msg').textContent='Loading…';try{const r=await fetch('/stats.json',{headers:{Authorization:'Bearer '+key}});if(!r.ok)throw new Error(r.status===401?'That password is not right.':r.status===429?'Too many tries. Wait an hour.':'Could not load the numbers. Try again.');const s=await r.json();try{localStorage.setItem('key',key)}catch{}draw(s)}catch(e){try{localStorage.removeItem('key')}catch{}$('msg').textContent=e.message}}
$('ask').onsubmit=e=>{e.preventDefault();load($('key').value)};let kept;try{kept=localStorage.getItem('key')}catch{}if(kept)load(kept);
</script></html>`;
