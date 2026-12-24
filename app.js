const S=window.SITE,app=document.getElementById('app');
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const APPS=[
 {t:'المنبه الذكي',d:'منبه لا يتوقف إلا بعد تمرين أو مسائل حساب، مع ترتيب عالمي وغرفة دردشة.',links:[['افتح','/smart-alarm/',1],['نزّل APK','https://github.com/touba-quran-app/smart-alarm/releases/tag/v3.6',0]]},
 {t:'القرآن',d:'المصحف كاملًا مع تلاوات الشيخ محمود علي البنا.',links:[['افتح','https://touba-quran-app.github.io/touba-quran/',1],['نزّل APK','https://github.com/touba-quran-app/touba-quran/releases',0]]},
 {t:'حفظ القرآن',d:'احفظ أي سورة، ثم اختبر نفسك بالميكروفون، مع ترتيب عالمي وغرفة دردشة.',links:[['افتح','https://kiraorganization.github.io/quran-hifz/',1],['نزّل APK','https://github.com/kiraorganization/quran-hifz/releases',0]]},
 {t:'استوديو الصوت',d:'تحويل النص إلى كلام بأصوات عربية وإنجليزية، مع تفريغ الصوت إلى نص.',links:[['افتح','/voice-studio/',1]]},
 {t:'محرر الفيديو',d:'مونتاج أونلاين: قص ودمج المقاطع، وحركة على الصور الثابتة.',links:[['افتح','/montaj/',1]]},
 {t:'الشطرنج',d:'شطرنج ثلاثي الأبعاد تلعبه في المتصفح.',links:[['افتح','/chess/',1]]},
 {t:'متصفح كيرا',d:'تصفّح المواقع من غير إعلانات، مع ترجمة عربية ووضع قراءة. يفتح من المتصفح على طول، وفيه نسخة أندرويد.',links:[['افتح من المتصفح','https://kira-browser.vercel.app/',1],['صفحة المتصفح','/browser/',0],['نزّل APK','https://kira-browser.vercel.app/download/kira-browser.apk',0]]},
 {t:'مستر',d:'ارفع أي كتاب، والمستر يشرحهولك بالعربي كأنه قاعد جنبك، ويعملك امتحان من صفحاته.',links:[['افتح','/mister/?v=20261220-0310',1]]},
 {t:'KIRA Universe',d:'مكتبتك الشخصية للقراءة والمشاهدة: مانجا ومانهوا وروايات وأنمي في مكان واحد، بتشتغل من غير إنترنت.',links:[['افتح','/universe/',1]]},
 {t:'شطرنج الأزمنة',d:'شطرنج ٤D: أكتر من رقعة، نقلات بتعدّي الزمن، وخطوط زمنية بتتفرع.',links:[['افتح','/4d/',1]]},
 {t:'تحميل كيرا',d:'ابحث أو الصق لينك ونزّل صور وفيديو من مصادر مرخّصة، بواجهة عربية.',links:[['افتح','/download/',1]]}
];
const appsGrid=()=>`<div class="apps">`+APPS.map(a=>`<div class="appcard"><p class="t">${esc(a.t)}</p><p class="muted">${esc(a.d)}</p><div class="btns">${a.links.map(l=>`<a class="btn${l[2]?' p':''}" href="${l[1]}">${esc(l[0])}</a>`).join('')}</div></div>`).join('')+`</div>`;
let cur={id:null,n:1};
function home(){const total=S.series.reduce((n,s)=>n+s.chapters.length,0);
 return `<h2>أحدث الأعمال</h2>`+S.series.map(s=>`<div class="row"><span>${esc(s.title)}</span><span class="muted">${esc(s.status)}</span></div>`).join('')+
 `<h2>تطبيقاتي</h2>`+appsGrid()+
 `<h2>في الموقع</h2><div class="row"><span>التطبيقات</span><span>${APPS.length} تطبيق</span></div><div class="row"><span>المانهوا</span><span>${S.series.length} عمل، ${total} قسم</span></div><div class="row"><span>الفيديو</span><span>${S.videos.length} مقطع</span></div><div class="row"><span>الرسومات</span><span>${S.art.length} قيد التنفيذ</span></div>`}
function apps(){return `<h2>التطبيقات</h2><p class="muted">تطبيقات ومواقع بنيتها: افتحها من المتصفح، أو نزّل نسخة الأندرويد.</p>`+appsGrid()}
function manhua(){
 if(cur.id){const s=S.series.find(x=>x.id===cur.id),ch=s.chapters.find(c=>c.number===cur.n),last=s.chapters[s.chapters.length-1].number;
  return `<h2>${esc(s.title)}</h2><select id="sel">${s.chapters.map(c=>`<option value="${c.number}" ${c.number===cur.n?'selected':''}>${esc(c.title.replace(/ \(.*\)/,''))}</option>`).join('')}</select>
  <div class="reader">${ch.pages.map(p=>`<img loading="lazy" src="${p.src}" alt="${esc(p.alt)}">`).join('')}</div>
  <div class="nav"><button id="back">كل الأعمال</button><button class="p" id="next" ${cur.n>=last?'disabled':''}>القسم التالي</button></div>`}
 return `<h2>المانهوا</h2>`+S.series.map(s=>`<div class="card"><img src="${s.cover}" alt="${esc(s.title)}"><div class="b"><p class="t">${esc(s.title)}</p><p class="muted">${esc(s.status)}</p><p class="muted">${esc(s.blurb)}</p><button class="p" data-open="${s.id}">ابدأ القراءة</button></div></div>`).join('')}
function videos(){return `<h2>الفيديو</h2>`+S.videos.map(v=>`<div class="vid"><img src="${v.src}" alt="${esc(v.title)}"><p class="t">${esc(v.title)}</p><p class="muted">${esc(v.detail)}</p></div>`).join('')}
function art(){return `<h2>الرسومات</h2>`+S.art.map(a=>`<div class="row"><span>${esc(a.title)}</span><span class="muted">${esc(a.status)}</span></div>`).join('')}
function about(){const a=S.author;return `<h2>${esc(a.name)}</h2><p class="muted">${esc(a.tagline)}</p><p>${esc(a.bio)}</p>`+a.facts.map(f=>`<div class="row"><span>${esc(f.label)}</span><span>${esc(f.value)}</span></div>`).join('')}
function render(){const r=location.hash.replace('#','')||'/';
 document.querySelectorAll('#nav a').forEach(a=>a.classList.toggle('on',a.getAttribute('href')==='#'+r));
 app.innerHTML=({'/':home,'/apps':apps,'/manhua':manhua,'/videos':videos,'/art':art,'/about':about}[r]||home)();
 app.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{cur={id:b.dataset.open,n:S.series.find(s=>s.id===b.dataset.open).chapters[0].number};render();scrollTo(0,0)});
 const sel=document.getElementById('sel');if(sel)sel.onchange=()=>{cur.n=Number(sel.value);render()};
 const bk=document.getElementById('back');if(bk)bk.onclick=()=>{cur.id=null;render()};
 const nx=document.getElementById('next');if(nx)nx.onclick=()=>{cur.n++;render();scrollTo(0,0)};}
addEventListener('hashchange',()=>{cur.id=null;render()});render();
