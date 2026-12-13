/* Extra screens for the Android app: Achievements and Settings (reminder + backup).
 * Loaded after app.js. Uses the same helpers (api, head, progressBar, toast ...) so it looks like the rest of the app. */
"use strict";

const hasAndroid = (fn) => !!(window.Android && typeof window.Android[fn] === "function");

/* ------------------------------------------------------------- Achievements */
screens.achievements = async (v) => {
  const a = await api("/achievements?user_id=" + state.uid);
  const s = a.streaks;
  const groups = [];
  a.badges.forEach((b) => { let g = groups.find((x) => x.name === b.group); if (!g) { g = { name: b.group, list: [] }; groups.push(g); } g.list.push(b); });
  const nextTxt = a.next_level ? (a.next_level_at - a.earned) + " more badge(s) to reach " + a.next_level : "Top level reached";
  v.innerHTML = head("Achievements", "Badges and streaks that grow as you log your days and finish your habits, tasks and goals.") + `
  <div class="grid g4">
    <div class="card stat"><div class="label">Logging streak</div><div class="value">${s.logging_current} day(s)</div><div class="sub">days in a row up to your latest check-in</div></div>
    <div class="card stat"><div class="label">Best logging streak</div><div class="value">${s.logging_best} day(s)</div><div class="sub">your record</div></div>
    <div class="card stat"><div class="label">Best habit streak</div><div class="value">${s.habit_best} day(s)</div><div class="sub">${s.perfect_days} perfect day(s) with 5 of 5 habits</div></div>
    <div class="card stat"><div class="label">Level</div><div class="value">${esc(a.level)}</div><div class="sub">${a.earned} of ${a.total} badges · ${esc(nextTxt)}</div></div>
  </div>
  ${groups.map((g) => `<div class="card" style="margin-top:16px"><h2>${esc(g.name)}</h2><div class="list">${g.list.map((b) => `
    <div class="item">
      <div style="flex:1 1 220px"><div class="title">${esc(b.title)}</div><div class="meta">${esc(b.desc)}</div>
        <div style="margin-top:8px">${progressBar(b.progress, b.earned ? "good" : "")}</div></div>
      <span class="pill ${b.earned ? "good" : ""}">${b.earned ? "Earned" : Math.min(b.current, b.target) + " / " + b.target}</span>
    </div>`).join("")}</div></div>`).join("")}`;
};

/* ------------------------------------------------------------- Settings */
function backupName() { return "lifestyle-habits-backup-" + new Date().toISOString().slice(0, 10) + ".json"; }
function stamp(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
function setStamp(key, val) { try { localStorage.setItem(key, val); } catch (e) { /* ignore */ } }

function applyRestore(text) {
  const r = window.LH_OFFLINE.restoreBackup(text);
  if (!r.ok) { toast(r.error || "Could not restore this backup.", true); return; }
  toast("Backup restored: " + r.accounts + " account(s), " + r.logs + " logged day(s). Please log in.");
  showAuth(); authTab("login"); $("#view").innerHTML = "";
}
window.LH_onBackupSaved = (ok) => { if (ok) { setStamp("lh_last_backup", new Date().toISOString().slice(0, 10)); toast("Backup saved."); if (location.hash === "#settings") render(); } else toast("Backup was not saved.", true); };
window.LH_onBackupPicked = () => {
  let text = "";
  try { text = window.Android.takePickedBackup(); } catch (e) { /* ignore */ }
  if (!text) { toast("No file was chosen.", true); return; }
  applyRestore(text);
};

screens.settings = async (v) => {
  const native = hasAndroid("getReminder");
  let rem = { enabled: false, hour: 20, minute: 0, notifications_allowed: true };
  if (native) { try { rem = Object.assign(rem, JSON.parse(window.Android.getReminder())); } catch (e) { /* use defaults */ } }
  const d = await api("/dashboard?user_id=" + state.uid);
  const hh = String(rem.hour).padStart(2, "0") + ":" + String(rem.minute).padStart(2, "0");
  const last = stamp("lh_last_backup");
  v.innerHTML = head("Settings", "Daily reminder, backup and your account.") + `
  <div class="card"><h2>Daily reminder</h2>
    ${native ? "" : '<p class="note">Reminders work in the Android app. Install the APK on your phone to use them.</p>'}
    <form id="remForm" class="inline">
      <label>Remind me at<input type="time" name="time" value="${hh}" required ${native ? "" : "disabled"}></label>
      <label>Reminder<select name="enabled" ${native ? "" : "disabled"}><option value="1" ${rem.enabled ? "selected" : ""}>On</option><option value="0" ${rem.enabled ? "" : "selected"}>Off</option></select></label>
      <button class="btn" type="submit" ${native ? "" : "disabled"}>Save</button>
      <button class="btn ghost" id="remTest" type="button" ${native ? "" : "disabled"}>Send a test</button>
    </form>
    ${native && rem.enabled && rem.notifications_allowed === false ? '<div class="callout bad" style="margin-top:12px">Notifications are blocked for this app. Allow them in the phone settings (Apps, Lifestyle &amp; Habits, Notifications) or the reminder will not show.</div>' : ""}
    <p class="note" style="margin-top:10px">The phone may show the reminder a few minutes around the chosen time to save battery.</p>
  </div>
  <div class="card" style="margin-top:16px"><h2>Backup and restore</h2>
    <p class="note">${last ? "Last backup: " + esc(last) + "." : "You have not saved a backup yet."} Your data lives only on this phone, so save a backup before changing phones or reinstalling the app.</p>
    <div class="inline" style="margin-top:10px"><button class="btn" id="bkSave" type="button">Save backup</button><button class="btn ghost" id="bkRestore" type="button">Restore from a backup</button></div>
    <input type="file" id="bkFile" accept=".json,application/json" hidden>
    <div class="callout" style="margin-top:12px">The backup file holds every account on this phone, including their (scrambled) passwords. Keep it private. Restoring replaces everything on this phone with the backup, then asks you to log in.</div>
  </div>
  <div class="card" style="margin-top:16px"><h2>This account</h2>
    <div class="list"><div class="item"><span>Name</span><strong>${esc(state.user.name)}</strong></div>
    <div class="item"><span>Username</span><strong>${esc(state.user.username)}</strong></div>
    <div class="item"><span>Days logged</span><strong>${d.days_logged}</strong></div></div>
  </div>`;

  $("#remForm").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!native) return;
    const [h, m] = e.target.time.value.split(":").map(Number);
    const on = e.target.enabled.value === "1";
    window.Android.setReminder(on, h, m);
    toast(on ? "Reminder set for " + e.target.time.value + " every day." : "Reminder turned off.");
    setTimeout(render, 600);
  });
  $("#remTest").addEventListener("click", () => { if (native) { window.Android.testNotification(); toast("Test notification sent."); } });

  $("#bkSave").addEventListener("click", () => {
    const json = window.LH_OFFLINE.exportBackup();
    if (hasAndroid("saveBackup")) { window.Android.saveBackup(json, backupName()); return; }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([json], { type: "application/json" })); a.download = backupName();
    document.body.appendChild(a); a.click(); a.remove(); setStamp("lh_last_backup", new Date().toISOString().slice(0, 10));
    toast("Backup downloaded."); setTimeout(render, 300);
  });
  $("#bkRestore").addEventListener("click", () => {
    if (!confirm("Restore replaces everything on this phone with the backup. Continue?")) return;
    if (hasAndroid("pickBackup")) window.Android.pickBackup(); else $("#bkFile").click();
  });
  $("#bkFile").addEventListener("change", async (e) => {
    const f = e.target.files[0]; if (!f) return;
    applyRestore(await f.text());
  });
};

/* ------------------------------------------------------------- v2.1 experience upgrades */
const userKey = (key) => "lh_" + key + "_" + (state.uid || "guest");
function readLocal(key, fallback) { try { const v = localStorage.getItem(userKey(key)); return v ? JSON.parse(v) : fallback; } catch (_) { return fallback; } }
function writeLocal(key, value) { try { localStorage.setItem(userKey(key), JSON.stringify(value)); } catch (_) { toast("Could not save this item on the phone.", true); } }
function applyTheme(theme) {
  const selected = theme === "auto" ? (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : theme;
  document.body.dataset.theme = selected;
}
function initTheme() {
  const pref = readLocal("theme", "auto"); applyTheme(pref);
  if (window.matchMedia) window.matchMedia("(prefers-color-scheme: light)").addEventListener("change", () => { if (readLocal("theme", "auto") === "auto") applyTheme("auto"); });
}
function safeDate(s) { return s ? new Date(s + "T12:00:00") : new Date(); }
function dayDiff(a, b) { return Math.round((safeDate(b) - safeDate(a)) / 86400000); }
function localMood() { return readLocal("moods", []); }
function motivationalLine(logs) {
  const count = logs.length;
  if (!count) return "Your journey starts with one small step. Log your first day today.";
  const avg = logs.reduce((n, x) => n + Number(x.productivity_rating || 0), 0) / count;
  if (avg >= 7) return "You are building a great rhythm. Keep protecting the habits that help you thrive.";
  if (avg >= 5) return "Progress is not perfection. One small improvement today is enough.";
  return "A difficult week does not define you. Start gently and celebrate showing up.";
}

screens.journey = async (v) => {
  const [lr, ar, hr] = await Promise.all([
    api("/daily-log?user_id=" + state.uid + "&limit=0"), api("/achievements?user_id=" + state.uid), api("/habits?user_id=" + state.uid)
  ]);
  const logs = lr.logs || [], first = logs[0], latest = logs[logs.length - 1];
  const total = logs.length, avgSleep = total ? logs.reduce((n,x)=>n+Number(x.sleep_hours||0),0)/total : 0;
  const avgProd = total ? logs.reduce((n,x)=>n+Number(x.productivity_rating||0),0)/total : 0;
  const habitRate = total ? logs.reduce((n,x)=>n+Number(x.habits_done||0),0)/(total*5) : 0;
  const daysBetween = first && latest ? dayDiff(first.log_date, latest.log_date) + 1 : 0;
  const earned = (ar.badges || []).filter(b=>b.earned);
  const mood = localMood();
  const milestones = [
    {icon:"🌱",title:"First check-in",desc:first ? fmtDate(first.log_date) : "Waiting for your first day",done:!!first},
    {icon:"🔥",title:"7-day explorer",desc:total>=7?"You logged at least 7 days":"Keep checking in to reach 7 days",done:total>=7},
    {icon:"🌟",title:"Habit builder",desc:habitRate>=.7?"Your habit completion passed 70%":"Reach 70% habit completion",done:habitRate>=.7},
    {icon:"🏆",title:"Growing stronger",desc:earned.length+" achievement badges earned",done:earned.length>0}
  ];
  v.innerHTML = head("My Journey", "Your story, your progress, and every small step that brought you here.") + `
    <div class="journey-hero"><div class="small">YOUR LIFESTYLE STORY</div><div class="big">${total} <span style="font-size:1rem;font-weight:600">days logged</span></div><p style="margin:4px 0 0;opacity:.92">${first?"Your first saved check-in was on "+fmtDate(first.log_date):"Your first chapter is waiting to begin."}</p><p style="margin:12px 0 0">${esc(motivationalLine(logs))}</p></div>
    <div class="grid g4" style="margin-top:14px">
      <div class="card stat"><div class="label">Journey span</div><div class="value">${daysBetween}</div><div class="sub">calendar days</div></div>
      <div class="card stat"><div class="label">Average sleep</div><div class="value">${total?n1(avgSleep)+" h":"–"}</div><div class="sub">across logged days</div></div>
      <div class="card stat"><div class="label">Average productivity</div><div class="value">${total?n1(avgProd)+" / 10":"–"}</div><div class="sub">your daily ratings</div></div>
      <div class="card stat"><div class="label">Habit completion</div><div class="value">${total?pct(habitRate):"–"}</div><div class="sub">five core habits</div></div>
    </div>
    <div class="grid g2" style="margin-top:14px">
      <div class="card"><h2>Your milestones</h2><div class="list">${milestones.map(m=>`<div class="item"><div><strong>${m.icon} ${m.title}</strong><div class="meta">${esc(m.desc)}</div></div><span class="pill ${m.done?"good":""}">${m.done?"Unlocked":"In progress"}</span></div>`).join("")}</div></div>
      <div class="card"><h2>Achievements collected</h2><div class="badge-grid">${earned.slice(0,8).map(b=>`<div class="badge-tile"><span class="emoji">🏅</span><strong>${esc(b.title)}</strong><div class="meta">${esc(b.group)}</div></div>`).join("") || '<div class="empty">Your first badge is waiting for you.</div>'}</div><p class="note" style="margin-top:10px">${earned.length} of ${(ar.badges||[]).length} badges collected · Level ${esc(ar.level||"Starter")}</p></div>
    </div>
    <div class="card" style="margin-top:14px"><h2>Recent chapters</h2>${logs.slice(-7).reverse().map(x=>`<div class="item" style="margin-bottom:7px"><span><strong>${fmtDate(x.log_date)}</strong><span class="meta"> · ${n1(x.sleep_hours)} h sleep · ${Number(x.steps||0).toLocaleString()} steps</span></span><span class="pill">${x.productivity_class||"Logged"}</span></div>`).join("") || '<div class="empty">Your daily check-ins will appear here.</div>'}</div>`;
};

screens.calendar = async (v) => {
  const lr = await api("/daily-log?user_id=" + state.uid + "&limit=365"), logs = lr.logs || [];
  const byDate = Object.fromEntries(logs.map(x=>[x.log_date,x]));
  let month = readLocal("calendar_month", new Date().toISOString().slice(0,7));
  const draw = (m) => {
    const [yy,mm]=m.split("-").map(Number), first=new Date(yy,mm-1,1), count=new Date(yy,mm,0).getDate(), offset=(first.getDay()+6)%7;
    const cells=[]; for(let i=0;i<offset;i++) cells.push('<div></div>');
    for(let d=1;d<=count;d++){const iso=yy+"-"+String(mm).padStart(2,"0")+"-"+String(d).padStart(2,"0"), row=byDate[iso], today=iso===todayIso();cells.push(`<div class="calendar-cell ${row?"done":""} ${today?"today":""}" title="${row?"Logged · "+row.habits_done+"/5 habits":"No check-in"}">${d}${row?'<span class="dot-day"></span>':""}</div>`);}
    return `<div class="calendar-grid">${["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(x=>`<div class="note" style="text-align:center">${x}</div>`).join("")}${cells.join("")}</div>`;
  };
  v.innerHTML=head("Monthly Calendar","See your consistency at a glance. Green days show a saved daily check-in.")+`<div class="card"><div class="inline" style="justify-content:space-between;align-items:center"><button class="btn ghost" id="calPrev">←</button><h2 id="calTitle"></h2><button class="btn ghost" id="calNext">→</button></div><div id="calGrid" style="margin-top:14px"></div><p class="note" style="margin-top:12px">${logs.length} logged day(s) in the last 365 days. This calendar reflects saved daily check-ins.</p></div>`;
  const paint=()=>{const [y,m]=month.split("-").map(Number);$("#calTitle").textContent=new Date(y,m-1,1).toLocaleDateString(undefined,{month:"long",year:"numeric"});$("#calGrid").innerHTML=draw(month);writeLocal("calendar_month",month);};
  $("#calPrev").onclick=()=>{const d=new Date(month+"-01T12:00:00");d.setMonth(d.getMonth()-1);month=d.toISOString().slice(0,7);paint();};
  $("#calNext").onclick=()=>{const d=new Date(month+"-01T12:00:00");d.setMonth(d.getMonth()+1);month=d.toISOString().slice(0,7);paint();}; paint();
};

screens.mood = async (v) => {
  const entries=localMood(), today=todayIso(), current=entries.find(x=>x.date===today);
  v.innerHTML=head("Mood Journal","A private space to notice how you feel and reflect on your day.")+`<div class="card"><h2>How are you feeling today?</h2><form id="moodForm" class="stack"><div class="mood-options">${["😞","😕","😐","🙂","😄"].map((e,i)=>`<button type="button" class="mood-choice ${current&&current.score===i+1?"selected":""}" data-score="${i+1}" aria-label="Mood ${i+1}">${e}</button>`).join("")}</div><input type="hidden" name="score" value="${current?current.score:3}"><label>Today's reflection<textarea name="note" rows="3" maxlength="500" placeholder="What affected your mood today?">${esc(current?current.note||"":"")}</textarea></label><button class="btn" type="submit">Save reflection</button></form><p class="note">Your journal is saved locally on this phone and is not sent to a server.</p></div><div class="card" style="margin-top:14px"><h2>Recent reflections</h2><div class="list">${entries.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,14).map(x=>`<div class="item"><div><strong>${fmtDate(x.date)} · ${["","😞","😕","😐","🙂","😄"][x.score]}</strong><div class="meta">${esc(x.note||"No written reflection")}</div></div></div>`).join("")||'<div class="empty">Your reflections will appear here.</div>'}</div></div>`;
  $$(".mood-choice").forEach(b=>b.onclick=()=>{$$(".mood-choice").forEach(x=>x.classList.remove("selected"));b.classList.add("selected");$("#moodForm [name=score]").value=b.dataset.score;});
  $("#moodForm").onsubmit=e=>{e.preventDefault();const f=formData(e.target),arr=localMood().filter(x=>x.date!==today);arr.push({date:today,score:Number(f.score),note:f.note||""});writeLocal("moods",arr);toast("Mood reflection saved on this phone.");render();};
};

screens.challenges = async (v) => {
  const lr=await api("/daily-log?user_id="+state.uid+"&limit=30"), logs=lr.logs||[], habits=await api("/habits?user_id="+state.uid);
  const days=logs.length, rate=days?logs.reduce((n,x)=>n+Number(x.habits_done||0),0)/(days*5):0, sleep=days?logs.reduce((n,x)=>n+Number(x.sleep_hours||0),0)/days:0, steps=days?logs.reduce((n,x)=>n+Number(x.steps||0),0)/days:0;
  const list=[{icon:"🌙",name:"Sleep consistency",desc:"Average at least 7 hours of sleep",value:Math.min(1,sleep/7),label:n1(sleep)+" / 7 h"},{icon:"🚶",name:"Daily movement",desc:"Average 7,500 steps per logged day",value:Math.min(1,steps/7500),label:Math.round(steps).toLocaleString()+" / 7,500 steps"},{icon:"✨",name:"Habit momentum",desc:"Complete at least 80% of core habits",value:Math.min(1,rate/.8),label:pct(rate)+" / 80%"}];
  v.innerHTML=head("Weekly Challenges","Small, achievable goals based on your recent check-ins.")+`<div class="callout">Challenges use your latest 30 days of logged data. Progress updates when you save a daily check-in.</div><div class="grid g2" style="margin-top:14px">${list.map(c=>`<div class="card"><div style="font-size:2rem">${c.icon}</div><h2>${c.name}</h2><p class="note">${c.desc}</p>${progressBar(c.value,c.value>=1?"good":"")}<p class="note">${c.label} ${c.value>=1?"· Completed!":""}</p></div>`).join("")}</div><div class="card" style="margin-top:14px"><h2>Custom habits</h2><p class="note">You currently have ${(habits.habits||[]).filter(h=>h.kind==="manual").length} custom habit(s). Add your own in Habit Tracker.</p><a class="btn" href="#habits" style="display:inline-block;text-decoration:none">Open Habit Tracker</a></div>`;
};

screens.assistant = async (v) => {
  const lr=await api("/daily-log?user_id="+state.uid+"&limit=14"), logs=lr.logs||[];
  let pred=null, adherence=null;
  try{pred=await api("/predict/productivity",{method:"POST",body:{user_id:state.uid}});}catch(_){ }
  try{adherence=await api("/predict/habit-adherence?user_id="+state.uid);}catch(_){ }
  const avg=(key)=>logs.length?logs.reduce((n,x)=>n+Number(x[key]||0),0)/logs.length:0;
  const tips=[];
  if(!logs.length) tips.push("Start with a daily check-in. A few days of data will help your insights become more useful.");
  else {
    if(avg("sleep_hours")<7) tips.push("Your recent average sleep is below 7 hours. Try moving bedtime earlier by 15 minutes for a few nights.");
    if(avg("steps")<7500) tips.push("Your recent step average is below your 7,500-step target. A short walk after a meal may help.");
    if(avg("exercise_minutes")<30) tips.push("Your exercise average is below 30 minutes. Start with a manageable 10-minute session.");
    if(avg("caffeine_mg")>200) tips.push("Your recent caffeine average is above 200 mg. Consider reducing it gradually, especially later in the day.");
    if(avg("mood_score")<5) tips.push("Your mood scores have been low recently. Consider a gentle routine and reach out to someone you trust if you need support.");
    if(!tips.length) tips.push("Your recent habits look balanced. Keep your routine steady and protect the progress you have built.");
  }
  v.innerHTML=head("Lifestyle Assistant","Personalized reflections based on the data saved in your app.")+`<div class="card"><div class="inline" style="align-items:center"><div style="font-size:2.2rem">🤖</div><div><h2>Your recent lifestyle check-in</h2><p class="note">Looking at up to 14 recent logged days.</p></div></div><div class="list" style="margin-top:12px">${tips.map(t=>`<div class="callout">${esc(t)}</div>`).join("")}</div><div class="grid g2" style="margin-top:14px"><div class="item"><span>Productivity model</span><strong>${pred&&pred.available?esc(pred.label):"Need more data"}</strong></div><div class="item"><span>Habit adherence forecast</span><strong>${adherence&&adherence.available?pct(adherence.predicted_habit_rate):"Need more data"}</strong></div></div><p class="note" style="margin-top:12px">This is an in-app, rule-based coaching summary, not a medical service or a separate generative AI model. Predictions are shown only when the configured models are available.</p></div>`;
};

/* Theme controls are added to the existing settings screen without removing reminders or backup. */
const previousSettings = screens.settings;
screens.settings = async (v) => {
  await previousSettings(v);
  const current=readLocal("theme","auto");
  const themeCard=document.createElement("div"); themeCard.className="card"; themeCard.style.marginTop="16px";
  themeCard.innerHTML=`<h2>Appearance</h2><p class="note">Choose automatic, light, or dark mode.</p><label>App theme<select id="themeChoice"><option value="auto">Automatic (follow phone)</option><option value="light">Light</option><option value="dark">Dark</option></select></label>`;
  $("#view").appendChild(themeCard); $("#themeChoice").value=current;
  $("#themeChoice").onchange=e=>{writeLocal("theme",e.target.value);applyTheme(e.target.value);toast("Appearance updated.");};
};

/* Initialize theme before the first screen is painted. */
initTheme();

screens.comparison = async (v) => {
  const lr=await api("/daily-log?user_id="+state.uid+"&limit=60"), logs=lr.logs||[];
  const split=Math.floor(logs.length/2), old=logs.slice(0,split), recent=logs.slice(split);
  const metric=(arr,key)=>arr.length?arr.reduce((n,x)=>n+Number(x[key]||0),0)/arr.length:null;
  const items=[{name:"Sleep",key:"sleep_hours",unit:" h"},{name:"Steps",key:"steps",unit:" steps"},{name:"Exercise",key:"exercise_minutes",unit:" min"},{name:"Productivity",key:"productivity_rating",unit:" / 10"},{name:"Mood",key:"mood_score",unit:" / 10"}];
  v.innerHTML=head("Progress Comparison","Compare your earlier check-ins with your most recent period.")+`<div class="callout">${logs.length<4?"Log at least four days to make this comparison more meaningful.":"The comparison splits your latest "+logs.length+" check-ins into an earlier period and a recent period."}</div><div class="card" style="margin-top:14px"><div class="scroll"><table><thead><tr><th>Metric</th><th>Earlier average</th><th>Recent average</th><th>Change</th></tr></thead><tbody>${items.map(m=>{const a=metric(old,m.key),b=metric(recent,m.key),d=a==null||b==null?null:b-a;return `<tr><td>${m.name}</td><td>${a==null?"–":(m.key==="steps"?Math.round(a).toLocaleString():n1(a))+m.unit}</td><td>${b==null?"–":(m.key==="steps"?Math.round(b).toLocaleString():n1(b))+m.unit}</td><td>${d==null?"–":(d>0?"+":"")+n1(d)+m.unit}</td></tr>`;}).join("")}</tbody></table></div></div><p class="note" style="margin-top:10px">Higher values are not always better (for example, caffeine and screen time). Use the numbers as reflection, not a score.</p>`;
};

/* Keep the mobile tab bar synchronized with the current screen. */
const baseRenderWithExtras = render;
render = async function () {
  if (state.uid) initTheme();
  await baseRenderWithExtras();
  const route=(location.hash||"#dashboard").slice(1);
  $$("#bottomNav a").forEach(a=>a.classList.toggle("on",a.dataset.route===route || (route==="comparison"&&a.dataset.route==="analytics")));
};


screens.more = async (v) => {
  const links=[
    ["sleep","Sleep Tracker","🌙","Daily sleep and wellness check-in"],
    ["tasks","Task Manager","✓","Organize your daily tasks"],
    ["goals","Goal Manager","🎯","Set goals and track progress"],
    ["predictions","AI Predictions","✨","See your model-based forecasts"],
    ["comparison","Progress Comparison","📈","Compare earlier and recent periods"],
    ["calendar","Monthly Calendar","🗓️","Review your logged days"],
    ["mood","Mood Journal","💜","Record private daily reflections"],
    ["challenges","Weekly Challenges","🏆","Work toward small weekly targets"],
    ["assistant","Lifestyle Assistant","🤖","Get data-based lifestyle suggestions"],
    ["achievements","Achievements","🥇","Explore badges and streaks"],
    ["report","Weekly Report","📄","Review and export your weekly report"],
    ["settings","Settings","⚙️","Appearance, reminders and backup"]
  ];
  v.innerHTML=head("More","Everything else in your Lifestyle & Habits app.")+`<div class="list">${links.map(x=>`<a class="item" href="#${x[0]}" style="text-decoration:none"><span><strong>${x[2]} ${x[1]}</strong><span class="meta" style="display:block">${x[3]}</span></span><span>→</span></a>`).join("")}</div>`;
};
