(() => {
'use strict';
const $ = id => document.getElementById(id);
const C = window.CONFIG || {};
const MAX = (C.maxMB || 25) * 1024 * 1024;
const APP_ID = 'mimiliz/calculadora-efemera-v1';
const isApp = !!(window.Android && window.Android.salvar);

/* ---------- senha (só a senha fica guardada no aparelho) ---------- */
const getPin = () => { try { return localStorage.getItem('pin') || C.senhaPadrao || '7777'; } catch (e) { return C.senhaPadrao || '7777'; } };
const setPin = p => { try { localStorage.setItem('pin', p); return true; } catch (e) { return false; } };

/* ---------- calculadora ---------- */
let cur = '0', acc = null, op = null, fresh = true, raw = '';
const fmt = s => {
  if (s === 'Erro') return s;
  const [i, d] = String(s).split('.');
  const neg = i.startsWith('-'), n = neg ? i.slice(1) : i;
  const g = n.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (neg ? '-' : '') + g + (d !== undefined ? ',' + d : '');
};
const num = v => {
  if (!isFinite(v)) return 'Erro';
  let s = String(parseFloat(v.toPrecision(12)));
  if (s.includes('e')) s = v.toExponential(6);
  return s;
};
const calc = (a, b, o) => o === '+' ? a + b : o === '-' ? a - b : o === '*' ? a * b : o === '/' ? (b === 0 ? NaN : a / b) : b;
const sym = { '+': '+', '-': '−', '*': '×', '/': '÷' };
function show() {
  $('val').textContent = fmt(cur);
  const L = $('val').textContent.length;
  $('val').style.fontSize = L > 9 ? Math.max(34, 92 - (L - 9) * 7) + 'px' : '';
  $('expr').textContent = acc !== null && op ? fmt(num(acc)) + ' ' + sym[op] : '';
  $('ac').textContent = cur !== '0' && !fresh ? 'C' : 'AC';
  document.querySelectorAll('.k.o').forEach(b => b.classList.toggle('on', b.dataset.k === op && fresh));
}
function press(k) {
  if (/^\d$/.test(k)) {
    raw = (fresh ? '' : raw) + k;
    if (fresh || cur === '0' || cur === 'Erro') { cur = k; fresh = false; }
    else if (cur.replace(/[-.]/g, '').length < 12) cur += k;
  } else if (k === ',') {
    raw = '';
    if (fresh || cur === 'Erro') { cur = '0.'; fresh = false; }
    else if (!cur.includes('.')) cur += '.';
  } else if (k === 'ac') {
    if ($('ac').textContent === 'C') { cur = '0'; fresh = true; }
    else { cur = '0'; acc = null; op = null; fresh = true; }
    raw = '';
  } else if (k === 'neg') {
    if (cur !== '0' && cur !== 'Erro') cur = cur.startsWith('-') ? cur.slice(1) : '-' + cur;
  } else if (k === '%') {
    if (cur !== 'Erro') { const v = parseFloat(cur); cur = num(acc !== null && (op === '+' || op === '-') ? acc * v / 100 : v / 100); fresh = true; }
  } else if (k === '=') {
    if (op === null && raw && raw === getPin()) { raw = ''; cur = '0'; acc = null; fresh = true; show(); abrirPrivado(); return; }
    if (op !== null && acc !== null) { cur = num(calc(acc, parseFloat(cur), op)); acc = null; op = null; }
    fresh = true; raw = '';
  } else if (sym[k]) {
    if (cur === 'Erro') return;
    if (op !== null && acc !== null && !fresh) cur = num(calc(acc, parseFloat(cur), op));
    acc = parseFloat(cur); op = k; fresh = true; raw = '';
  }
  show();
}
$('keys').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) press(b.dataset.k); });
addEventListener('keydown', e => {
  if (!$('calc').classList.contains('hide')) {
    const m = { Enter: '=', Escape: 'ac', Backspace: 'ac', '.': ',', ',': ',' }[e.key] || e.key;
    if (/^[\d+\-*/=%,]$/.test(m) || m === 'ac') { e.preventDefault(); press(m); }
  }
});
show();

/* ---------- telas ---------- */
const tela = id => { for (const s of ['calc', 'lobby', 'chat']) $(s).classList.toggle('hide', s !== id); };
function abrirPrivado() { if (!ended) { tela('chat'); scroll(); return; } tela('lobby'); $('code').value = ''; $('lmsg').textContent = 'Crie uma sala e passe o código para a outra pessoa.'; $('pmsg').textContent = ''; }
$('fechar').onclick = () => tela('calc');
$('trocar').onclick = () => {
  const p = $('pin').value.trim();
  if (!/^\d{3,8}$/.test(p)) { $('pmsg').textContent = 'Use de 3 a 8 números.'; return; }
  $('pmsg').textContent = setPin(p) ? 'Senha trocada. Use ' + p + ' e “=”.' : 'Não foi possível salvar a senha neste aparelho.';
  $('pin').value = '';
};

/* ---------- conversa ----------
   As mensagens vão criptografadas (AES-GCM, chave tirada do código da sala) por
   servidores públicos Nostr, como eventos efêmeros: eles repassam e não guardam. */
const RELAYS = (C.relays && C.relays.length) ? C.relays : ['wss://relay.damus.io', 'wss://nos.lol', 'wss://relay.primal.net', 'wss://nostr.mom', 'wss://relay.snort.social', 'wss://offchain.pub'];
const KIND = 20777, PULSO = 15000, SUMIU = 90000;
const te = new TextEncoder(), td = new TextDecoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const b64 = u => { let s = ''; for (const x of u) s += String.fromCharCode(x); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

let pool = null, sub = null, chave = null, topico = '', sk = null, eu = '', code = '', ended = true;
let partner = null, partnerVisto = 0, outros = new Map(), vistos = new Set(), pulso = null, vigia = null, pend = new Map();

const rnd = (n = 6) => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (const x of crypto.getRandomValues(new Uint8Array(n))) s += a[x % a.length]; return s; };
const hhmm = () => new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const scroll = () => { const f = $('feed'); requestAnimationFrame(() => f.scrollTop = f.scrollHeight); };
function sys(t) { const d = document.createElement('div'); d.className = 'sys'; d.textContent = t; $('feed').append(d); scroll(); }
function texto(me, t, id) {
  const d = document.createElement('div'); d.className = 'b' + (me ? ' me' : '');
  d.append(document.createTextNode(String(t).slice(0, 4000)));
  const tm = document.createElement('time'); tm.textContent = hhmm() + (me ? ' ✓' : ''); d.append(tm);
  if (me && id) pend.set(id, tm);
  $('feed').append(d); scroll();
}

async function prepararChave(c) {
  const base = await crypto.subtle.importKey('raw', te.encode('calc-sala:' + c), 'PBKDF2', false, ['deriveKey', 'deriveBits']);
  const sal = te.encode('mimiliz/calculadora-v2');
  chave = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: sal, iterations: 150000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  topico = hex(await crypto.subtle.digest('SHA-256', te.encode('calc-topico:' + c + ':' + hex(sal)))).slice(0, 40);
}
async function cifrar(obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, chave, te.encode(JSON.stringify(obj))));
  const u = new Uint8Array(12 + ct.length); u.set(iv); u.set(ct, 12); return b64(u);
}
async function decifrar(s) {
  const u = unb64(s);
  return JSON.parse(td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12) }, chave, u.subarray(12))));
}
async function enviar(obj) {
  if (!pool || ended) return false;
  obj.de = eu; obj.ts = Date.now(); if (obj.tipo === 'oi') obj.par = partner;
  const ev = Nostr.finalizeEvent({ kind: KIND, created_at: Math.floor(Date.now() / 1000), tags: [['t', topico]], content: await cifrar(obj) }, sk);
  const rs = pool.publish(RELAYS, ev);
  const ok = await Promise.any(rs).then(() => true, () => false);
  return ok;
}

function estado() {
  const on = !!partner; $('led').classList.toggle('on', on);
  $('pst').textContent = on ? 'Outra pessoa na sala' : 'Esperando a outra pessoa…';
  $('enviar').disabled = !on || !$('txt').value.trim();
}
const avisaApp = on => { try { if (isApp && window.Android.conectado) window.Android.conectado(on); } catch (e) {} };
function limpar(aviso) { $('feed').replaceChildren(); pend.clear(); if (aviso) sys(aviso); }
function partnerSaiu(aviso) { partner = null; limpar(aviso); sys('Você continua na sala ' + code + '. Toque em Sair para fechar.'); estado(); }

async function receber(ev) {
  if (ended || vistos.has(ev.id)) return; vistos.add(ev.id);
  if (vistos.size > 3000) vistos = new Set([...vistos].slice(-1000));
  let m; try { m = await decifrar(ev.content); } catch (e) { return; }
  if (!m || typeof m.de !== 'string' || m.de === eu || ended) return;
  if (Math.abs(Date.now() - (+m.ts || 0)) > 5 * 60000) return;      // ignora coisas velhas
  const agora = Date.now(), desconhecido = !outros.has(m.de);
  outros.set(m.de, agora);
  if (m.tipo === 'oi') {
    const livre = !m.par || m.par === eu;          // a pessoa ainda não está conversando com outra
    if (!partner && livre) {
      partner = m.de; partnerVisto = agora; sys('A outra pessoa entrou.'); estado();
      enviar({ tipo: 'oi' });
      return;
    }
    if (desconhecido) enviar({ tipo: 'oi' });   // responde logo, para quem chega saber quantos estão na sala
    if (false) {} else if (m.de === partner) partnerVisto = agora;
    else if (livre && agora - partnerVisto > SUMIU) { partnerSaiu('A outra pessoa saiu e entrou de novo. A conversa anterior foi apagada.'); partner = m.de; partnerVisto = agora; sys('A outra pessoa entrou.'); estado(); enviar({ tipo: 'oi' }); }
    return;
  }
  if (m.de !== partner) return;
  partnerVisto = agora;
  if (m.tipo === 'msg' && typeof m.t === 'string' && m.t.trim()) { texto(false, m.t); enviar({ tipo: 'ok', id: String(m.id || '') }); }
  else if (m.tipo === 'ok') { const tm = pend.get(m.id); if (tm) { tm.textContent = tm.textContent.replace(' ✓', ' ✓✓'); pend.delete(m.id); } }
  else if (m.tipo === 'tchau') partnerSaiu('A outra pessoa saiu. A conversa foi apagada.');
}

function apagar() {
  if (ended) return; ended = true;
  clearInterval(pulso); clearInterval(vigia);
  try { sub && sub.close(); } catch (e) {}
  const p = pool; pool = null; sub = null; chave = null; sk = null; partner = null; outros.clear(); vistos.clear();
  setTimeout(() => { try { p && p.destroy(); } catch (e) {} }, 1500);
  limpar(); $('txt').value = '';
  avisaApp(false);
  tela('calc'); cur = '0'; acc = null; op = null; fresh = true; raw = ''; show();
}
async function sair() { try { if (pool) await Promise.race([enviar({ tipo: 'tchau' }), new Promise(r => setTimeout(r, 1200))]); } catch (e) {} apagar(); }
window.sairPorFora = sair;
window.esconder = () => { if (!ended) { tela('calc'); cur = '0'; acc = null; op = null; fresh = true; raw = ''; show(); } };
addEventListener('pagehide', () => { if (!ended) sair(); });

async function entrar(c, nova) {
  if (!window.Nostr || !crypto.subtle) { $('lmsg').textContent = 'Erro ao carregar a conexão. Verifique a internet.'; return; }
  if (!ended) return;
  $('lmsg').textContent = 'Conectando…';
  code = c; ended = false; partner = null; outros = new Map(); vistos = new Set();
  await prepararChave(c);
  sk = Nostr.generateSecretKey(); eu = rnd(10);
  pool = new Nostr.SimplePool({ enablePing: true, enableReconnect: true });
  sub = pool.subscribe(RELAYS, { kinds: [KIND], '#t': [topico], since: Math.floor(Date.now() / 1000) - 30 }, { onevent: receber });

  $('sala').textContent = 'Sala ' + c; $('feed').replaceChildren(); tela('chat');
  sys(nova ? 'Sala criada. Passe o código ' + c + ' para a outra pessoa.' : 'Entrando na sala ' + c + '…');
  sys('Nada aqui é gravado. Quando alguém sair, tudo é apagado.');
  avisaApp(true); estado();

  const r = await enviar({ tipo: 'oi' });
  if (!r && !ended) sys('Sem conexão com a internet. Tentando de novo…');
  pulso = setInterval(() => enviar({ tipo: 'oi' }), PULSO);
  vigia = setInterval(() => {
    if (partner && Date.now() - partnerVisto > SUMIU) partnerSaiu('A outra pessoa sumiu da sala. A conversa foi apagada.');
  }, 5000);
  // quem entra numa sala que já tem duas pessoas é recusado
  if (!nova) setTimeout(() => {
    if (ended || partner) return;
    const ativos = [...outros.values()].filter(t => Date.now() - t < SUMIU).length;
    if (ativos >= 2) { apagar(); abrirPrivado(); $('lmsg').textContent = 'Essa sala já tem duas pessoas.'; }
  }, 6000);
}

$('criar').onclick = () => entrar(rnd(6), true);
$('entrar').onclick = () => {
  const c = $('code').value.trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(c)) { $('lmsg').textContent = 'O código tem 6 letras ou números.'; return; }
  entrar(c, false);
};
$('code').addEventListener('keydown', e => { if (e.key === 'Enter') $('entrar').click(); });
$('sair').onclick = sair;
$('copiar').onclick = async () => { try { await navigator.clipboard.writeText(code); $('copiar').textContent = 'Copiado'; } catch (e) { $('copiar').textContent = code; } setTimeout(() => $('copiar').textContent = 'Código', 1800); };
const grow = () => { const t = $('txt'); t.style.height = 'auto'; t.style.height = Math.min(140, t.scrollHeight) + 'px'; estado(); };
$('txt').addEventListener('input', grow);
$('txt').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer:fine)').matches) { e.preventDefault(); $('comp').requestSubmit(); } });
$('comp').addEventListener('submit', e => {
  e.preventDefault(); const t = $('txt').value.trim(); if (!t || !partner) return;
  if (te.encode(t).length > 3000) { sys('Mensagem longa demais — divida em partes.'); return; }
  const id = rnd(10); texto(true, t, id);
  enviar({ tipo: 'msg', id, t }).then(ok => { if (!ok) sys('A última mensagem pode não ter sido enviada. Confira a internet.'); });
  $('txt').value = ''; grow();
});
window.voltar = () => { if (!$('chat').classList.contains('hide')) { window.esconder(); return 'ok'; } if (!$('lobby').classList.contains('hide')) { tela('calc'); return 'ok'; } return ended ? 'fim' : 'min'; };
})();
