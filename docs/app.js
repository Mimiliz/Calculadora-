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
function abrirPrivado() { tela('lobby'); $('code').value = ''; $('lmsg').textContent = 'Crie uma sala e passe o código para a outra pessoa.'; $('pmsg').textContent = ''; }
$('fechar').onclick = () => tela('calc');
$('trocar').onclick = () => {
  const p = $('pin').value.trim();
  if (!/^\d{3,8}$/.test(p)) { $('pmsg').textContent = 'Use de 3 a 8 números.'; return; }
  $('pmsg').textContent = setPin(p) ? 'Senha trocada. Use ' + p + ' e “=”.' : 'Não foi possível salvar a senha neste aparelho.';
  $('pin').value = '';
};

/* ---------- conversa ---------- */
let room = null, code = '', partner = null, ended = true, gone = null, blobs = [], sendMsg, sendFile, sendBye;
const rnd = () => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (const x of crypto.getRandomValues(new Uint8Array(6))) s += a[x % a.length]; return s; };
const hhmm = () => new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const kb = n => n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1).replace('.', ',') + ' MB';
const ext = n => { const m = /\.([a-z0-9]{1,4})$/i.exec(n || ''); return m ? m[1] : 'arq'; };
const scroll = () => { const f = $('feed'); requestAnimationFrame(() => f.scrollTop = f.scrollHeight); };
function sys(t) { const d = document.createElement('div'); d.className = 'sys'; d.textContent = t; $('feed').append(d); scroll(); }
function bubble(me) { const d = document.createElement('div'); d.className = 'b' + (me ? ' me' : ''); $('feed').append(d); return d; }
function stamp(d) { const t = document.createElement('time'); t.textContent = hhmm(); d.append(t); }
function texto(me, t) { const d = bubble(me); d.append(document.createTextNode(String(t).slice(0, 5000))); stamp(d); scroll(); }

function cartao(me, name, size, type) {
  const d = bubble(me), w = document.createElement('div'); w.className = 'file';
  const ic = document.createElement('div'); ic.className = 'ic'; ic.textContent = ext(name);
  const tx = document.createElement('div'), nm = document.createElement('div'), sz = document.createElement('div');
  nm.className = 'nm'; nm.textContent = name; sz.className = 'sz'; sz.textContent = kb(size); tx.append(nm, sz); w.append(ic, tx);
  const bar = document.createElement('div'); bar.className = 'bar'; const i = document.createElement('i'); bar.append(i);
  d.append(w, bar); stamp(d); scroll();
  return {
    prog(p) { i.style.width = Math.round(p * 100) + '%'; },
    falhou(t) { bar.remove(); sz.textContent = t; },
    pronto(blob) {
      bar.remove();
      const u = URL.createObjectURL(blob); blobs.push(u);
      if (/^image\//.test(type)) { const im = document.createElement('img'); im.src = u; im.alt = name; d.insertBefore(im, w); w.remove(); }
      else if (/^video\/(mp4|webm)/.test(type)) { const v = document.createElement('video'); v.src = u; v.controls = true; v.playsInline = true; d.insertBefore(v, w); }
      if (!me) { const b = document.createElement('button'); b.className = 'save'; b.type = 'button'; b.textContent = 'Salvar no aparelho'; b.onclick = () => salvar(name, blob, u, b); d.insertBefore(b, d.lastChild); }
      scroll();
    }
  };
}
async function salvar(name, blob, url, btn) {
  if (isApp) {
    try {
      const buf = new Uint8Array(await blob.arrayBuffer()); let s = '';
      for (let i = 0; i < buf.length; i += 32768) s += String.fromCharCode.apply(null, buf.subarray(i, i + 32768));
      btn.textContent = window.Android.salvar(name, blob.type || 'application/octet-stream', btoa(s)) ? 'Salvo em Downloads' : 'Não foi possível salvar';
    } catch (e) { btn.textContent = 'Não foi possível salvar'; }
  } else { const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); btn.textContent = 'Baixado'; }
}
async function reduzir(f) {
  if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size < 500 * 1024) return f;
  try {
    const bm = await createImageBitmap(f), k = Math.min(1, 2048 / Math.max(bm.width, bm.height));
    const c = document.createElement('canvas'); c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k);
    c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height);
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .85));
    return b && b.size < f.size ? new File([b], f.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : f;
  } catch (e) { return f; }
}

function estado() {
  const on = !!partner; $('led').classList.toggle('on', on);
  $('pst').textContent = on ? 'Outra pessoa conectada' : 'Esperando a outra pessoa…';
  $('enviar').disabled = !on || !$('txt').value.trim();
}

function apagar(motivo) {
  if (ended) return; ended = true;
  clearTimeout(gone); gone = null;
  const r = room; room = null; partner = null;
  if (r) r.leave().catch(() => {});
  for (const u of blobs) URL.revokeObjectURL(u); blobs = [];
  $('feed').replaceChildren(); $('txt').value = ''; $('pick').value = '';
  tela('calc'); cur = '0'; acc = null; op = null; fresh = true; raw = ''; show();
  if (motivo) console.log(motivo);
}
async function sair() { try { if (room && partner) await Promise.race([sendBye(1), new Promise(r => setTimeout(r, 400))]); } catch (e) {} apagar('saiu'); }
window.sairPorFora = sair;     // chamado pelo app Android ao minimizar/fechar
addEventListener('pagehide', () => { if (!ended) sair(); });

function entrar(c, nova) {
  if (!window.Trystero) { $('lmsg').textContent = 'Erro ao carregar a conexão. Verifique a internet.'; return; }
  code = c; ended = false; partner = null; blobs = [];
  const turn = Array.isArray(C.turn) && C.turn.length ? C.turn : undefined;
  try {
    room = Trystero.joinRoom({ appId: APP_ID, password: 'pw-' + c, maxUsers: 2, identity: 'none', maxReceiveBytes: MAX + 1048576, turnConfig: turn }, 'sala-' + c);
  } catch (e) { ended = true; $('lmsg').textContent = 'Não foi possível abrir a sala.'; return; }
  const mA = room.makeAction('msg'), fA = room.makeAction('file'), bA = room.makeAction('bye');
  sendMsg = (t) => mA.send({ t }, { target: partner });
  sendBye = () => bA.send(1);
  sendFile = (f, meta, onProgress) => fA.send(f, { target: partner, metadata: meta, onProgress });

  mA.onMessage((d, ctx) => { if (ctx.userId === partner && d && typeof d.t === 'string' && d.t.trim()) texto(false, d.t); });
  bA.onMessage((d, ctx) => { if (ctx.userId === partner) apagar('outro saiu'); });
  const recebendo = new Map();
  fA.onReceive(ctx => ctx.userId === partner && ctx.byteLength <= MAX + 65536);
  fA.onReceiveProgress((p, ctx) => {
    if (ctx.userId !== partner) return;
    const m = ctx.metadata || {}, id = String(m.id || '');
    if (!id) return;
    let c = recebendo.get(id);
    if (!c) { c = cartao(false, String(m.name || 'arquivo').slice(0, 120), Math.min(+m.size || 0, MAX), String(m.type || '').slice(0, 80)); recebendo.set(id, c); }
    c.prog(p);
  });
  fA.onMessage((bytes, ctx) => {
    if (ctx.userId !== partner) return;
    const m = ctx.metadata || {}, id = String(m.id || ''), type = String(m.type || '').slice(0, 80);
    let c = recebendo.get(id);
    if (!c) c = cartao(false, String(m.name || 'arquivo').slice(0, 120), bytes.byteLength || bytes.size || 0, type);
    recebendo.delete(id);
    c.pronto(bytes instanceof Blob ? bytes : new Blob([bytes], { type }));
  });

  room.onUserJoin(({ userId }) => {
    if (partner && partner !== userId) return;
    if (gone) { clearTimeout(gone); gone = null; }
    if (!partner) sys('A outra pessoa entrou.');
    partner = userId; estado();
  });
  room.onUserLeave(({ userId }) => {
    if (userId !== partner || ended) return;
    partner = null; estado();
    sys('A outra pessoa desconectou. Apagando em 5 segundos…');
    gone = setTimeout(() => apagar('desconectou'), 5000);
  });
  room.onError(err => {
    if (err.code === 'room-full' && !partner) { apagar(); abrirPrivado(); $('lmsg').textContent = 'Essa sala já tem duas pessoas.'; }
    else if (err.code === 'peer-connect-failed' && !partner) sys('Não deu para conectar direto com a outra pessoa. Tentem pelo Wi-Fi ou configure um servidor TURN.');
  });

  $('sala').textContent = 'Sala ' + c; $('feed').replaceChildren(); tela('chat');
  sys(nova ? 'Sala criada. Passe o código ' + c + ' para a outra pessoa.' : 'Entrando na sala ' + c + '…');
  sys('Nada aqui é gravado. Quando alguém sair, tudo é apagado.');
  estado();
}

$('criar').onclick = () => entrar(rnd(), true);
$('entrar').onclick = () => {
  const c = $('code').value.trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(c)) { $('lmsg').textContent = 'O código tem 6 letras ou números.'; return; }
  entrar(c, false);
};
$('code').addEventListener('keydown', e => { if (e.key === 'Enter') $('entrar').click(); });
$('sair').onclick = sair;
$('copiar').onclick = async () => { try { await navigator.clipboard.writeText(code); $('copiar').textContent = 'Copiado'; } catch (e) { $('copiar').textContent = code; } setTimeout(() => $('copiar').textContent = 'Código', 1800); };
$('anexo').onclick = () => { if (!partner) { sys('Espere a outra pessoa entrar para enviar arquivos.'); return; } if (isApp && window.Android.escolhendo) window.Android.escolhendo(); $('pick').click(); };
$('pick').onchange = async () => {
  const f0 = $('pick').files[0]; $('pick').value = ''; if (!f0 || !partner) return;
  const f = await reduzir(f0);
  if (f.size > MAX) { sys('Arquivo grande demais (' + kb(f.size) + '). O limite é ' + (C.maxMB || 25) + ' MB.'); return; }
  const name = String(f.name || 'arquivo').slice(0, 120), type = String(f.type || '').slice(0, 80);
  const c = cartao(true, name, f.size, type);
  try { await sendFile(f, { id: rnd() + rnd(), name, type, size: f.size }, p => c.prog(p)); c.pronto(f); }
  catch (e) { c.falhou('Não foi enviado'); }
};
const grow = () => { const t = $('txt'); t.style.height = 'auto'; t.style.height = Math.min(140, t.scrollHeight) + 'px'; estado(); };
$('txt').addEventListener('input', grow);
$('txt').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer:fine)').matches) { e.preventDefault(); $('comp').requestSubmit(); } });
$('comp').addEventListener('submit', e => {
  e.preventDefault(); const t = $('txt').value.trim(); if (!t || !partner) return;
  sendMsg(t).then(() => texto(true, t)).catch(() => sys('Não foi enviada. Tente de novo.'));
  $('txt').value = ''; grow();
});
window.voltar = () => { if (!$('chat').classList.contains('hide')) { sair(); return true; } if (!$('lobby').classList.contains('hide')) { tela('calc'); return true; } return false; };
})();
