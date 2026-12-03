(function () {
  'use strict';

  const STORAGE_KEY = 'aura100_reading_studio_v1';
  const PASSAGES = [
    { id:'urban-gardens', level:'A2', topic:'Community', title:'A Garden Above the City', minutes:3,
      text:'When the old rooftop of the Maple Street library was repaired, the neighbours had an unusual idea. They turned the empty space into a small garden. At first, only six people joined the project. They brought seeds, reused wooden boxes and collected rainwater in large containers. Three months later, the garden was producing tomatoes, beans and fresh herbs. The library began to organise short workshops where children learned how plants grow. The project did more than provide food. People who had lived in the same building for years finally started talking to one another. The neighbours now take turns watering the plants, and the library hopes to add a second garden next spring.',
      vocab:[['rooftop','azotea'],['reused','reutilizado'],['take turns','turnarse']],
      questions:[
        {q:'What was the rooftop used for before the project?',a:['A sports area','An empty space','A restaurant'],correct:1,why:'The passage says the rooftop was an empty space.'},
        {q:'How did the neighbours collect water?',a:['From a nearby river','In large containers','From the library kitchen'],correct:1,why:'They collected rainwater in large containers.'},
        {q:'What was an important social result?',a:['Neighbours began communicating','The library closed','People moved away'],correct:0,why:'The project helped neighbours who had not spoken before connect.'}
      ]},
    { id:'remote-work', level:'B1', topic:'Technology', title:'Rethinking the Working Day', minutes:4,
      text:'For many organisations, remote work began as a temporary response to an unexpected situation. Over time, however, it became a permanent option. Employees often value the flexibility: they can organise their day around focused tasks and avoid a long commute. Yet working from home is not automatically more productive. Some people struggle to separate professional responsibilities from personal time, while new employees may find it harder to build relationships with colleagues. Several companies have responded by introducing shared office days and clearer communication rules. The most successful arrangements tend to focus on results rather than the number of hours someone is visibly online. Remote work is therefore less a question of location than of trust, planning and communication.',
      vocab:[['commute','trayecto al trabajo'],['struggle','tener dificultades'],['arrangement','acuerdo / modalidad']],
      questions:[
        {q:'Why did remote work initially become common?',a:['It was a temporary response','Offices became illegal','Employees requested shorter holidays'],correct:0,why:'The text describes it as a temporary response to an unexpected situation.'},
        {q:'What difficulty may new employees experience?',a:['Finding internet providers','Building workplace relationships','Choosing their salary'],correct:1,why:'The passage notes that new employees may find relationships harder to build.'},
        {q:'What do successful arrangements prioritise?',a:['Visible online hours','Results and clear communication','Daily office attendance'],correct:1,why:'The final section emphasises results, trust, planning and communication.'}
      ]},
    { id:'repair-economy', level:'B2', topic:'Environment', title:'The Case for Repairing What We Own', minutes:5,
      text:'The popularity of inexpensive electronic products has made replacement seem easier than repair. A damaged pair of headphones or a slow laptop is often discarded, even when a relatively small component is responsible for the problem. This pattern has environmental consequences: manufacturing new devices requires energy and raw materials, while discarded electronics can contain substances that need careful treatment. In response, repair cafés and community workshops have appeared in many cities. Volunteers help residents diagnose faults and learn basic maintenance skills. Their impact should not be exaggerated; a local workshop cannot solve the global problem of electronic waste on its own. Nevertheless, such initiatives challenge the assumption that products are disposable. They also encourage manufacturers to make spare parts and repair information more accessible. A broader shift will require consumers, businesses and policymakers to share responsibility.',
      vocab:[['discarded','desechado'],['spare parts','repuestos'],['exaggerated','exagerado']],
      questions:[
        {q:'What makes replacement seem easier than repair?',a:['The low cost of some new products','A lack of electronic devices','A ban on community workshops'],correct:0,why:'The opening sentence links inexpensive products with the replacement habit.'},
        {q:'Why does the author mention the limits of repair cafés?',a:['To dismiss the initiatives','To avoid overstating their impact','To argue that volunteers lack skills'],correct:1,why:'The author recognises their value while noting they cannot solve the entire global problem.'},
        {q:'What wider change does the text support?',a:['Shared responsibility across society','More frequent product replacement','Ending all electronic manufacturing'],correct:0,why:'The final sentence calls for consumers, businesses and policymakers to share responsibility.'}
      ]},
    { id:'algorithmic-trust', level:'C1', topic:'Society', title:'When Recommendations Shape Our Choices', minutes:6,
      text:'Recommendation systems are frequently presented as neutral tools that simply identify what users are likely to enjoy. In practice, their influence is more complicated. By ranking some options above others, these systems help determine which information, cultural products and viewpoints receive attention. Personalisation can make large collections manageable, but it may also narrow exposure when past behaviour becomes the dominant guide to future suggestions. The problem is not necessarily that an algorithm deliberately persuades its audience; rather, repeated patterns of selection can produce effects that are difficult for an individual to notice. Greater transparency would help, although disclosure alone is insufficient if users cannot meaningfully adjust the system. A more accountable approach would combine understandable explanations, practical controls and regular evaluation of unintended consequences. Ultimately, trust depends less on claims of neutrality than on whether people can question and influence the systems organising their choices.',
      vocab:[['viewpoints','puntos de vista'],['dominant','predominante'],['accountable','responsable / sujeto a rendición de cuentas']],
      questions:[
        {q:'What is the central criticism of recommendation systems?',a:['They never personalise content','Their ranking can shape what receives attention','They are always intentionally persuasive'],correct:1,why:'The text argues that ranking influences the visibility of information and viewpoints.'},
        {q:'Why might personalisation narrow exposure?',a:['Past behaviour can dominate future suggestions','Users are unable to access large collections','Systems stop collecting any preferences'],correct:0,why:'The author warns that past behaviour can become the main basis for future recommendations.'},
        {q:'Which combination does the author favour?',a:['Neutrality claims and advertising','Explanations, user controls and evaluation','Removing all automated systems'],correct:1,why:'The proposed accountable approach combines these three elements.'}
      ]}
  ];

  const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const load = () => { try { const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'); return { history:Array.isArray(data.history)?data.history:[], completed:Array.isArray(data.completed)?data.completed:[] }; } catch { return {history:[],completed:[]}; } };
  let state = load();
  let active = null;
  let startedAt = 0;
  let answers = {};

  function save() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
  function mount() {
    const nav = document.querySelector('.sidebar-nav');
    const practice = [...(nav?.querySelectorAll('.sidebar-group-header') || [])].find(el => el.textContent.trim().toUpperCase() === 'PRACTICE');
    if (practice && !document.querySelector('[data-view="reading-studio"]')) {
      const button = document.createElement('button');
      button.className = 'nav-item'; button.dataset.view = 'reading-studio';
      button.innerHTML = '<span class="nav-icon">Aa</span><span class="nav-text">Reading Studio</span><span class="badge-mini-new">NEW</span>';
      button.addEventListener('click', () => window.app?.navigate('reading-studio'));
      practice.after(button);
    }
    const main = document.querySelector('.main-content');
    if (main && !document.getElementById('view-reading-studio')) {
      const section = document.createElement('section');
      section.id = 'view-reading-studio'; section.className = 'content-view';
      main.append(section);
    }
    const style = document.createElement('link'); style.rel='stylesheet'; style.href='reading-studio.css'; document.head.append(style);
    renderLibrary();
  }

  function renderLibrary(filter='all') {
    const root = document.getElementById('view-reading-studio'); if (!root) return;
    const total = state.history.length;
    const avg = total ? Math.round(state.history.reduce((sum,x)=>sum+x.score,0)/total) : 0;
    const completed = new Set(state.completed);
    const cards = PASSAGES.filter(p => filter==='all' || p.level===filter).map(p => `
      <article class="rs-card">
        <div class="rs-card-top"><span class="rs-level rs-${p.level.toLowerCase()}">${p.level}</span><span>${p.minutes} min · ${p.topic}</span></div>
        <h3>${escapeHTML(p.title)}</h3><p>${escapeHTML(p.text.slice(0,125))}...</p>
        <div class="rs-card-bottom"><span>${completed.has(p.id)?'Completado':'Lectura nueva'}</span><button class="btn btn-primary btn-sm" data-rs-start="${p.id}">${completed.has(p.id)?'Repetir':'Comenzar'}</button></div>
      </article>`).join('');
    root.innerHTML = `
      <div class="view-header"><div><h2 class="view-title">Reading Studio</h2><p class="view-subtitle">Lecturas originales por nivel CEFR, comprensión y vocabulario contextual.</p></div></div>
      <div class="rs-stats"><div><strong>${total}</strong><span>Lecturas realizadas</span></div><div><strong>${avg}%</strong><span>Promedio de aciertos</span></div><div><strong>${completed.size}/${PASSAGES.length}</strong><span>Textos completados</span></div></div>
      <div class="rs-toolbar"><div><h3>Biblioteca de lecturas</h3><p>Selecciona un texto y responde las preguntas sin consultar las respuestas.</p></div><div class="rs-filters">${['all','A2','B1','B2','C1'].map(l=>`<button class="rs-filter ${filter===l?'active':''}" data-rs-filter="${l}">${l==='all'?'Todos':l}</button>`).join('')}</div></div>
      <div class="rs-grid">${cards}</div>
      <div class="rs-history"><h3>Actividad reciente</h3>${state.history.length?state.history.slice(-5).reverse().map(x=>`<div class="rs-history-row"><span>${escapeHTML(x.title)} <small>${x.level} · ${new Date(x.date).toLocaleDateString()}</small></span><strong>${x.score}%</strong></div>`).join(''):'<p class="rs-empty">Tus resultados aparecerán aquí después de completar una lectura.</p>'}</div>`;
    root.querySelectorAll('[data-rs-filter]').forEach(b=>b.addEventListener('click',()=>renderLibrary(b.dataset.rsFilter)));
    root.querySelectorAll('[data-rs-start]').forEach(b=>b.addEventListener('click',()=>startPassage(b.dataset.rsStart)));
  }

  function startPassage(id) {
    active = PASSAGES.find(p=>p.id===id); if (!active) return;
    answers = {}; startedAt = Date.now();
    const root = document.getElementById('view-reading-studio');
    root.innerHTML = `
      <div class="rs-reading-head"><button class="btn btn-secondary btn-sm" id="rs-back">← Biblioteca</button><span class="rs-level rs-${active.level.toLowerCase()}">${active.level}</span><span class="rs-clock" id="rs-clock">00:00</span></div>
      <article class="rs-reading"><div class="rs-topic">${escapeHTML(active.topic)} · ${active.minutes} min</div><h2>${escapeHTML(active.title)}</h2><p class="rs-passage">${escapeHTML(active.text)}</p>
      <div class="rs-vocab"><h3>Vocabulary in context</h3>${active.vocab.map(([word,meaning])=>`<div><strong>${escapeHTML(word)}</strong><span>${escapeHTML(meaning)}</span></div>`).join('')}</div></article>
      <div class="rs-questions"><div class="rs-question-title"><h3>Reading comprehension</h3><span>${active.questions.length} questions</span></div>
      ${active.questions.map((q,i)=>`<fieldset class="rs-question"><legend>${i+1}. ${escapeHTML(q.q)}</legend>${q.a.map((a,j)=>`<label><input type="radio" name="rs-q-${i}" value="${j}"><span>${escapeHTML(a)}</span></label>`).join('')}</fieldset>`).join('')}
      <button class="btn btn-primary btn-large" id="rs-submit">Submit answers</button></div>`;
    root.querySelector('#rs-back').addEventListener('click',()=>renderLibrary());
    root.querySelectorAll('input[type=radio]').forEach(input=>input.addEventListener('change',()=>{answers[input.name]=Number(input.value);}));
    root.querySelector('#rs-submit').addEventListener('click',submit);
    const tick=()=>{const el=document.getElementById('rs-clock');if(el&&active)el.textContent=formatTime(Date.now()-startedAt);};
    tick(); window.clearInterval(window.__auraReadingClock); window.__auraReadingClock=window.setInterval(tick,1000);
  }

  function formatTime(ms) { const seconds=Math.floor(ms/1000); return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0'); }
  function submit() {
    if (!active) return;
    const missing=active.questions.length-Object.keys(answers).length;
    if(missing){window.app?.showToast?.(`Responde las ${missing} preguntas restantes.`,'cyan');return;}
    const score=Math.round(active.questions.reduce((n,q,i)=>n+(answers['rs-q-'+i]===q.correct?1:0),0)/active.questions.length*100);
    const elapsed=Date.now()-startedAt;
    const result={id:active.id,title:active.title,level:active.level,score,date:new Date().toISOString(),seconds:Math.round(elapsed/1000)};
    state.history.push(result); state.history=state.history.slice(-40);
    if(!state.completed.includes(active.id))state.completed.push(active.id);
    save(); window.clearInterval(window.__auraReadingClock);
    const root=document.getElementById('view-reading-studio');
    root.innerHTML=`
      <div class="rs-result"><div class="rs-result-score">${score}%</div><h2>${score>=80?'Strong comprehension':score>=60?'Good progress':'Keep practising'}</h2><p>${escapeHTML(active.title)} · ${formatTime(elapsed)}</p>
      <div class="rs-feedback">${active.questions.map((q,i)=>{const ok=answers['rs-q-'+i]===q.correct;return `<article class="${ok?'correct':'incorrect'}"><strong>${i+1}. ${escapeHTML(q.q)}</strong><p>${ok?'Correct':'Review this answer'}: ${escapeHTML(q.a[q.correct])}</p><small>${escapeHTML(q.why)}</small></article>`;}).join('')}</div>
      <button class="btn btn-primary btn-large" id="rs-finish">Back to Reading Studio</button></div>`;
    root.querySelector('#rs-finish').addEventListener('click',()=>renderLibrary());
  }

  window.AuraReadingStudio={mount,renderLibrary};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
})();