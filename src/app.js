{
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const pd=s=>{const[y,m,d]=String(s).split('-').map(Number);return new Date(y,m-1,d)};
const WD=['일','월','화','수','목','금','토'];
const fmt=n=>n==null||isNaN(n)?'—':Math.round(n).toLocaleString('ko-KR');
const fmt1=n=>n==null||isNaN(n)?'—':(Math.round(n*10)/10).toLocaleString('ko-KR');
const hm=m=>m==null||isNaN(m)?'—':`${Math.floor(m/60)}시간 ${pad(Math.round(m%60))}분`;
const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;

/* ---------- 데이터 ---------- */
let visits=[],e119=[],isSample=true,lastSave=null;
const VCOL={date:['내원일자','내원일','진료일자','진료일','접수일자','접수일','날짜','일자','내원일시','접수일시'],arrive:['내원시각','내원시간','도착시각','도착시간','접수시각','접수시간','시각','시간'],
 leave:['퇴실일시','퇴실시각','퇴실시간','퇴실','퇴원시각'],regno:['등록번호','환자번호','차트번호','병록번호','ID'],name:['환자명','성명','이름','환자'],
 dispo:['진료결과','퇴실형태','결과','전귀','처리','퇴실구분'],doctor:['응급실과장','담당과장','담당의','진료의','과장','의사','주치의'],
 ct:['CT'],mri:['MRI'],fee:['총진료비','진료비','매출','수납액','금액','청구액'],route:['내원수단','내원경로','내원방법','수단'],
 ktas:['KTAS','중증도'],age:['나이','연령'],sex:['성별'],dx:['주진단','진단명','진단','상병명','상병'],ward:['입원과','입원병동','병동']};
const ECOL={date:['출동일자','이송일자','신고일자','일자','날짜','출동일시','이송일시','신고일시'],time:['출동시각','이송시각','신고시각','도착시각','시각','시간'],
 regno:['등록번호','환자번호','차트번호'],name:['환자명','성명','이름'],place:['발생장소','사고장소','장소','발생장소유형'],area:['발생지역','읍면동','읍면','지역','주소','발생지'],
 unit:['구급대','출동대','안전센터','센터'],symptom:['주증상','증상','주호소','환자증상'],cause:['원인','사고유형','유형']};
function findCol(heads,keys){for(const k of keys){const h=heads.find(h=>String(h).replace(/\s/g,'').toUpperCase()===k.toUpperCase());if(h!=null)return h}
 for(const k of keys){const h=heads.find(h=>String(h).replace(/\s/g,'').toUpperCase().includes(k.toUpperCase()));if(h!=null)return h}return null}
function toDate(v){if(v==null||v==='')return null;if(v instanceof Date)return ymd(v);if(typeof v==='number'){const d=new Date(Math.round((v-25569)*864e5));return ymd(new Date(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()))}
 const m=String(v).match(/(\d{4})[.\-\/년\s]*(\d{1,2})[.\-\/월\s]*(\d{1,2})/)||String(v).match(/^(\d{4})(\d{2})(\d{2})/);return m?`${m[1]}-${pad(m[2])}-${pad(m[3])}`:null}
function toTime(v){if(v==null||v==='')return null;if(v instanceof Date)return pad(v.getHours())+':'+pad(v.getMinutes());if(typeof v==='number'){const f=v%1;const mins=Math.round(f*1440);return pad(Math.floor(mins/60)%24)+':'+pad(mins%60)}
 const s=String(v),m=s.match(/(\d{1,2}):(\d{2})/)||s.match(/\b(\d{2})(\d{2})$/);return m?pad(m[1])+':'+m[2]:null}
const num=v=>{if(v==null||v==='')return null;if(/^[yYoO○●]$/.test(String(v).trim()))return 1;const n=Number(String(v).replace(/[^\d.\-]/g,''));return isNaN(n)?null:n};
function normDispo(v){const s=String(v||'');if(/입원|ADM/i.test(s))return'입원';if(/전원|이송|TRANS/i.test(s))return'전원';if(/사망|DOA|expire/i.test(s))return'사망';if(/귀가|퇴원|DIS|자의/i.test(s))return'귀가';return s?'기타':''}
function normRoute(v){const s=String(v||'');if(/119|구급/.test(s))return'119';if(/129|사설/.test(s))return'사설구급차';if(/전원|타병원|의뢰/.test(s))return'타병원';if(/자가|도보|택시|자차|기타 자동차/.test(s))return'자가';return s?'기타':''}
const vkey=v=>v.date+'|'+(v.regno||v.nk||(v.name?hk(v.name):'')||v.arrive);
function mergeVisits(rows){const m=new Map(visits.map(v=>[vkey(v),v]));let add=0;for(const r of rows){if(!r.date)continue;const k=vkey(r);if(m.has(k))Object.assign(m.get(k),Object.fromEntries(Object.entries(r).filter(([,x])=>x!=null&&x!=='')));else{m.set(k,r);add++}}visits=[...m.values()].sort((a,b)=>(a.date+a.arrive).localeCompare(b.date+b.arrive));return add}
function los(v){if(!v.arrive||!v.leave)return null;const[a,b]=[v.arrive,v.leave].map(t=>{const[h,m]=t.split(':').map(Number);return h*60+m});let d=b-a;if(v.leaveDate&&v.leaveDate!==v.date)d+=1440*Math.round((pd(v.leaveDate)-pd(v.date))/864e5);else if(d<0)d+=1440;return d>=0&&d<4320?d:null}

/* 예시 데이터: 실제 환자 아님 */
function makeSample(){let s=7;const r=()=>(s=s*16807%2147483647)/2147483647;const docs=['과장 A','과장 B','과장 C','과장 D'];const out=[],ev=[];const t=new Date();
 for(let i=120;i>=0;i--){const d=new Date(t.getFullYear(),t.getMonth(),t.getDate()-i),wd=d.getDay(),n=Math.round(34+(wd===0||wd===6?12:0)+(wd===1?6:0)+r()*12);
  for(let k=0;k<(i===0?Math.round(n*.6):n);k++){const h=Math.floor((r()<.7?9+r()*14:r()*24))%24,mi=Math.floor(r()*60),dispo=r()<.22?'입원':r()<.04?'전원':r()<.005?'사망':'귀가',stay=Math.round((dispo==='입원'?240:150)+r()*240),lt=h*60+mi+stay,doc=docs[(wd+Math.floor(h/8))%4],route=r()<.24?'119':r()<.08?'타병원':'자가';
   out.push({date:ymd(d),arrive:pad(h)+':'+pad(mi),leave:pad(Math.floor(lt/60)%24)+':'+pad(lt%60),regno:'S'+i+'-'+k,dispo,doctor:doc,ct:r()<(doc==='과장 B'?.35:.22)?1:0,mri:r()<.04?1:0,fee:Math.round((dispo==='입원'?260000:110000)+r()*180000),route,ktas:1+Math.floor(r()<.05?0:r()*4)+(r()<.3?1:0),age:Math.floor(5+r()*85),sex:r()<.5?'M':'F'});
   if(route==='119')ev.push({date:ymd(d),time:pad(h)+':'+pad(Math.max(0,mi-20)),regno:'S'+i+'-'+k,place:['집','도로','공공장소','요양시설','직장','논밭'][Math.floor(r()**1.6*6)],area:['옥천읍','동이면','청산면','이원면','군서면','군북면','안내면','안남면','청성면'][Math.floor(r()**1.4*9)],symptom:['복통','호흡곤란','외상','의식저하','흉통','어지럼'][Math.floor(r()*6)]})}}
 visits=out;e119=ev;isSample=true}

/* ---------- 집계 ---------- */
const filt=()=>{const r=+$('range').value,doc=$('doc').value;const today=ymd(new Date());const from=r?ymd(new Date(Date.now()-r*864e5)):'0000';
 return{v:visits.filter(v=>v.date>=from&&(!doc||v.doctor===doc)),e:e119.filter(x=>x.date>=from),today,doc}};
const byDay=vs=>{const m={};for(const v of vs)(m[v.date]=m[v.date]||[]).push(v);return m};
function weekdayAvg(vs,pred,today){const d=byDay(vs),acc=[[],[],[],[],[],[],[]];for(const[k,a]of Object.entries(d)){if(k===today)continue;acc[pd(k).getDay()].push(pred?a.filter(pred).length:a.length)}return acc.map(avg)}
const has=f=>visits.some(v=>v[f]!=null&&v[f]!=='');
function daySummary(date){const a=visits.filter(v=>v.date===date),docs={};for(const v of a){const d=docs[v.doctor||'미상']=docs[v.doctor||'미상']||{내원:0,입원:0,CT:0,MRI:0};d.내원++;if(v.dispo==='입원')d.입원++;d.CT+=+v.ct||0;d.MRI+=+v.mri||0}
 const l=a.map(los).filter(x=>x!=null),f=a.map(v=>v.fee).filter(x=>x!=null);
 return{날짜:date,요일:WD[pd(date).getDay()],내원:a.length,입원:a.filter(v=>v.dispo==='입원').length,귀가:a.filter(v=>v.dispo==='귀가').length,전원:a.filter(v=>v.dispo==='전원').length,
  '119내원':a.filter(v=>v.route==='119').length,CT:a.reduce((s,v)=>s+(+v.ct||0),0),MRI:a.reduce((s,v)=>s+(+v.mri||0),0),'평균체류(분)':l.length?Math.round(avg(l)):'','평균매출(원)':f.length?Math.round(avg(f)):'','매출합계(원)':f.length?f.reduce((x,y)=>x+y,0):'',docs}}

/* ---------- 그래프 ---------- */
const css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim()||'#111';
const PAL=['#0f7a4a','#2b6cb0','#c05621','#805ad5','#b83280','#2c7a7b','#975a16','#4a5568'];
let charts=[];
const CAT=[
 {k:'wdVisit',t:'요일별 평균 내원환자수',need:[],f:'오늘을 뺀 기간 안 날짜의 요일별 평균'},
 {k:'wdAdmit',t:'요일별 평균 입원수',need:['dispo'],f:'진료결과가 입원인 환자'},
 {k:'docAdmit',t:'응급실 과장별 입원 추이 (주별)',need:['doctor','dispo'],f:'주(월요일 시작)마다 과장별 입원 수',wide:1},
 {k:'docImg',t:'응급실 과장별 CT/MRI 처방 합계',need:['doctor'],any:['ct','mri'],f:'기간 안 처방 건수 합'},
 {k:'los',t:'평균 체류시간 (결과별)',need:['arrive','leave'],f:'내원부터 퇴실까지'},
 {k:'fee',t:'일별 평균 환자 매출',need:['fee'],f:'하루 진료비 합 ÷ 환자 수'},
 {k:'heat',t:'요일 × 시간대 내원 분포',need:['arrive'],f:'하루 평균 내원 수, 진할수록 많음',wide:1},
 {k:'dispo',t:'진료결과 분포',need:['dispo'],f:'입원·귀가·전원·사망'},
 {k:'route',t:'내원수단 비율',need:['route'],f:'119·자가·타병원 등'},
 {k:'long6',t:'과장별 평균 체류시간과 6시간 넘는 비율',need:['doctor','arrive','leave'],f:'막대: 평균 체류(분), 숫자: 6시간 초과 %'},
 {k:'monthly',t:'월별 내원·입원 추이',need:[],f:'달마다 합계',wide:1},
 {k:'ktas',t:'KTAS 분포',need:['ktas'],f:'1(최중증)~5'},
 {k:'age',t:'연령대 분포',need:['age'],f:'10세 단위'},
 {k:'e119wd',t:'119 이송 요일·시간대',need119:['date'],f:'119 엑셀 기준'},
 {k:'e119place',t:'119 발생장소 TOP',need119:['place'],f:'건수 순'},
 {k:'e119area',t:'119 발생지역 TOP',need119:['area'],f:'건수 순'},
 {k:'e119admit',t:'119 환자 입원율 vs 그 외',need:['dispo'],need119:['date'],f:'119 엑셀과 진료 데이터를 날짜+등록번호로 맞춤'}];
let shown=new Set(['wdVisit','wdAdmit','docAdmit','docImg','los','fee','heat','route','e119place','e119area']);
try{const s=JSON.parse(localStorage.getItem('erstats-shown')||'null');if(Array.isArray(s))shown=new Set(s)}catch(_){}
const avail=c=>(c.need||[]).every(has)&&(!c.any||c.any.some(has))&&(!c.need119||(e119.length&&c.need119.every(f=>e119.some(x=>x[f]))));
function renderCat(){$('cat').innerHTML=CAT.map(c=>`<li><input type="checkbox" id="c_${c.k}" ${shown.has(c.k)?'checked':''}><label for="c_${c.k}" style="font-size:15px;font-weight:500;margin:0">${esc(c.t)}<em class="${avail(c)?'y':'n'}">${avail(c)?'데이터 있음':'데이터 없음'}</em></label></li>`).join('');
 CAT.forEach(c=>$('c_'+c.k).onchange=e=>{e.target.checked?shown.add(c.k):shown.delete(c.k);try{localStorage.setItem('erstats-shown',JSON.stringify([...shown]))}catch(_){}renderCharts()})}
function mk(id,cfg){const ink=css('--ink'),line=css('--line');cfg.options=Object.assign({responsive:true,maintainAspectRatio:false,animation:false,plugins:{legend:{labels:{color:ink,boxWidth:12}}},scales:cfg.type==='doughnut'?{}:{x:{ticks:{color:ink},grid:{color:line}},y:{ticks:{color:ink},grid:{color:line},beginAtZero:true}}},cfg.options||{});
 if(cfg.type==='doughnut')cfg.options.plugins.legend.position='right';charts.push(new Chart($(id),cfg))}
function weekKey(d){const x=pd(d);x.setDate(x.getDate()-((x.getDay()+6)%7));return ymd(x)}
function renderCharts(){charts.forEach(c=>c.destroy());charts=[];const{v,e,today}=filt();const box=$('charts');
 const list=CAT.filter(c=>shown.has(c.k));
 box.innerHTML=list.map(c=>`<div class="card ${c.wide?'wide':''}"><h3>${esc(c.t)}</h3><p class="f">${esc(c.f)}</p>${avail(c)?(c.k==='heat'||c.k==='e119wd'?`<div id="g_${c.k}"></div>`:`<div class="cv"><canvas id="g_${c.k}"></canvas></div>`):`<p class="empty">데이터 없음: 필요한 열(${esc([...(c.need||[]),...(c.any||[]),...(c.need119||[]).map(x=>'119 '+x)].join(', '))})이 들어오면 그려집니다.</p>`}</div>`).join('')||'<p class="empty wide">아래 목록에서 볼 항목을 고르세요.</p>';
 if(typeof Chart==='undefined'){return}
 for(const c of list){if(!avail(c))continue;try{R[c.k](v,e,today,'g_'+c.k)}catch(err){$('g_'+c.k).parentNode.innerHTML='<p class="empty">그리지 못했습니다.</p>'}}}
const top=(arr,key,n=8)=>{const m={};for(const x of arr){const k=x[key]||'미상';m[k]=(m[k]||0)+1}return Object.entries(m).sort((a,b)=>b[1]-a[1]).slice(0,n)};
const R={
 wdVisit:(v,e,t,id)=>mk(id,{type:'bar',data:{labels:WD,datasets:[{label:'평균 내원',data:weekdayAvg(v,null,t).map(x=>x&&+x.toFixed(1)),backgroundColor:PAL[0]}]},options:{plugins:{legend:{display:false}}}}),
 wdAdmit:(v,e,t,id)=>mk(id,{type:'bar',data:{labels:WD,datasets:[{label:'평균 입원',data:weekdayAvg(v,x=>x.dispo==='입원',t).map(x=>x&&+x.toFixed(1)),backgroundColor:PAL[1]}]},options:{plugins:{legend:{display:false}}}}),
 docAdmit:(v,e,t,id)=>{const docs=[...new Set(v.map(x=>x.doctor).filter(Boolean))],weeks=[...new Set(v.map(x=>weekKey(x.date)))].sort();
  mk(id,{type:'line',data:{labels:weeks.map(w=>w.slice(5)),datasets:docs.map((d,i)=>({label:d,data:weeks.map(w=>v.filter(x=>x.doctor===d&&x.dispo==='입원'&&weekKey(x.date)===w).length),borderColor:PAL[i%8],backgroundColor:PAL[i%8],tension:.25,pointRadius:2}))}})},
 docImg:(v,e,t,id)=>{const docs=[...new Set(v.map(x=>x.doctor).filter(Boolean))];mk(id,{type:'bar',data:{labels:docs,datasets:[{label:'CT',data:docs.map(d=>v.filter(x=>x.doctor===d).reduce((s,x)=>s+(+x.ct||0),0)),backgroundColor:PAL[0]},{label:'MRI',data:docs.map(d=>v.filter(x=>x.doctor===d).reduce((s,x)=>s+(+x.mri||0),0)),backgroundColor:PAL[2]}]},options:{scales:{x:{stacked:true},y:{stacked:true,beginAtZero:true}}}})},
 los:(v,e,t,id)=>{const g=['전체','입원','귀가','전원'];mk(id,{type:'bar',data:{labels:g,datasets:[{label:'평균 체류(분)',data:g.map(k=>{const a=v.filter(x=>k==='전체'||x.dispo===k).map(los).filter(x=>x!=null);return a.length?Math.round(avg(a)):null}),backgroundColor:PAL[3]}]},options:{indexAxis:'y',plugins:{legend:{display:false}}}})},
 fee:(v,e,t,id)=>{const d=byDay(v),days=Object.keys(d).sort();mk(id,{type:'line',data:{labels:days.map(x=>x.slice(5)),datasets:[{label:'평균 매출(원)',data:days.map(k=>{const f=d[k].map(x=>x.fee).filter(x=>x!=null);return f.length?Math.round(avg(f)):null}),borderColor:PAL[0],pointRadius:0,tension:.2}]},options:{plugins:{legend:{display:false}}}})},
 heat:(v,e,t,id)=>{const d=byDay(v),nd=[0,0,0,0,0,0,0];for(const k in d)nd[pd(k).getDay()]++;const m=Array.from({length:7},()=>Array(24).fill(0));for(const x of v){if(!x.arrive)continue;m[pd(x.date).getDay()][+x.arrive.slice(0,2)]++}
  const val=m.map((r,i)=>r.map(c=>nd[i]?c/nd[i]:0)),mx=Math.max(...val.flat(),.01);
  $(id).innerHTML=`<div class="heat"><span class="l"></span>${Array.from({length:24},(_,h)=>`<span class="l" style="justify-content:center">${h%3?'':h}</span>`).join('')}${[1,2,3,4,5,6,0].map(w=>`<span class="l">${WD[w]}</span>`+val[w].map((c,h)=>`<div title="${WD[w]} ${h}시 평균 ${c.toFixed(1)}명" style="background:color-mix(in srgb,#0f7a4a ${Math.round(c/mx*100)}%,transparent);outline:1px solid var(--line)"></div>`).join('')).join('')}</div>`},
 dispo:(v,e,t,id)=>{const g=top(v,'dispo');mk(id,{type:'doughnut',data:{labels:g.map(x=>x[0]),datasets:[{data:g.map(x=>x[1]),backgroundColor:PAL}]}})},
 route:(v,e,t,id)=>{const g=top(v,'route');mk(id,{type:'doughnut',data:{labels:g.map(x=>x[0]),datasets:[{data:g.map(x=>x[1]),backgroundColor:PAL}]}})},
 long6:(v,e,t,id)=>{const docs=[...new Set(v.map(x=>x.doctor).filter(Boolean))];const st=docs.map(d=>{const a=v.filter(x=>x.doctor===d).map(los).filter(x=>x!=null);return{a:a.length?Math.round(avg(a)):null,p:a.length?Math.round(a.filter(x=>x>360).length/a.length*100):null}});
  mk(id,{type:'bar',data:{labels:docs.map((d,i)=>`${d} (${st[i].p??'—'}%)`),datasets:[{label:'평균 체류(분)',data:st.map(s=>s.a),backgroundColor:PAL[3]}]},options:{indexAxis:'y',plugins:{legend:{display:false}}}})},
 monthly:(v,e,t,id)=>{const ms=[...new Set(v.map(x=>x.date.slice(0,7)))].sort();mk(id,{type:'bar',data:{labels:ms,datasets:[{label:'내원',data:ms.map(m=>v.filter(x=>x.date.startsWith(m)).length),backgroundColor:PAL[0]},{label:'입원',data:ms.map(m=>v.filter(x=>x.date.startsWith(m)&&x.dispo==='입원').length),backgroundColor:PAL[1]}]}})},
 ktas:(v,e,t,id)=>{const l=['1','2','3','4','5'];mk(id,{type:'bar',data:{labels:l,datasets:[{label:'환자 수',data:l.map(k=>v.filter(x=>String(x.ktas)===k).length),backgroundColor:PAL[2]}]},options:{plugins:{legend:{display:false}}}})},
 age:(v,e,t,id)=>{const l=['0','10','20','30','40','50','60','70','80','90+'];mk(id,{type:'bar',data:{labels:l.map(x=>x+'대'),datasets:[{label:'환자 수',data:l.map((k,i)=>v.filter(x=>x.age!=null&&(i===9?x.age>=90:Math.floor(x.age/10)===i)).length),backgroundColor:PAL[5]}]},options:{plugins:{legend:{display:false}}}})},
 e119wd:(v,e,t,id)=>{const m=Array.from({length:7},()=>Array(24).fill(0));for(const x of e){const h=x.time?+x.time.slice(0,2):null;if(h!=null)m[pd(x.date).getDay()][h]++}const mx=Math.max(...m.flat(),1);
  $(id).innerHTML=`<div class="heat"><span class="l"></span>${Array.from({length:24},(_,h)=>`<span class="l" style="justify-content:center">${h%3?'':h}</span>`).join('')}${[1,2,3,4,5,6,0].map(w=>`<span class="l">${WD[w]}</span>`+m[w].map((c,h)=>`<div title="${WD[w]} ${h}시 ${c}건" style="background:color-mix(in srgb,#c05621 ${Math.round(c/mx*100)}%,transparent);outline:1px solid var(--line)"></div>`).join('')).join('')}</div>`},
 e119place:(v,e,t,id)=>{const g=top(e,'place');mk(id,{type:'bar',data:{labels:g.map(x=>x[0]),datasets:[{label:'건수',data:g.map(x=>x[1]),backgroundColor:PAL[2]}]},options:{indexAxis:'y',plugins:{legend:{display:false}}}})},
 e119area:(v,e,t,id)=>{const g=top(e,'area',10);mk(id,{type:'bar',data:{labels:g.map(x=>x[0]),datasets:[{label:'건수',data:g.map(x=>x[1]),backgroundColor:PAL[1]}]},options:{indexAxis:'y',plugins:{legend:{display:false}}}})},
 e119admit:(v,e,t,id)=>{const keys=new Set(e.flatMap(x=>[x.regno&&x.date+'|r'+x.regno,x.nk&&x.date+'|'+x.nk].filter(Boolean)));const is=x=>x.route==='119'||keys.has(x.date+'|r'+x.regno)||keys.has(x.date+'|'+x.nk);const a=v.filter(is),b=v.filter(x=>!is(x));const rate=g=>g.length?Math.round(g.filter(x=>x.dispo==='입원').length/g.length*1000)/10:null;
  mk(id,{type:'bar',data:{labels:[`119 (${a.length}명)`,`그 외 (${b.length}명)`],datasets:[{label:'입원율 %',data:[rate(a),rate(b)],backgroundColor:[PAL[2],PAL[4]]}]},options:{plugins:{legend:{display:false}}}})}};

/* ---------- 상단 숫자 ---------- */
function renderKpis(){const{v,today}=filt();const t=v.filter(x=>x.date===today),wd=new Date().getDay();
 const wv=weekdayAvg(v,null,today)[wd],wa=weekdayAvg(v,x=>x.dispo==='입원',today)[wd];const l=v.map(los).filter(x=>x!=null),f=v.map(x=>x.fee).filter(x=>x!=null);
 const k=[['금일 내원',fmt(t.length),`${WD[wd]}요일 평균 ${fmt1(wv)}명`],['금일 입원',fmt(t.filter(x=>x.dispo==='입원').length),`${WD[wd]}요일 평균 ${fmt1(wa)}명`],
  ['평균 체류시간',l.length?hm(avg(l)):'—','기간 평균'],['평균 환자 매출',f.length?fmt(avg(f))+'원':'—','기간 평균'],['기간 CT / MRI',`${fmt(v.reduce((s,x)=>s+(+x.ct||0),0))} / ${fmt(v.reduce((s,x)=>s+(+x.mri||0),0))}`,'처방 건수 합']];
 $('kpis').innerHTML=k.map(([a,b,c])=>`<div class="kpi"><span>${esc(a)}</span><b>${esc(b)}</b><i>${esc(c)}</i></div>`).join('');
 $('subline').innerHTML=`${esc(today)} (${WD[wd]}) 기준 · 기록 ${fmt(visits.length)}명, 119 ${fmt(e119.length)}건${isSample?'<span class="sample">예시 데이터 · 실제 환자 아님</span>':''}`;
 const docs=[...new Set(visits.map(x=>x.doctor).filter(Boolean))].sort(),cur=$('doc').value;$('doc').innerHTML='<option value="">전체</option>'+docs.map(d=>`<option ${d===cur?'selected':''}>${esc(d)}</option>`).join('')}
function renderDays(){const days=[...new Set(visits.map(v=>v.date))].sort().reverse().slice(0,14);
 $('days').innerHTML='<tr><th>날짜</th><th>내원</th><th>입원</th><th>CT</th><th>평균체류</th></tr>'+days.map(d=>{const s=daySummary(d);return`<tr><td>${esc(d.slice(5))} ${s.요일}</td><td class="n">${s.내원}</td><td class="n">${s.입원}</td><td class="n">${s.CT}</td><td class="n">${s['평균체류(분)']===''?'—':s['평균체류(분)']+'분'}</td></tr>`}).join('');
 $('storeInfo').textContent=`${days.length?days[days.length-1]+' ~ '+days[0]+' 등 ':''}${[...new Set(visits.map(v=>v.date))].length}일치 기록${lastSave?' · 마지막 저장 '+lastSave:''}${desktop?.fs?' · 문서\\응급실통계 폴더':''}`}
function renderAll(){renderKpis();renderCat();renderCharts();renderDays()}
$('range').onchange=renderAll;$('doc').onchange=()=>{renderKpis();renderCharts()};
$('toData').onclick=()=>$('data').scrollIntoView({behavior:'smooth'});
$('colHelp').innerHTML='<b>진료 데이터</b>: '+Object.entries(VCOL).map(([k,a])=>esc(a.slice(0,3).join('/'))).join(' · ')+'<br><b>119</b>: '+Object.entries(ECOL).map(([k,a])=>esc(a.slice(0,3).join('/'))).join(' · ')+'<br>이름은 119 자료와 맞출 때만 쓰고 저장하지 않습니다.';

/* ---------- 엑셀 넣기 ---------- */
async function readSheet(file){const buf=await file.arrayBuffer();const wb=XLSX.read(buf,{type:'array',cellDates:true});const ws=wb.Sheets[wb.SheetNames[0]];return XLSX.utils.sheet_to_json(ws,{defval:'',raw:true})}
function mapVisit(rows){if(!rows.length)return{c:{},rows:[]};const H=Object.keys(rows[0]),c={};for(const k in VCOL)c[k]=findCol(H,VCOL[k]);
 return{c,rows:rows.map(r=>{const dt=r[c.date];const lv=r[c.leave];return{date:toDate(dt),arrive:toTime(c.arrive?r[c.arrive]:dt),leave:toTime(lv),leaveDate:toDate(lv)&&String(lv).length>8?toDate(lv):null,regno:c.regno?String(r[c.regno]).trim():'',name:c.name?String(r[c.name]).trim():'',
  dispo:normDispo(r[c.dispo]),doctor:c.doctor?String(r[c.doctor]).trim():'',ct:c.ct?num(r[c.ct]):null,mri:c.mri?num(r[c.mri]):null,fee:c.fee?num(r[c.fee]):null,route:normRoute(r[c.route]),ktas:c.ktas?num(r[c.ktas]):null,age:c.age?num(r[c.age]):null,sex:c.sex?String(r[c.sex]).trim():'',dx:c.dx?String(r[c.dx]).trim():'',ward:c.ward?String(r[c.ward]).trim():''}}).filter(r=>r.date)}}
function map119(rows){if(!rows.length)return{c:{},rows:[]};const H=Object.keys(rows[0]),c={};for(const k in ECOL)c[k]=findCol(H,ECOL[k]);
 return{c,rows:rows.map(r=>({date:toDate(r[c.date]),time:toTime(c.time?r[c.time]:r[c.date]),regno:c.regno?String(r[c.regno]).trim():'',name:c.name?String(r[c.name]).trim():'',place:c.place?String(r[c.place]).trim():'',area:c.area?String(r[c.area]).trim():'',unit:c.unit?String(r[c.unit]).trim():'',symptom:c.symptom?String(r[c.symptom]).trim():'',cause:c.cause?String(r[c.cause]).trim():''})).filter(r=>r.date)}}
function dropSample(){if(isSample){visits=[];e119=[];isSample=false}}
const hk=t=>{let h=2166136261;for(const ch of String(t))h=Math.imul(h^ch.codePointAt(0),16777619);return'n'+(h>>>0).toString(36)};
function link119(){/* 이름은 저장하지 않고 맞춤용 해시(nk)만 남김 */for(const x of[...visits,...e119]){if(x.name){x.nk=hk(x.name);delete x.name}}
 const keys=new Set();for(const x of e119){if(x.regno)keys.add(x.date+'|r'+x.regno);if(x.nk)keys.add(x.date+'|'+x.nk)}
 let n=0;for(const v of visits){if((v.regno&&keys.has(v.date+'|r'+v.regno))||(v.nk&&keys.has(v.date+'|'+v.nk))){if(v.route!=='119'){v.route='119';n++}}}return n}
$('fVisit').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{if(typeof XLSX==='undefined')throw new Error('엑셀 도구를 불러오지 못했습니다.');const{c,rows}=mapVisit(await readSheet(f));if(!rows.length)throw new Error('날짜 열을 찾지 못했습니다. 열 이름을 확인해 주세요.');
  dropSample();const add=mergeVisits(rows);const lk=link119();const found=Object.entries(c).filter(([,v])=>v).map(([k])=>k);
  $('impSt').className='st ok';$('impSt').textContent=`${rows.length}행 읽음, 새 환자 ${add}명 추가${lk?`, 119 자료와 ${lk}명 맞춤`:''}. 찾은 열: ${found.join(', ')}`;await persist();renderAll()}catch(err){$('impSt').className='st w';$('impSt').textContent=err.message}};
$('f119').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{if(typeof XLSX==='undefined')throw new Error('엑셀 도구를 불러오지 못했습니다.');const{c,rows}=map119(await readSheet(f));if(!rows.length)throw new Error('날짜 열을 찾지 못했습니다.');
  dropSample();const k=new Set(e119.map(x=>x.date+x.time+x.regno+x.place));let add=0;for(const r of rows){const kk=r.date+r.time+r.regno+r.place;if(!k.has(kk)){e119.push(r);k.add(kk);add++}}const lk=link119();
  $('impSt').className='st ok';$('impSt').textContent=`119 ${rows.length}건 읽음, 새로 ${add}건${lk?`, 진료 기록 ${lk}명과 맞춤`:''}. 찾은 열: ${Object.entries(c).filter(([,v])=>v).map(([k])=>k).join(', ')}`;await persist();renderAll()}catch(err){$('impSt').className='st w';$('impSt').textContent=err.message}};
$('clearSample').onclick=()=>{if(!isSample){$('saveSt').textContent='예시 데이터가 아닙니다. 실제 기록은 지우지 않습니다.';return}visits=[];e119=[];isSample=false;renderAll();$('saveSt').textContent='예시 데이터를 지웠습니다.'};

/* ---------- 엑셀 만들기 ---------- */
function buildBook(){const wb=XLSX.utils.book_new();const days=[...new Set(visits.map(v=>v.date))].sort();const sums=days.map(daySummary);
 XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(sums.map(({docs,...s})=>s)),'일별요약');
 const wdRows=WD.map((w,i)=>{const a=sums.filter(s=>pd(s.날짜).getDay()===i);return{요일:w,날짜수:a.length,'평균 내원':a.length?+avg(a.map(s=>s.내원)).toFixed(1):'','평균 입원':a.length?+avg(a.map(s=>s.입원)).toFixed(1):''}});
 XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(wdRows),'요일별평균');
 const dr=[];for(const s of sums)for(const[d,x]of Object.entries(s.docs))dr.push({날짜:s.날짜,과장:d,...x});XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(dr),'과장별');
 XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(visits.map(v=>({날짜:v.date,내원시각:v.arrive,퇴실시각:v.leave,'체류(분)':los(v)??'',등록번호:v.regno,진료결과:v.dispo,응급실과장:v.doctor,CT:v.ct??'',MRI:v.mri??'',진료비:v.fee??'',내원수단:v.route,KTAS:v.ktas??'',나이:v.age??'',성별:v.sex,진단:v.dx,입원과:v.ward}))),'환자목록');
 if(e119.length)XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(e119.map(x=>({날짜:x.date,시각:x.time,등록번호:x.regno,발생장소:x.place,발생지역:x.area,구급대:x.unit,증상:x.symptom,원인:x.cause}))),'119');
 return wb}
async function saveXlsx(){const st=$('saveSt');try{if(typeof XLSX==='undefined')throw new Error('엑셀 도구를 불러오지 못했습니다.');const wb=buildBook();
  if(desktop?.fs&&S){const p=DIR+'\\응급실통계.xlsx';await desktop.fs.writeFile(p,XLSX.write(wb,{type:'base64',bookType:'xlsx'}),'base64');lastSave=new Date().toLocaleString('ko-KR');st.className='st ok';st.textContent='저장: '+p;renderDays();return p}
  if(STANDALONE){XLSX.writeFile(wb,`응급실통계_${ymd(new Date()).replace(/-/g,'')}.xlsx`);st.className='st ok';st.textContent='엑셀을 내려받았습니다.';return}
  if(!downloads)throw new Error('이 화면에서는 파일을 저장할 수 없습니다. 앱으로 설치해 주세요.');
  await downloads.save({filename:`응급실통계_${ymd(new Date()).replace(/-/g,'')}.xlsx`,data:new Uint8Array(XLSX.write(wb,{type:'array',bookType:'xlsx'}))});st.className='st ok';st.textContent='엑셀을 내려받았습니다.'}
 catch(err){st.className='st w';st.textContent=err?.code==='cancelled'?'저장을 취소했습니다.':(err.message||'저장하지 못했습니다.')}}
$('xlsx').onclick=saveXlsx;$('xlsx2').onclick=saveXlsx;

/* ---------- 데스크톱 앱: 보관·OCS 읽기·23:55 자동 ---------- */
const STANDALONE=!window.claude;
let desktop=null,sample=null,downloads=null,DIR='',S='',stopFlag=false,busy=false,ctl=null;
async function ensure(){if(S)return true;if(!desktop?.fs)return false;const p=await desktop.permissions.request(['full-access']).catch(()=>({}));if(p['full-access']!=='granted')return false;
 DIR=(await desktop.os.homedir())+'\\Documents\\응급실통계';await desktop.fs.mkdir(DIR,{recursive:true});const t=(await desktop.os.tmpdir())+'\\erstats';await desktop.fs.mkdir(t,{recursive:true});
 const sp=t+'\\ocs.ps1';await desktop.fs.writeFile(sp,'\uFEFF'+$('ps1').textContent.replace(/\r?\n/g,'\r\n'),'utf8');S=sp;return true}
async function persist(){if(isSample)return;if(STANDALONE){try{localStorage.setItem('erstats-data',JSON.stringify({visits,e119}))}catch(_){}return}if(!desktop?.fs||!S)return;try{await desktop.fs.writeFile(DIR+'\\data.json',JSON.stringify({v:1,visits,e119,saveAt:$('saveAt').value,autoOn:$('autoOn').checked,lastAuto}),'utf8')}catch(_){}}
async function load(){try{const t=await desktop.fs.readFile(DIR+'\\data.json','utf8');const d=JSON.parse(t);visits=d.visits||[];e119=d.e119||[];isSample=false;if(d.saveAt)$('saveAt').value=d.saveAt;if(d.autoOn===false)$('autoOn').checked=false;lastAuto=d.lastAuto||''}catch(_){}}
async function ps(cmd,args=''){const res=S.replace(/ocs\.ps1$/,'res.json');try{await desktop.fs.rm(res,{force:true})}catch(_){}
 const r=await desktop.childProcess.exec(`powershell -NoProfile -ExecutionPolicy Bypass -File "${S}" -Cmd ${cmd} -Res "${res}" ${args}`,{timeout:45000});
 try{return JSON.parse((await desktop.fs.readFile(res,'utf8')).replace(/^\uFEFF/,''))}catch(_){return{ok:false,err:(r.stderr||'결과 없음').slice(0,160)}}}
function log(t,c){const li=document.createElement('li');li.textContent=t;if(c)li.style.color=c==='w'?'var(--warn)':'var(--acc)';$('log').append(li);li.scrollIntoView({block:'nearest'})}
const FORBID=/발행|완료|삭제|저장|서명|전송|SET|셋트|처방|오더|입력|수정|취소|등록|아니|OK|확인/i;
const STEP=`너는 응급실 OCS(NGTech NGTMediPlus EMR) 화면을 읽어 통계용 표를 만드는 도우미다. OCS 맨 앞 창 캡처 1장(가로 {W}px × 세로 {H}px)과 창 글자(있을 때)를 받는다.
목표: 오늘({TODAY}) 응급실에 온 모든 환자 목록을 빠짐없이 읽는다. 좌측 '응급' 탭 환자 목록(또는 응급실 내원현황/통계 화면)이 대상이다.
- 응급 탭 목록이 안 보이면 좌측의 '응급' 탭만 클릭한다(action click, target "응급"). 그 외 버튼은 누르지 않는다.
- 목록이 화면보다 길면 목록 위에서 아래로 스크롤한다(action scroll, delta -360). 맨 아래까지 읽었으면 done.
- 왼쪽 진료일자 근처에서는 휠 금지(날짜가 바뀐다). 팝업이 떠 있으면 popup=true, 아무것도 누르지 않는다.
- rows에는 이 화면에 보이는 오늘 환자 행을 모두 넣는다. 보이지 않는 값은 ""로 둔다. 이름은 넣지 않는다.
  date(YYYY-MM-DD), arrive(HH:MM 내원), leave(HH:MM 퇴실, 아직이면 ""), regno(등록번호), dispo(입원/귀가/전원/사망/진료중), doctor(담당 응급실 과장 이름), ward(입원과·병실), route(119/자가/타병원), ktas(숫자), age(숫자), sex(M/F), ct(CT 처방 있으면 1), mri(MRI 처방 있으면 1), fee(진료비 숫자).
  목록에서 노란색 이름은 입원 환자다.
이미 읽은 등록번호: {SEEN}
창 글자(UI 자동화, 없을 수 있음):
{UIA}
JSON 하나로만 답한다:
{"popup":false,"listVisible":true,"rows":[{"date":"","arrive":"","leave":"","regno":"","dispo":"","doctor":"","ward":"","route":"","ktas":"","age":"","sex":"","ct":"","mri":"","fee":""}],"action":{"type":"scroll|click|done","x":0,"y":0,"delta":-360,"target":""}}`;
async function snapshot(auto){if(busy)return;busy=true;stopFlag=false;$('snapNow').disabled=true;$('snapStop').hidden=false;$('log').innerHTML='';const st=$('snapSt');st.className='st';
 const end=(m,c)=>{st.className='st '+(c||'');st.textContent=m;log(m,c==='w'?'w':'o');busy=false;$('snapNow').disabled=false;$('snapStop').hidden=true};
 try{if(!(await ensure()))return end('앱으로 설치하고 전체 접근을 허용해야 OCS를 읽을 수 있습니다.','w');if(!sample)return end('Claude 사용이 허용되지 않아 OCS 화면을 읽을 수 없습니다.','w');
  const today=ymd(new Date()),got=new Map(),last=[];let clicks=0;
  for(let i=1;i<=20;i++){if(stopFlag)return end('멈췄습니다.','w');st.textContent=`OCS 화면 ${i} 읽는 중… (10~40초)`;
   const png=S.replace(/ocs\.ps1$/,`s${pad(i)}.png`);const cap=await ps('capture',`-Out "${png}"`);if(!cap.ok)return end(cap.err==='nowin'?'OCS 창을 찾지 못했습니다. OCS를 열어 두세요.':'캡처 실패: '+cap.err,'w');
   const u=await ps('uia');const blob=new Blob([await desktop.fs.readFile(png)],{type:'image/png'});desktop.fs.rm(png,{force:true}).catch(()=>{});
   ctl=new AbortController();const r=await sample.json(STEP.replace('{W}',cap.sw).replace('{H}',cap.sh).replace('{TODAY}',today).replace('{SEEN}',[...got.keys()].slice(-60).join(',')||'없음').replace('{UIA}',(u.ok?u.text:'').slice(0,6000)||'(없음)'),{images:[blob],signal:ctl.signal,cache:false});
   if(r?.popup)return end('OCS에 팝업이 떠 있어 멈췄습니다. 닫고 다시 눌러 주세요.','w');
   let add=0;for(const x of r?.rows||[]){const row={date:toDate(x.date)||today,arrive:toTime(x.arrive),leave:toTime(x.leave),regno:String(x.regno||'').trim(),dispo:normDispo(x.dispo),doctor:String(x.doctor||'').trim(),ward:String(x.ward||'').trim(),route:normRoute(x.route),ktas:num(x.ktas),age:num(x.age),sex:String(x.sex||''),ct:num(x.ct),mri:num(x.mri),fee:num(x.fee)};
    if(row.date!==today)continue;const k=row.regno||row.arrive;if(!k)continue;if(!got.has(k))add++;got.set(k,Object.assign(got.get(k)||{},Object.fromEntries(Object.entries(row).filter(([,v])=>v!=null&&v!==''))))}
   log(`화면 ${i}: ${add}명 새로 읽음 (누적 ${got.size}명)`);const a=r?.action||{};
   if(a.type==='done')break;if(a.type==='scroll'&&add===0&&last.at(-1)==='scroll0')break;
   if(a.type==='click'){if(FORBID.test(a.target||'')||!/응급/.test(a.target||'')||++clicks>2){log(`"${a.target||''}" 클릭은 하지 않습니다.`,'w');break}}
   if(!['click','scroll'].includes(a.type)||!(a.x>=0&&a.y>=0&&a.x<=cap.sw&&a.y<=cap.sh))break;
   const X=Math.round(cap.left+a.x/cap.scale),Y=Math.round(cap.top+a.y/cap.scale);const res=await ps(a.type,`-X ${X} -Y ${Y} -Delta ${a.delta||-360}`);if(!res.ok)return end('OCS 조작 실패: '+res.err,'w');
   last.push(a.type==='scroll'?(add?'scroll':'scroll0'):'click');await new Promise(z=>setTimeout(z,1200))}
  if(!got.size)return end('오늘 환자를 읽지 못했습니다. OCS 응급 탭을 띄워 두세요.','w');
  dropSample();const add=mergeVisits([...got.values()]);link119();await persist();const p=await saveXlsx();if(auto){lastAuto=today;await persist()}
  renderAll();end(`오늘 ${got.size}명 읽음(새로 ${add}명), ${p?'엑셀 저장 완료':'엑셀 저장 실패'}`,'ok')}
 catch(err){end(err?.code==='cancelled'?'멈췄습니다.':(err?.message||'오류가 났습니다.'),'w')}}
$('snapNow').onclick=()=>snapshot(false);$('snapStop').onclick=()=>{stopFlag=true;ctl?.abort()};
$('saveAt').onchange=persist;$('autoOn').onchange=persist;
let lastAuto='';
setInterval(()=>{if(!desktop?.fs||!$('autoOn').checked||busy)return;const n=new Date(),t=pad(n.getHours())+':'+pad(n.getMinutes()),today=ymd(n);if(t>=$('saveAt').value&&lastAuto!==today)snapshot(true)},30000);

(async()=>{makeSample();
 if(STANDALONE){try{const d=JSON.parse(localStorage.getItem('erstats-data')||'null');if(d&&d.visits?.length){visits=d.visits;e119=d.e119||[];isSample=false}}catch(_){}}
 renderAll();
 try{desktop=await window.claude?.use?.('desktop')}catch(_){}try{sample=await window.claude?.use?.('sample')}catch(_){}try{downloads=await window.claude?.use?.('downloads')}catch(_){}
 const note=$('appNote');
 if(desktop?.fs&&(await desktop.os.platform().catch(()=>''))==='win32'){note.textContent=`앱이 켜져 있는 동안 매일 ${$('saveAt').value}에 OCS를 읽고 문서\\응급실통계\\응급실통계.xlsx에 저장합니다. 창을 닫으면 자동 저장도 멈춥니다.`;
  if(await ensure()){await load();renderAll()}}
 else{$('snapNow').disabled=true;const st=await desktop?.install?.state?.().catch(()=>null);
  note.textContent=STANDALONE?'이 화면(8765 트윈 등)에서는 엑셀 넣기와 그래프를 쓸 수 있고, 넣은 자료는 이 PC의 브라우저에 보관됩니다. OCS 자동 읽기와 23:55 자동 저장은 Claude 데스크톱 앱에 설치한 화면에서 동작합니다.':'OCS 읽기와 23:55 자동 저장은 병원 Windows PC의 Claude 데스크톱 앱에 이 페이지를 앱으로 설치해야 동작합니다. 지금은 엑셀 넣기와 그래프만 쓸 수 있고, 넣은 자료는 이 화면을 닫으면 사라집니다.';
  if(st==='available'||st==='installed'){const b=document.createElement('button');b.type='button';b.className='g';b.style.marginTop='8px';b.textContent=st==='installed'?'앱 열기':'앱으로 설치';b.onclick=()=>desktop.install[st==='installed'&&desktop.install.open?'open':'request']().catch(()=>{});note.after(b)}}
})();
}
