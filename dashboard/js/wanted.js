// ---------- Gesuchte Wagen ----------
// Nicht ausgemusterte Fuhrpark-Nummern ohne Fahrt, groß zum Abgleich am Bahnsteig.
// Gefahren zählt über alle Fahrten (DATA), unabhängig von der Heimatregion.
// Eine gewählte Linie ergänzt je Baureihe, die dort schon fuhr, die Nummern,
// die nur auf dieser Linie noch fehlen (Kachel in Linienfarbe).
(function(){
  const WANTED_KEY="trwl-wanted-hidden";
  const LINE_KEY="trwl-wanted-line";
  const body=document.getElementById("wantedBody");
  const chipsEl=document.getElementById("wantedClasses");
  const linesEl=document.getElementById("wantedLines");
  const findEl=document.getElementById("wantedFind");
  const summaryEl=document.getElementById("wantedSummary");
  if(!body) return;

  function normKey(n){
    const s=String(n==null?"":n).trim();
    return /^\d+$/.test(s)?String(+s):s;
  }
  function loadHidden(){
    try { return new Set(JSON.parse(localStorage.getItem(WANTED_KEY)||"[]")); }
    catch(e){ return new Set(); }
  }
  function saveHidden(){
    try { localStorage.setItem(WANTED_KEY, JSON.stringify([...hidden].sort())); } catch(e){}
  }
  let hidden=loadHidden();
  let line="";
  try { line=localStorage.getItem(LINE_KEY)||""; } catch(e){}
  function saveLine(){
    try { if(line) localStorage.setItem(LINE_KEY,line); else localStorage.removeItem(LINE_KEY); } catch(e){}
  }
  const LC=DATA.lineColors||{};

  const types=(DATA.vehicleRoster&&DATA.vehicleRoster.types)||{};
  const ridden=new Map();
  const riddenOnLine=new Map();  // Linie -> Baureihe -> Nummern
  (DATA.vehicles||[]).forEach(r=>{
    const loc=r.locClass||"", num=normKey(r.vehicleNumber);
    if(!ridden.has(loc)) ridden.set(loc,new Set());
    ridden.get(loc).add(num);
    if(!r.line) return;
    if(!riddenOnLine.has(r.line)) riddenOnLine.set(r.line,new Map());
    const byLoc=riddenOnLine.get(r.line);
    if(!byLoc.has(loc)) byLoc.set(loc,new Set());
    byLoc.get(loc).add(num);
  });
  const classes=Object.keys(types)
    .sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}))
    .map(name=>{
      const active=(types[name]||[]).filter(v=>!v.withdrawn);
      const seen=ridden.get(name)||new Set();
      const missing=active.filter(v=>!seen.has(normKey(v.number))).map(v=>String(v.number));
      return {name, active, total:active.length, missing};
    })
    .filter(c=>c.total>0);

  // Nur auf `key` fehlende Nummern einer Baureihe; null, wenn sie dort nie fuhr.
  function lineMissing(c, key){
    const onLine=riddenOnLine.get(key)?.get(c.name);
    if(!onLine) return null;
    const seen=ridden.get(c.name)||new Set();
    return c.active.map(v=>normKey(v.number)).filter(n=>seen.has(n)&&!onLine.has(n));
  }
  function lineStyle(key){
    const c=LC[key];
    return c?`background:${c[0]};color:${c[1]};border-color:${c[0]}`:"";
  }
  function badge(key){
    const c=LC[key];
    const st=c?` style="background:${c[0]};color:${c[1]}"`:"";
    return `<span class="line-badge"${st}>${esc(lineName(key)||"(ohne Linie)")}</span>`;
  }
  // Linien, auf denen eine eingeblendete Baureihe schon fuhr.
  function shownLines(){
    const shown=classes.filter(c=>!hidden.has(c.name));
    const out=[];
    riddenOnLine.forEach((byLoc,key)=>{
      let n=0, any=false;
      shown.forEach(c=>{ const m=byLoc.has(c.name)&&lineMissing(c,key); if(m){ any=true; n+=m.length; } });
      if(any) out.push({key, n});
    });
    return out.sort((a,b)=>lineName(a.key).localeCompare(lineName(b.key),undefined,{numeric:true})
      ||lineOperator(a.key).localeCompare(lineOperator(b.key)));
  }

  function renderChips(){
    chipsEl.innerHTML=classes.map(c=>{
      const on=!hidden.has(c.name);
      return `<button type="button" class="wanted-chip${on?" on":""}" data-cls="${esc(c.name)}"
        aria-pressed="${on}">${esc(c.name)} <span>${c.missing.length}</span></button>`;
    }).join("");
  }
  function renderLines(){
    const list=shownLines();
    linesEl.innerHTML=list.map(l=>{
      const on=l.key===line;
      return `<button type="button" class="wanted-line${on?" on":""}" data-line="${esc(l.key)}"
        aria-pressed="${on}" title="${esc(lineOperator(l.key))}">${badge(l.key)}<span class="muted">${l.n}</span></button>`;
    }).join("");
    linesEl.hidden=!list.length;
    return list;
  }
  function render(){
    const lines=renderLines();
    const activeLine=lines.some(l=>l.key===line)?line:"";
    if(!classes.length){
      body.innerHTML='<p class="muted">Kein Fuhrpark hinterlegt. Nummern je Baureihe im Tag-Editor unter Fahrzeuge → Fuhrpark anlegen und das Dashboard neu bauen.</p>';
      summaryEl.textContent="";
      return;
    }
    const q=normKey(findEl.value).toLowerCase();
    const shown=classes.filter(c=>!hidden.has(c.name));
    let nMissing=0;
    const lineTitle=activeLine?esc("Auf "+lineName(activeLine)+" noch nicht gefahren"):"";
    const html=shown.map(c=>{
      const extra=new Set(activeLine?(lineMissing(c,activeLine)||[]):[]);
      const missing=new Set(c.missing.map(normKey));
      const all=c.active.map(v=>String(v.number)).filter(n=>missing.has(normKey(n))||extra.has(normKey(n)));
      const nums=q?all.filter(n=>normKey(n).toLowerCase().includes(q)):all;
      nMissing+=nums.length;
      const done=c.total-c.missing.length;
      const onLine=extra.size?` · ${extra.size} nur auf ${esc(lineName(activeLine))}`:"";
      const head=`<h3 class="wanted-head">${esc(c.name)}
        <span class="muted">${c.missing.length} von ${c.total} fehlen · ${done} gefahren${onLine}</span></h3>`;
      let tiles;
      if(!all.length) tiles='<p class="wanted-done">Alle gefahren ✓</p>';
      else if(!nums.length) tiles=`<p class="muted">Keine fehlende Nummer passt zu „${esc(findEl.value.trim())}“ – schon gefahren oder nicht im Fuhrpark.</p>`;
      else tiles='<div class="wanted-grid">'+nums.map(n=>extra.has(normKey(n))
        ?`<span class="wanted-num on-line" style="${lineStyle(activeLine)}" title="${lineTitle}">${esc(n)}</span>`
        :`<span class="wanted-num">${esc(n)}</span>`).join("")+'</div>';
      return `<section class="wanted-cls">${head}${tiles}</section>`;
    }).join("");
    body.innerHTML=html||'<p class="muted">Keine Baureihe ausgewählt.</p>';
    summaryEl.textContent=shown.length?nMissing+" gesucht":"";
  }

  chipsEl.addEventListener("click",e=>{
    const btn=e.target.closest("[data-cls]");
    if(!btn) return;
    const name=btn.dataset.cls;
    if(hidden.has(name)) hidden.delete(name); else hidden.add(name);
    saveHidden();
    renderChips();
    render();
  });
  linesEl.addEventListener("click",e=>{
    const btn=e.target.closest("[data-line]");
    if(!btn) return;
    line=btn.dataset.line===line?"":btn.dataset.line;
    saveLine();
    render();
  });
  findEl.addEventListener("input",render);
  renderChips();
  render();
})();
