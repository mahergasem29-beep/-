import React, { useEffect, useMemo, useState } from "react";
import styles from "./_index.module.css";

type GameState = {
  level:number; gold:number; food:number; wood:number; stone:number; population:number;
  farms:number; mines:number; factories:number; cities:number; castles:number; markets:number;
  alliances:number; prestige:number; month:number; army:number; land:number; happiness:number;
  log:string[];
};
const fresh:GameState={level:1,gold:1800,food:900,wood:650,stone:500,population:1200,
  farms:1,mines:0,factories:0,cities:1,castles:1,markets:0,alliances:0,prestige:10,month:1,army:80,land:1,happiness:82,
  log:["توليت الحكم في عاصمة التاج. أول قرار لك سيحدد مستقبل المملكة."]};
const fmt=(n:number)=>Math.floor(n).toLocaleString("en-US");
const stages=[
 {name:"بزوغ التاج",realm:"إمارة البداية",story:"ثبت أركان الحكم واجعل العاصمة قادرة على إعالة سكانها.",goal:"امتلك مزرعتين وسوقاً",test:(s:GameState)=>s.farms>=2&&s.markets>=1,reward:450},
 {name:"حقول الخصب",realm:"سهول التنين",story:"وسّع الزراعة لتأمين مخزون يكفي السكان طوال الموسم.",goal:"اجمع 1,500 غذاء",test:(s:GameState)=>s.food>=1500,reward:550},
 {name:"أسوار القلعة",realm:"حصون الشمال",story:"الحدود تحتاج إلى دفاعات راسخة قبل أن تتوسع المملكة.",goal:"ابنِ قلعتين",test:(s:GameState)=>s.castles>=2,reward:650},
 {name:"أسرار الجبل",realm:"مرتفعات الحديد",story:"افتح المناجم ووفّر الحجر والمواد اللازمة للمدن الجديدة.",goal:"امتلك منجمين",test:(s:GameState)=>s.mines>=2,reward:750},
 {name:"سوق القوافل",realm:"طريق الحرير",story:"حوّل العاصمة إلى مركز تجاري نشط واشترِ وبِع بضاعتك بذكاء.",goal:"امتلك سوقين واجمع 3,000 ذهب",test:(s:GameState)=>s.markets>=2&&s.gold>=3000,reward:900},
 {name:"مدينة أوريون",realm:"إقليم أوريون",story:"أنشئ مدينة ثانية وامنح السكان موطناً جديداً.",goal:"امتلك مدينتين",test:(s:GameState)=>s.cities>=2,reward:1100},
 {name:"راية الجيش",realm:"سهول الحرس",story:"جهّز جيشاً يحمي طرق التجارة والأسوار.",goal:"بلوغ 250 جندياً",test:(s:GameState)=>s.army>=250,reward:1250},
 {name:"اتحاد الأقاليم",realm:"أقاليم فالكون",story:"افتح أراضي جديدة واربطها بالعاصمة بالأسواق والحصون.",goal:"امتلك 4 أراضٍ و3 مدن",test:(s:GameState)=>s.land>=4&&s.cities>=3,reward:1500},
 {name:"نهضة المملكة",realm:"دار التاج",story:"وازن الاقتصاد والسكان والجيش لتصبح المملكة قوة مستقرة.",goal:"بلوغ 250 هيبة و5,000 ذهب",test:(s:GameState)=>s.prestige>=250&&s.gold>=5000,reward:1800},
 {name:"عرش الممالك",realm:"القارة الملكية",story:"اجمع المدن تحت راية واحدة وأكمل بناء إمبراطورية مزدهرة.",goal:"امتلك 5 مدن و4 قلاع و500 جندي",test:(s:GameState)=>s.cities>=5&&s.castles>=4&&s.army>=500,reward:0}
];
type Tab="kingdom"|"market"|"army"|"council"|"levels";
export default function HomePage(){
 const [game,setGame]=useState<GameState>(fresh); const [ready,setReady]=useState(false);
 const [tab,setTab]=useState<Tab>("kingdom"); const [notice,setNotice]=useState("مرحباً بك أيها الحاكم. المملكة تنتظر أوامرك.");
 const stage=stages[Math.max(0,Math.min(9,game.level-1))]; const complete=stage.test(game);
 useEffect(()=>{try{const saved=localStorage.getItem("thrones-save-v2");if(saved){const parsed=JSON.parse(saved);setGame({...fresh,...parsed});}}catch{}setReady(true);},[]);
 useEffect(()=>{if(ready)try{localStorage.setItem("thrones-save-v2",JSON.stringify(game));}catch{}},[game,ready]);
 const income=game.cities*90+game.farms*35+game.mines*55+game.factories*100+game.markets*75;
 const upkeep=110+Math.floor(game.population/55)+game.army+game.castles*18;
 const net=income-upkeep;
 const update=(fn:(s:GameState)=>GameState)=>setGame(s=>fn(s));
 const announce=(message:string)=>setNotice(message);
 const costs={
  farm:{gold:300,wood:120,stone:35},mine:{gold:450,wood:100,stone:150},
  factory:{gold:700,wood:180,stone:180},city:{gold:1300,wood:300,stone:300},
  castle:{gold:900,wood:180,stone:320},market:{gold:550,wood:150,stone:80}
 };
 const build=(kind:keyof typeof costs)=>{
  const c=costs[kind];const labels={farm:"مزرعة",mine:"منجم",factory:"مصنع",city:"مدينة",castle:"قلعة",market:"سوق"};
  if(game.gold<c.gold||game.wood<c.wood||game.stone<c.stone){announce("الموارد غير كافية. راجع كلفة المشروع في بطاقة البناء.");return;}
  update(s=>({...s,gold:s.gold-c.gold,wood:s.wood-c.wood,stone:s.stone-c.stone,
   farms:s.farms+(kind==="farm"?1:0),mines:s.mines+(kind==="mine"?1:0),factories:s.factories+(kind==="factory"?1:0),
   cities:s.cities+(kind==="city"?1:0),castles:s.castles+(kind==="castle"?1:0),markets:s.markets+(kind==="market"?1:0),
   population:s.population+(kind==="city"?450:kind==="farm"?90:0),prestige:s.prestige+(kind==="city"?18:kind==="castle"?12:6),
   land:s.land+(kind==="city"?1:0),log:[ "اكتمل بناء "+labels[kind]+".",...s.log].slice(0,6)}));
  announce("تم بناء "+labels[kind]+" بنجاح.");
 };
 const trade=(kind:"buyFood"|"sellFood"|"buyWood"|"sellStone")=>{
  const prices={food:4,wood:5,stone:6};
  if(game.markets<1){announce("أنشئ سوقاً واحداً على الأقل لفتح التجارة.");return;}
  update(s=>{
   if(kind==="buyFood"){const q=100,c=q*prices.food;if(s.gold<c){announce("لا تملك ذهباً كافياً لشراء الغذاء.");return s;}announce("اشتريت 100 وحدة غذاء.");return {...s,gold:s.gold-c,food:s.food+q,log:["شراء 100 غذاء من السوق.",...s.log].slice(0,6)};}
   if(kind==="sellFood"){const q=Math.min(200,s.food);if(q<1){announce("مخزون الغذاء فارغ.");return s;}announce("بعت "+q+" وحدة غذاء.");return {...s,gold:s.gold+q*3,food:s.food-q,prestige:s.prestige+2,log:["بيع "+q+" غذاء في السوق.",...s.log].slice(0,6)};}
   if(kind==="buyWood"){const q=80,c=q*prices.wood;if(s.gold<c){announce("لا تملك ذهباً كافياً لشراء الخشب.");return s;}announce("اشتريت 80 خشباً.");return {...s,gold:s.gold-c,wood:s.wood+q,log:["شراء 80 خشباً من السوق.",...s.log].slice(0,6)};}
   const q=Math.min(70,s.stone);if(q<1){announce("مخزون الحجر فارغ.");return s;}announce("بعت "+q+" حجراً.");return {...s,gold:s.gold+q*4,stone:s.stone-q,prestige:s.prestige+2,log:["بيع "+q+" حجراً في السوق.",...s.log].slice(0,6)};
  });
 };
 const expand=()=>{const c={gold:1000,wood:220,stone:180};if(game.gold<c.gold||game.wood<c.wood||game.stone<c.stone){announce("تحتاج إلى 1,000 ذهب و220 خشباً و180 حجراً لضم أرض.");return;}update(s=>({...s,gold:s.gold-c.gold,wood:s.wood-c.wood,stone:s.stone-c.stone,land:s.land+1,prestige:s.prestige+15,log:["ضممت أرضاً جديدة إلى المملكة.",...s.log].slice(0,6)}));announce("أصبحت أرض جديدة تحت راية المملكة.");};
 const recruit=()=>{const q=50,c=350,w=50;if(game.gold<c||game.food<w){announce("التجنيد يحتاج 350 ذهباً و50 غذاءً.");return;}update(s=>({...s,gold:s.gold-c,food:s.food-w,army:s.army+q,prestige:s.prestige+3,log:["انضم 50 جندياً إلى الجيش.",...s.log].slice(0,6)}));announce("تم تجنيد 50 جندياً.");};
 const advance=()=>update(s=>{const foodNeed=Math.ceil(s.population/20);const foodMade=s.farms*150;const stoneMade=s.mines*85;const foodAfter=s.food+foodMade-foodNeed;const next={...s,month:s.month+1,gold:Math.max(0,s.gold+net),food:Math.max(0,foodAfter),stone:s.stone+stoneMade,happiness:Math.max(0,Math.min(100,s.happiness+(foodAfter>=0?2:-12))),prestige:s.prestige+(net>0?4:0)};return {...next,log:["انقضى الشهر "+s.month+". صافي الميزانية "+(net>=0?"+":"")+fmt(net)+" ذهب، إنتاج الغذاء "+fmt(foodMade)+"، الحجر "+fmt(stoneMade)+".",...s.log].slice(0,6)};});
 const event=(kind:"trade"|"aid")=>update(s=>kind==="trade"?({...s,gold:s.gold+350,food:Math.max(0,s.food-100),alliances:s.alliances+1,prestige:s.prestige+10,log:["أبرمت اتفاقاً تجارياً مع مملكة الجوار.",...s.log].slice(0,6)}):({...s,gold:Math.max(0,s.gold-220),population:s.population+140,happiness:Math.min(100,s.happiness+8),prestige:s.prestige+12,log:["موّلت خدمات الأحياء فازداد السكان والرضا.",...s.log].slice(0,6)}));
 const nextLevel=()=>{if(!complete||game.level>=10)return;const reward=stage.reward;update(s=>({...s,level:s.level+1,gold:s.gold+reward,prestige:s.prestige+15,log:["اجتزت الفصل "+s.level+" وحصلت على "+fmt(reward)+" ذهب.",...s.log].slice(0,6)}));announce("فتحت مرحلة جديدة من الحملة!");};
 const progress=complete?100:Math.min(96,Math.round((game.prestige/(Math.max(30,game.level*28)))*100));
 const reset=()=>{if(window.confirm("بدء حملة جديدة؟ سيُستبدل الحفظ الحالي.")){setGame(fresh);announce("بدأت حملة جديدة.");}};
 if(!ready)return <main className={styles.loading}>تُفتح أبواب المملكة…</main>;
 const resources=[["الذهب","✦",game.gold],["الغذاء","❖",game.food],["الخشب","♧",game.wood],["الحجر","⬡",game.stone],["الجيش","⚔",game.army]];
 const buildings=[["farm","🌾","مزرعة","غذاء وسكان","300 ذهب · 120 خشب"],["market","⚖","سوق","شراء وبيع الموارد","550 ذهب · 150 خشب"],["castle","🏰","قلعة","تحصين الحدود","900 ذهب · 320 حجر"],["mine","⛏","منجم","دخل وحجر","450 ذهب · 150 حجر"],["factory","⚒","مصنع","دخل صناعي","700 ذهب · 180 حجر"],["city","🏙","مدينة","سكان وأرض جديدة","1,300 ذهب · 300 خشب"]];
 const mapPlots=[...Array.from({length:game.castles},(_,i)=>({icon:"🏰",name:i===0?"قلعة التاج":"حصن حدودي"})),...Array.from({length:game.cities},(_,i)=>({icon:"🏙",name:i===0?"العاصمة":"مدينة جديدة"})),...Array.from({length:game.farms},()=>({icon:"🌾",name:"مزرعة"})),...Array.from({length:game.markets},()=>({icon:"⚖",name:"سوق"})),...Array.from({length:game.mines},()=>({icon:"⛏",name:"منجم"})),...Array.from({length:game.factories},()=>({icon:"⚒",name:"مصنع"}))];
 return <main className={styles.app} dir="rtl">
  <header className={styles.topbar}><div className={styles.brand}><img src="/_cdn/static/30dfd596-3a7b-421d-9957-23510b966345.png"/><div><b>إمبراطورية الممالك</b><small>حملة التاج · عشرة فصول</small></div></div><div className={styles.day}><span>الشهر الملكي</span><strong>{fmt(game.month)}</strong></div></header>
  <section className={styles.resources}>{resources.map(([name,icon,value])=><div className={styles.resource} key={String(name)}><span>{String(icon)}</span><small>{String(name)}</small><b>{fmt(Number(value))}</b></div>)}</section>
  <section className={styles.hero}><img className={styles.map} src="/_cdn/static/c05acb37-7f53-4ad5-bf08-13d45148d615.png"/><div className={styles.mapShade}/><div className={styles.heroText}><span className={styles.eyebrow}>الفصل {game.level} من 10 · {stage.realm}</span><h1>{stage.name}</h1><p>{stage.story}</p><div className={styles.goal}><span>مهمة الحاكم</span><b>{stage.goal}</b><div className={styles.progress}><i style={{width:progress+"%"}}/></div></div></div><div className={styles.mapStamp}>♛<small>إمبراطورية<br/>التاج</small></div></section>
  <section className={styles.stats}><div><span>السكان</span><b>{fmt(game.population)}</b></div><div><span>المدن</span><b>{game.cities}</b></div><div><span>الأراضي</span><b>{game.land}</b></div><div><span>الهيبة</span><b>{fmt(game.prestige)}</b></div></section>
  <section className={styles.mapBoard}><div className={styles.mapBoardHead}><div><small>المشهد العمراني</small><b>أراضي المملكة ومبانيها</b></div><span>{mapPlots.length} منشأة</span></div><div className={styles.plotGrid}>{mapPlots.slice(0,12).map((plot,i)=><div className={styles.plot} key={plot.name+"-"+i}><span>{plot.icon}</span><small>{plot.name}</small></div>)}{Array.from({length:Math.max(0,Math.min(4,12-mapPlots.length))},(_,i)=><div className={styles.emptyPlot} key={"empty-"+i}>＋<small>أرض قابلة للبناء</small></div>)}</div></section>
  <nav className={styles.tabs}>{([["kingdom","المملكة"],["market","الأسواق"],["army","الجيش"],["council","الحكم"],["levels","المراحل"]] as [Tab,string][]).map(([key,label])=><button key={key} className={tab===key?styles.active:""} onClick={()=>setTab(key)}>{label}</button>)}</nav>
  {tab==="kingdom"&&<><section className={styles.section}><div className={styles.sectionHead}><div><small>مخطط العمران</small><h2>بناء المملكة</h2></div><span>مشاريع قابلة للشراء</span></div><div className={styles.buildGrid}>{buildings.map(([key,icon,name,desc,cost])=><button className={styles.buildCard} key={key} onClick={()=>build(key as keyof typeof costs)}><span className={styles.buildIcon}>{icon}</span><b>{name}</b><small>{desc}</small><em>{cost}</em><strong>بناء المشروع +</strong></button>)}</div></section><section className={styles.section}><div className={styles.sectionHead}><div><small>حدود المملكة</small><h2>التوسع الإقليمي</h2></div><span>الأراضي: {game.land}</span></div><p className={styles.councilText}>ضم الأراضي يرفع الهيبة ويفتح مساحة للمدن والمزارع والقلاع الجديدة.</p><button className={styles.advance} onClick={expand}>ضم أرض جديدة · 1,000 ذهب <span>←</span></button></section></>}
  {tab==="market"&&<section className={styles.section}><div className={styles.sectionHead}><div><small>التجارة الداخلية</small><h2>سوق المملكة</h2></div><span>الأسعار بالذهب</span></div><div className={styles.economy}><div><span>شراء الغذاء</span><b>4 ذهب / وحدة</b></div><div><span>شراء الخشب</span><b>5 ذهب / وحدة</b></div><div><span>بيع الموارد</span><b className={styles.green}>دخل للخزينة</b></div></div><div className={styles.marketGrid}><button onClick={()=>trade("buyFood")}>🛒 شراء 100 غذاء <b>−400 ذهب</b></button><button onClick={()=>trade("sellFood")}>🌾 بيع حتى 200 غذاء <b>+3 / وحدة</b></button><button onClick={()=>trade("buyWood")}>🪵 شراء 80 خشباً <b>−400 ذهب</b></button><button onClick={()=>trade("sellStone")}>🪨 بيع حتى 70 حجراً <b>+4 / وحدة</b></button></div><p className={styles.councilText}>المخزون الحالي: {fmt(game.food)} غذاء · {fmt(game.wood)} خشب · {fmt(game.stone)} حجر.</p></section>}
  {tab==="army"&&<section className={styles.section}><div className={styles.sectionHead}><div><small>حرس التاج</small><h2>الجيش والتحصينات</h2></div><span>{fmt(game.army)} جندي</span></div><div className={styles.economy}><div><span>الجنود</span><b>{fmt(game.army)}</b></div><div><span>القلاع</span><b>{game.castles}</b></div><div><span>تكلفة الجيش الشهرية</span><b className={styles.red}>{fmt(game.army)} ذهب</b></div></div><button className={styles.advance} onClick={recruit}>تجنيد 50 جندياً · 350 ذهب و50 غذاء</button><p className={styles.councilText}>القلاع تحمي أراضي المملكة، والجيش يزيد القدرة على الدفاع. ستُضاف الحملات العسكرية ضمن تطوير الفصول اللاحقة.</p></section>}
  {tab==="council"&&<section className={styles.section}><div className={styles.sectionHead}><div><small>ديوان الخزينة</small><h2>مجلس الوزراء</h2></div><span>الشهر {game.month}</span></div><div className={styles.economy}><div><span>الدخل الشهري</span><b className={styles.green}>+{fmt(income)}</b></div><div><span>المصروفات</span><b className={styles.red}>−{fmt(upkeep)}</b></div><div><span>صافي الميزانية</span><b>{net>=0?"+":""}{fmt(net)}</b></div></div><p className={styles.councilText}>رضا السكان: {game.happiness}% · التحالفات: {game.alliances} · المخزون الغذائي يُستهلك مع مرور كل شهر.</p><div className={styles.choiceGrid}><button onClick={()=>event("trade")}><b>🤝 اتفاق القوافل</b><small>+350 ذهب وتحالف وهيبة</small></button><button onClick={()=>event("aid")}><b>🏛 دعم الأحياء</b><small>زيادة السكان والرضا</small></button></div><button className={styles.advance} onClick={advance}>إنهاء الشهر وتحديث الاقتصاد <span>←</span></button></section>}
  {tab==="levels"&&<section className={styles.section}><div className={styles.sectionHead}><div><small>خريطة الحملة</small><h2>فصول الإمبراطورية العشرة</h2></div><span>{game.level}/10</span></div><div className={styles.levelList}>{stages.map((s,i)=><div className={styles.levelRow} key={s.name}><span className={i+1<game.level?styles.done:i+1===game.level?styles.current:styles.lock}>{i+1<game.level?"✓":String(i+1).padStart(2,"0")}</span><div><b>{s.name}</b><small>{s.realm} · {s.goal}</small></div><em>{i+1<game.level?"مكتمل":i+1===game.level?"قيد اللعب":"مغلق"}</em></div>)}</div></section>}
  <section className={styles.command}><div className={styles.notice}><span>✦</span><p>{notice}</p></div>{complete&&game.level<10&&<button className={styles.reward} onClick={nextLevel}>استلام المكافأة وفتح الفصل التالي · +{fmt(stage.reward)} ذهب</button>}{complete&&game.level===10&&<div className={styles.victory}>👑 اكتملت الحملة! أصبحت إمبراطور الممالك.</div>}<button className={styles.advance} onClick={advance}>إنهاء الشهر الملكي <span>←</span></button><div className={styles.log}><b>سجل أخبار المملكة</b>{game.log.map((line,i)=><p key={i}>• {line}</p>)}</div><button className={styles.reset} onClick={reset}>إعادة بدء الحملة</button></section>
  <footer>إمبراطورية الممالك <span>·</span> الحفظ محلي على هذا الجهاز</footer>
 </main>;
}
   90