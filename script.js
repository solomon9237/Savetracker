/* ============ DATA LAYER ============ */
const STORE_KEY = 'asuapp_state_v1';

function loadState(){
  const raw = localStorage.getItem(STORE_KEY);
  if(raw) return JSON.parse(raw);
  return { user: null, goals: [], squadSeeded: false, squad: [] };
}
function saveState(){ localStorage.setItem(STORE_KEY, JSON.stringify(state)); }

let state = loadState();

const SQUAD_SEED_NAMES = ['Tomiwa', 'Chiamaka', 'Bashir', 'Ifeoma', 'David'];

function ensureSquadSeed(){
  if(state.squad.length === 0){
    state.squad = SQUAD_SEED_NAMES.map(name => ({
      name,
      saved: Math.floor(Math.random()*40000) + 4000
    }));
    saveState();
  }
}

/* ============ HELPERS ============ */
const naira = n => '₦' + Math.round(n).toLocaleString('en-NG');
const $ = sel => document.querySelector(sel);
const $$ = sel => document.querySelectorAll(sel);

function toast(msg){
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(()=> t.classList.remove('show'), 2200);
}

function initials(name){
  if(!name) return '?';
  return name.trim().split(/\s+/).slice(0,2).map(w=>w[0].toUpperCase()).join('');
}

/* ============ VIEW ROUTING ============ */
function showView(name){
  $$('.view').forEach(v => v.classList.remove('active'));
  $('#view-' + name).classList.add('active');
  $$('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.nav === name));
  $('#bottom-nav').style.display = (name === 'auth') ? 'none' : 'flex';
  if(name === 'home') renderHome();
  if(name === 'goals') renderGoals();
  if(name === 'squad') renderSquad();
  if(name === 'me') renderMe();
  window.scrollTo(0,0);
}

$$('[data-nav]').forEach(el => el.addEventListener('click', () => showView(el.dataset.nav)));

/* ============ AUTH ============ */
$$('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    $$('.tab').forEach(t=>t.classList.remove('active'));
    $$('.tab-panel').forEach(p=>p.classList.remove('active'));
    tab.classList.add('active');
    $('#form-' + tab.dataset.tab).classList.add('active');
  });
});

$('#form-signin').addEventListener('submit', e => {
  e.preventDefault();
  const id = $('#signin-id').value.trim();
  if(!id){ return; }
  if(!state.user){
    toast("No account found — try Register");
    return;
  }
  enterApp();
});

$('#form-register').addEventListener('submit', e => {
  e.preventDefault();
  const name = $('#reg-name').value.trim();
  const id = $('#reg-id').value.trim();
  if(!name || !id) return;
  state.user = { name, contact: id };
  saveState();
  toast('Welcome to ASU-App, ' + name.split(' ')[0] + '!');
  enterApp();
});

function enterApp(){
  ensureSquadSeed();
  showView('home');
}

$('#btn-logout').addEventListener('click', () => {
  showView('auth');
});

$('#btn-reset').addEventListener('click', () => {
  if(confirm('This clears all your goals and profile from this device. Continue?')){
    localStorage.removeItem(STORE_KEY);
    state = loadState();
    location.reload();
  }
});

/* ============ HOME ============ */
function renderHome(){
  const u = state.user;
  $('#home-name').textContent = u ? u.name.split(' ')[0] : 'Friend';
  const hour = new Date().getHours();
  $('#home-greeting').textContent = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  const total = state.goals.reduce((s,g)=> s + g.saved, 0);
  $('#home-total').textContent = naira(total);

  const streak = computeStreak();
  $('#home-streak').textContent = streak;
  $('#home-goals-count').textContent = state.goals.filter(g => g.saved < g.target).length;
  $('#home-done-count').textContent = state.goals.filter(g => g.saved >= g.target).length;

  const combinedTarget = state.goals.reduce((s,g)=> s + g.target, 0) || 1;
  const pct = Math.min(1, total / combinedTarget);
  document.querySelectorAll('#waveFillHome').forEach(el=>{
    el.setAttribute('y', 200 - pct*95);
  });

  const preview = state.goals.slice(0,3);
  $('#home-goals-preview').innerHTML = preview.length
    ? preview.map(goalCardHTML).join('')
    : '<p class="empty-state">No goals yet. Tap below to start your first one.</p>';
  attachGoalCardEvents('#home-goals-preview');
}

function computeStreak(){
  const dates = new Set();
  state.goals.forEach(g => (g.contributions||[]).forEach(c => dates.add(c.date.slice(0,10))));
  if(dates.size === 0) return 0;
  const sorted = [...dates].sort().reverse();
  let streak = 0;
  let cursor = new Date();
  for(let i=0;i<sorted.length;i++){
    const d = cursor.toISOString().slice(0,10);
    if(sorted.includes(d)){ streak++; cursor.setDate(cursor.getDate()-1); }
    else break;
  }
  return streak;
}

$('#btn-new-goal-home').addEventListener('click', openGoalModal);
$('#btn-new-goal-top').addEventListener('click', openGoalModal);

/* ============ GOALS ============ */
function goalCardHTML(g){
  const pct = Math.min(100, Math.round((g.saved / g.target) * 100));
  const done = g.saved >= g.target;
  const daysLeft = Math.max(0, Math.ceil((new Date(g.deadline) - new Date()) / 86400000));
  return `
  <div class="goal-card ${done?'done':''}" data-id="${g.id}">
    <div class="goal-top">
      <span class="goal-name">${escapeHTML(g.name)}</span>
      ${done ? '<span class="goal-badge">Complete</span>' : ''}
    </div>
    <div class="goal-amounts">
      <span class="saved">${naira(g.saved)}</span>
      <span>of ${naira(g.target)}</span>
    </div>
    <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
    <div class="goal-meta">
      <span class="goal-days">${done ? 'Goal reached 🎉' : daysLeft + ' day' + (daysLeft===1?'':'s') + ' left'}</span>
      ${done ? '' : `<button class="btn-add-money" data-id="${g.id}">+ Add money</button>`}
    </div>
  </div>`;
}

function escapeHTML(str){
  const d = document.createElement('div');
  d.textContent = str;
  return d.innerHTML;
}

function attachGoalCardEvents(scopeSelector){
  document.querySelectorAll(scopeSelector + ' .btn-add-money').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      openDepositModal(btn.dataset.id);
    });
  });
}

function renderGoals(){
  $('#goals-list').innerHTML = state.goals.map(goalCardHTML).join('');
  $('#goals-empty').hidden = state.goals.length > 0;
  attachGoalCardEvents('#goals-list');
}

function openGoalModal(){
  $('#goal-name').value = '';
  $('#goal-target').value = '';
  $('#goal-duration').value = '';
  $('#modal-goal').classList.add('active');
}
$('#goal-cancel').addEventListener('click', () => $('#modal-goal').classList.remove('active'));

$('#goal-create').addEventListener('click', () => {
  const name = $('#goal-name').value.trim();
  const target = parseFloat($('#goal-target').value);
  const duration = parseInt($('#goal-duration').value);
  if(!name || !target || target <= 0 || !duration || duration <= 0){
    toast('Fill in every field with valid numbers');
    return;
  }
  const deadline = new Date();
  deadline.setDate(deadline.getDate() + duration);
  state.goals.unshift({
    id: 'g' + Date.now(),
    name, target, saved: 0,
    deadline: deadline.toISOString(),
    contributions: []
  });
  saveState();
  $('#modal-goal').classList.remove('active');
  toast('Goal created — let\'s go!');
  showView('goals');
});

/* ============ DEPOSIT ============ */
let activeGoalId = null;
function openDepositModal(id){
  activeGoalId = id;
  const g = state.goals.find(g => g.id === id);
  $('#deposit-title').textContent = 'Add money to "' + g.name + '"';
  $('#deposit-amount').value = '';
  $('#modal-deposit').classList.add('active');
}
$('#deposit-cancel').addEventListener('click', () => $('#modal-deposit').classList.remove('active'));

$('#deposit-confirm').addEventListener('click', () => {
  const amt = parseFloat($('#deposit-amount').value);
  if(!amt || amt <= 0){ toast('Enter a valid amount'); return; }
  const g = state.goals.find(g => g.id === activeGoalId);
  if(!g) return;
  g.saved = Math.min(g.target, g.saved + amt);
  g.contributions = g.contributions || [];
  g.contributions.push({ amount: amt, date: new Date().toISOString() });
  const reachedGoal = g.saved >= g.target;
  saveState();
  $('#modal-deposit').classList.remove('active');
  toast(reachedGoal ? 'Goal reached! 🎉' : naira(amt) + ' added to ' + g.name);
  const current = $('.view.active').id.replace('view-','');
  showView(current);
});

/* ============ SQUAD ============ */
function renderSquad(){
  $('#invite-link').value = 'asu-app.com/invite/' + (state.user ? slug(state.user.name) : 'you') + Math.floor(Math.random()*90+10);
  const total = state.goals.reduce((s,g)=> s + g.saved, 0);
  const rows = [...state.squad, { name: (state.user?state.user.name:'You') + ' (you)', saved: total, me:true }]
    .sort((a,b) => b.saved - a.saved);
  $('#squad-list').innerHTML = rows.map((r,i) => `
    <div class="squad-row ${r.me?'me':''}">
      <span class="squad-rank">${i+1}</span>
      <span class="squad-avatar">${initials(r.name)}</span>
      <span class="squad-name">${escapeHTML(r.name)}</span>
      <span class="squad-amount">${naira(r.saved)}</span>
    </div>`).join('');
}
function slug(s){ return s.toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,10); }

$('#btn-copy-invite').addEventListener('click', () => {
  const input = $('#invite-link');
  input.select();
  navigator.clipboard?.writeText(input.value).then(()=> toast('Invite link copied'))
    .catch(()=> toast('Link ready — copy manually'));
});

/* ============ ME ============ */
function renderMe(){
  const u = state.user || { name:'', contact:'' };
  $('#me-avatar').textContent = initials(u.name);
  $('#me-name').textContent = u.name || '—';
  $('#me-contact').textContent = u.contact || '—';
  $('#edit-name').value = u.name || '';
  $('#edit-contact').value = u.contact || '';
  $('#save-msg').textContent = '';
}

$('#btn-save-profile').addEventListener('click', () => {
  const name = $('#edit-name').value.trim();
  const contact = $('#edit-contact').value.trim();
  if(!name || !contact){ $('#save-msg').textContent = 'Both fields are required.'; return; }
  state.user = { name, contact };
  saveState();
  $('#save-msg').textContent = 'Saved ✓';
  renderMe();
  renderHome();
}
);

/* ============ INIT ============ */
(function init(){
  if(state.user){
    ensureSquadSeed();
    showView('home');
  } else {
    showView('auth');
  }
})();
