const $ = (sel) => document.querySelector(sel);

async function api(url, body) {
  const res = await fetch(url, {
    method: body ? 'POST' : 'GET',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Erreur');
  return data;
}

function formData(form) {
  return Object.fromEntries(new FormData(form).entries());
}

document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));
    document.querySelectorAll('.panel').forEach((p) => p.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById(tab.dataset.panel).classList.add('active');
  });
});

fetch('/api/styles').then((r) => r.json()).then((styles) => {
  const select = $('#style-select');
  styles.forEach((s) => {
    const opt = document.createElement('option');
    opt.value = s.id;
    opt.textContent = `${s.label} — ${s.cadence}`;
    select.appendChild(opt);
  });
});

$('#form-week').addEventListener('submit', async (event) => {
  event.preventDefault();
  const data = await api('/api/week', formData(event.target));
  const box = $('#week-out');
  box.innerHTML = '';
  const stash = [];
  data.items.forEach((item) => {
    const card = document.createElement('article');
    card.className = 'card';
    card.innerHTML = `<p class="meta">${item.day} · ${item.slot} · ${item.style} · ${item.format} · ${item.durationSec}s</p>
      <h3></h3><pre></pre><p class="meta"></p>`;
    card.querySelector('h3').textContent = item.title;
    card.querySelector('pre').textContent = item.script;
    card.querySelectorAll('.meta')[1].textContent = item.hashtags.join(' ');
    box.appendChild(card);
    stash.push(`${item.day} ${item.slot}\n${item.script}`);
  });
  $('#discord-content').value = stash.join('\n\n---\n\n');
});

$('#load-news').addEventListener('click', async () => {
  const list = $('#news');
  list.innerHTML = '<li>Chargement…</li>';
  try {
    const data = await api('/api/news');
    list.innerHTML = '';
    if (!data.items.length) {
      list.innerHTML = '<li>Aucun flux joignable pour le moment.</li>';
      return;
    }
    data.items.forEach((item) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = item.title;
      const small = document.createElement('small');
      small.textContent = item.source;
      btn.addEventListener('click', () => {
        $('#x-headline').value = item.title;
        $('#x-summary').value = item.summary || item.link;
      });
      li.append(btn, document.createElement('br'), small);
      list.appendChild(li);
    });
  } catch (error) {
    list.innerHTML = `<li>${error.message}</li>`;
  }
});

$('#form-x').addEventListener('submit', async (event) => {
  event.preventDefault();
  const data = await api('/api/x', formData(event.target));
  const box = $('#x-out');
  box.innerHTML = '';
  data.tweets.forEach((tweet, i) => {
    const block = document.createElement('article');
    block.className = 'draft';
    block.innerHTML = `<p class="meta">Post ${i + 1} · ${tweet.length} car.</p><pre></pre>`;
    block.querySelector('pre').textContent = tweet;
    box.appendChild(block);
  });
  const article = document.createElement('article');
  article.className = 'draft';
  article.innerHTML = '<p class="meta">Article</p><pre></pre>';
  article.querySelector('pre').textContent = data.article;
  box.appendChild(article);
  $('#discord-content').value = `${data.tweets.join('\n\n')}\n\n${data.article}`;
});

$('#form-shorts').addEventListener('submit', async (event) => {
  event.preventDefault();
  const raw = formData(event.target);
  const box = $('#shorts-out');
  try {
    const data = await api('/api/shorts', {
      transcript: raw.transcript,
      count: Number(raw.count),
      targetSec: Number(raw.targetSec)
    });
    box.innerHTML = '';
    data.shorts.forEach((short) => {
      const card = document.createElement('article');
      card.className = 'card';
      card.innerHTML = `<p class="meta">Short ${short.index} · ~${short.durationSec}s</p><pre></pre><p></p>`;
      card.querySelector('pre').textContent = short.script;
      card.querySelector('p:last-child').textContent = short.note;
      box.appendChild(card);
    });
  } catch (error) {
    box.innerHTML = `<p class="status err"></p>`;
    box.querySelector('p').textContent = error.message;
  }
});

let motionTimer = [];
function playMotion(board) {
  motionTimer.forEach(clearTimeout);
  motionTimer = [];
  const stage = $('#stage');
  $('#stage-wrap').hidden = false;
  board.scenes.forEach((scene) => {
    motionTimer.push(setTimeout(() => {
      stage.className = scene.kind;
      stage.innerHTML = '<div><strong></strong><em></em></div>';
      stage.querySelector('strong').textContent = scene.text;
      stage.querySelector('em').textContent = scene.sub || board.disclaimer;
    }, scene.at * 1000));
  });
}

$('#form-motion').addEventListener('submit', async (event) => {
  event.preventDefault();
  const board = await api('/api/motion', formData(event.target));
  playMotion(board);
});
$('#replay').addEventListener('click', () => {
  const form = $('#form-motion');
  form.requestSubmit();
});

$('#form-discord').addEventListener('submit', async (event) => {
  event.preventDefault();
  const status = $('#discord-status');
  status.className = 'status';
  status.textContent = 'Envoi…';
  try {
    await api('/api/discord', formData(event.target));
    status.textContent = 'Envoyé au salon.';
  } catch (error) {
    status.className = 'status err';
    status.textContent = error.message;
  }
});
