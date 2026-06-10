import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const supabase = createClient(
  'https://sinpvudycfsohmfanymj.supabase.co',
  'sb_publishable_oLaBlmqk2rP4dnscd1V19w_sOEvnA-a'
);

// --- 状態 ---

let customers = [];
let deals = [];
let selectedCustomerId = null;
let editingCustomerId  = null;
let editingDealId      = null;
let pendingDealCustomerId = null;

// --- DB 取得 ---

async function fetchCustomers() {
  const { data, error } = await supabase
    .from('customers')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) console.error(error);
  customers = data || [];
}

async function fetchDeals() {
  const { data, error } = await supabase
    .from('deals')
    .select('*, customers(company)')
    .order('created_at', { ascending: false });
  if (error) console.error(error);
  deals = data || [];
}

// --- ビュー切替 ---

function switchView(view) {
  ['customers', 'pipeline'].forEach(v => {
    document.getElementById(`view-${v}`).classList.toggle('hidden', v !== view);
  });
  document.getElementById(`tab-${view}`).classList.add('active-tab');
  ['customers', 'pipeline'].filter(v => v !== view).forEach(v => {
    document.getElementById(`tab-${v}`).classList.remove('active-tab');
  });
  if (view === 'pipeline') renderPipeline();
}

function showPane(mode) {
  ['empty', 'detail', 'customer-form', 'deal-form'].forEach(m => {
    document.getElementById(`pane-${m}`).classList.toggle('hidden', m !== mode);
  });
}

// --- 顧客リスト描画 ---

function renderCustomerList() {
  const query = document.getElementById('search-input').value.trim().toLowerCase();
  const filtered = customers.filter(c => !query ||
    c.company.toLowerCase().includes(query) ||
    c.name.toLowerCase().includes(query) ||
    (c.title || '').toLowerCase().includes(query)
  );
  const ul = document.getElementById('customer-list');
  ul.innerHTML = '';
  filtered.forEach(c => ul.appendChild(buildCustomerCard(c)));
}

function buildCustomerCard(c) {
  const li = document.createElement('li');
  li.className = 'customer-card p-3 rounded-lg cursor-pointer hover:bg-white transition-colors border border-transparent';
  if (c.id === selectedCustomerId) li.classList.add('selected');
  li.innerHTML = `
    <div class="font-medium text-sm text-gray-800 truncate">${esc(c.company)}</div>
    <div class="text-xs text-gray-500 mt-0.5">${esc(c.name)}${c.title ? '　' + esc(c.title) : ''}</div>
  `;
  li.addEventListener('click', () => selectCustomer(c.id));
  return li;
}

// --- 顧客詳細描画 ---

function selectCustomer(id) {
  selectedCustomerId = id;
  renderCustomerList();
  renderDetail();
  showPane('detail');
}

function renderDetail() {
  const c = customers.find(x => x.id === selectedCustomerId);
  if (!c) return;
  document.getElementById('detail-company').textContent    = c.company;
  document.getElementById('detail-name-title').textContent = c.name + (c.title ? '　' + c.title : '');
  setDetailRow('email', c.email);
  setDetailRow('phone', c.phone);
  setDetailRow('memo',  c.memo);
  renderDealList(c.id);
}

function setDetailRow(field, value) {
  const row = document.getElementById(`detail-${field}-row`);
  row.classList.toggle('hidden', !value);
  if (value) document.getElementById(`detail-${field}`).textContent = value;
}

function renderDealList(customerId) {
  const ul = document.getElementById('deal-list');
  ul.innerHTML = '';
  const customerDeals = deals
    .filter(d => d.customer_id === customerId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  if (customerDeals.length === 0) {
    ul.innerHTML = '<li class="text-sm text-gray-400 py-2">商談はまだありません</li>';
    return;
  }
  customerDeals.forEach(d => ul.appendChild(buildDealRow(d)));
}

function buildDealRow(d) {
  const li = document.createElement('li');
  li.className = 'deal-row flex items-center gap-3 p-3 rounded-lg border border-gray-100 hover:border-gray-300 cursor-pointer transition-colors';
  li.innerHTML = `
    <span class="status-badge ${statusClass(d.status)}">${statusLabel(d.status)}</span>
    <div class="flex-1 min-w-0">
      <div class="text-sm text-gray-800 truncate">${esc(d.title)}</div>
      <div class="text-xs text-gray-400 truncate">${esc(d.customers?.company || '')}</div>
    </div>
    <span class="text-sm text-gray-500 shrink-0">${d.amount ? '¥' + d.amount.toLocaleString() : '—'}</span>
  `;
  li.addEventListener('click', () => openDealForm(d.id));
  return li;
}

// --- 顧客フォーム ---

function openCustomerForm(id) {
  editingCustomerId = id || null;
  document.getElementById('customer-form-title').textContent = id ? '顧客を編集' : '新規顧客';
  const c = id ? customers.find(x => x.id === id) : null;
  document.getElementById('input-company').value = c ? c.company : '';
  document.getElementById('input-name').value    = c ? c.name    : '';
  document.getElementById('input-title').value   = c ? c.title   : '';
  document.getElementById('input-email').value   = c ? c.email   : '';
  document.getElementById('input-phone').value   = c ? c.phone   : '';
  document.getElementById('input-memo').value    = c ? c.memo    : '';
  showPane('customer-form');
}

function readCustomerForm() {
  return {
    company: document.getElementById('input-company').value.trim(),
    name:    document.getElementById('input-name').value.trim(),
    title:   document.getElementById('input-title').value.trim(),
    email:   document.getElementById('input-email').value.trim(),
    phone:   document.getElementById('input-phone').value.trim(),
    memo:    document.getElementById('input-memo').value.trim(),
  };
}

async function saveCustomer() {
  const fields = readCustomerForm();
  if (!fields.company || !fields.name) return;

  if (editingCustomerId) {
    await supabase.from('customers').update(fields).eq('id', editingCustomerId);
    selectedCustomerId = editingCustomerId;
  } else {
    const { data } = await supabase.from('customers').insert(fields).select().single();
    selectedCustomerId = data?.id || null;
  }
  await fetchCustomers();
  renderCustomerList();
  renderDetail();
  showPane('detail');
}

async function deleteCustomer() {
  if (!confirm('この顧客と紐付く商談をすべて削除します。よろしいですか？')) return;
  await supabase.from('customers').delete().eq('id', selectedCustomerId);
  selectedCustomerId = null;
  await fetchCustomers();
  await fetchDeals();
  renderCustomerList();
  showPane('empty');
}

// --- 商談フォーム ---

function openDealForm(dealId) {
  editingDealId = dealId || null;
  const d = dealId ? deals.find(x => x.id === dealId) : null;
  document.getElementById('deal-form-title').textContent   = dealId ? '商談を編集' : '商談を追加';
  document.getElementById('input-deal-title').value        = d ? d.title        : '';
  document.getElementById('input-deal-amount').value       = d ? (d.amount || '') : '';
  document.getElementById('input-deal-status').value       = d ? d.status       : 'lead';
  document.getElementById('input-deal-memo').value         = d ? (d.memo || '') : '';
  document.getElementById('btn-delete-deal').classList.toggle('hidden', !dealId);
  showPane('deal-form');
}

async function saveDeal() {
  const title = document.getElementById('input-deal-title').value.trim();
  if (!title) return;
  const fields = {
    title,
    amount: parseInt(document.getElementById('input-deal-amount').value, 10) || 0,
    status: document.getElementById('input-deal-status').value,
    memo:   document.getElementById('input-deal-memo').value.trim(),
  };

  if (editingDealId) {
    await supabase.from('deals').update(fields).eq('id', editingDealId);
  } else {
    await supabase.from('deals').insert({ ...fields, customer_id: pendingDealCustomerId });
  }
  await fetchDeals();
  renderDetail();
  showPane('detail');
}

async function deleteDeal() {
  if (!confirm('この商談を削除します。よろしいですか？')) return;
  await supabase.from('deals').delete().eq('id', editingDealId);
  await fetchDeals();
  renderDetail();
  showPane('detail');
}

// --- パイプライン描画 ---

const STATUSES   = ['lead', 'proposal', 'won'];
const PREV_STATUS = { proposal: 'lead', won: 'proposal' };
const NEXT_STATUS = { lead: 'proposal', proposal: 'won' };

function renderPipeline() {
  STATUSES.forEach(s => {
    const col = document.getElementById(`pipeline-${s}`);
    const colDeals = deals.filter(d => d.status === s);
    col.innerHTML = buildPipelineHeader(s, colDeals.length);
    const body = document.createElement('div');
    body.className = 'p-3 space-y-3 flex-1';
    colDeals.forEach(d => body.appendChild(buildPipelineCard(d)));
    col.appendChild(body);
  });
}

function buildPipelineHeader(status, count) {
  const labels = { lead: '見込み', proposal: '提案', won: '成約' };
  return `<div class="px-4 py-3 border-b border-gray-200 bg-gray-50 sticky top-0">
    <span class="font-semibold text-sm text-gray-700">${labels[status]}</span>
    <span class="ml-2 text-xs text-gray-400">${count}件</span>
  </div>`;
}

function buildPipelineCard(d) {
  const card = document.createElement('div');
  card.className = `pipeline-card deal-${d.status} bg-white rounded-lg shadow-sm border border-gray-100 p-3 cursor-pointer hover:shadow-md transition-shadow`;
  const hasPrev = !!PREV_STATUS[d.status];
  const hasNext = !!NEXT_STATUS[d.status];
  card.innerHTML = `
    <div class="text-sm font-medium text-gray-800 mb-1">${esc(d.title)}</div>
    <div class="text-xs text-gray-500">${esc(d.customers?.company || '—')}</div>
    <div class="flex items-center justify-between mt-2">
      <span class="text-xs text-gray-500">${d.amount ? '¥' + d.amount.toLocaleString() : '—'}</span>
      <div class="flex gap-1">
        <button class="btn-prev px-2 py-0.5 text-xs bg-gray-100 rounded hover:bg-gray-200 transition-colors ${hasPrev ? '' : 'invisible'}" data-id="${d.id}">←</button>
        <button class="btn-next px-2 py-0.5 text-xs bg-gray-100 rounded hover:bg-gray-200 transition-colors ${hasNext ? '' : 'invisible'}" data-id="${d.id}">→</button>
      </div>
    </div>
  `;
  card.querySelector('.btn-prev')?.addEventListener('click', e => { e.stopPropagation(); moveDealStatus(d.id, PREV_STATUS[d.status]); });
  card.querySelector('.btn-next')?.addEventListener('click', e => { e.stopPropagation(); moveDealStatus(d.id, NEXT_STATUS[d.status]); });
  card.addEventListener('click', () => openDealFromPipeline(d.id));
  return card;
}

async function moveDealStatus(dealId, newStatus) {
  await supabase.from('deals').update({ status: newStatus }).eq('id', dealId);
  await fetchDeals();
  renderPipeline();
}

function openDealFromPipeline(dealId) {
  const d = deals.find(x => x.id === dealId);
  if (!d) return;
  selectedCustomerId = d.customer_id;
  switchView('customers');
  renderCustomerList();
  renderDetail();
  openDealForm(d.id);
}

// --- ユーティリティ ---

function statusLabel(status) {
  return { lead: '見込み', proposal: '提案', won: '成約' }[status] || status;
}

function statusClass(status) {
  return { lead: 'bg-gray-100 text-gray-700', proposal: 'bg-orange-100 text-orange-700', won: 'bg-green-100 text-green-700' }[status] || '';
}

function esc(str) {
  return (str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// --- イベントバインド ---

function bindEvents() {
  document.getElementById('search-input').addEventListener('input', renderCustomerList);

  document.getElementById('btn-new-customer').addEventListener('click', () => {
    selectedCustomerId = null;
    renderCustomerList();
    openCustomerForm(null);
  });

  document.getElementById('btn-save-customer').addEventListener('click', saveCustomer);
  document.getElementById('btn-cancel-customer').addEventListener('click', () => {
    if (selectedCustomerId) { renderDetail(); showPane('detail'); }
    else showPane('empty');
  });

  document.getElementById('btn-edit-customer').addEventListener('click', () => openCustomerForm(selectedCustomerId));
  document.getElementById('btn-delete-customer').addEventListener('click', deleteCustomer);

  document.getElementById('btn-add-deal').addEventListener('click', () => {
    pendingDealCustomerId = selectedCustomerId;
    openDealForm(null);
  });

  document.getElementById('btn-save-deal').addEventListener('click', saveDeal);
  document.getElementById('btn-delete-deal').addEventListener('click', deleteDeal);
  document.getElementById('btn-cancel-deal').addEventListener('click', () => {
    renderDetail();
    showPane('detail');
  });
}

// --- 初期化 ---

async function init() {
  await fetchCustomers();
  await fetchDeals();
  bindEvents();
  renderCustomerList();
  switchView('customers');
}

init();

window.switchView = switchView;
