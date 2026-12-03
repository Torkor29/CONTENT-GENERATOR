const express = require('express');
const cors = require('cors');
const path = require('path');
const RSSParser = require('rss-parser');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
const rssParser = new RSSParser({ timeout: 8000 });

app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const RSS_SOURCES = [
  { name: 'Les Echos', url: 'https://www.lesechos.fr/rss/rss_une.xml' },
  { name: 'Reuters Business', url: 'https://www.reutersagency.com/feed/?best-topics=business-finance&post_type=best' },
  { name: 'CNBC', url: 'https://www.cnbc.com/id/100003114/device/rss/rss.html' },
  { name: 'MarketWatch', url: 'https://feeds.marketwatch.com/marketwatch/topstories/' },
  { name: 'CoinDesk', url: 'https://www.coindesk.com/arc/outboundfeeds/rss/' }
];

let newsCache = { data: [], at: 0 };

const STYLES = {
  educatif: {
    label: 'Éducatif',
    cadence: 'Voix claire, une idée par plan, exemple chiffré.',
    hooks: [
      (t) => `La plupart des gens lisent « ${t} » à l’envers.`,
      (t) => `30 secondes pour comprendre ${t}.`,
      (t) => `Si tu retiens une chose sur ${t}, c’est celle-là.`
    ]
  },
  story: {
    label: 'Storytelling',
    cadence: 'Scène, tension, leçon. Tutoiement.',
    hooks: [
      (t) => `Mardi matin, tout le monde parlait de ${t}. Voici ce qui s’est vraiment passé.`,
      (t) => `J’ai failli passer à côté de ${t}.`,
      (t) => `Personne dans le groupe n’avait vu ${t} venir.`
    ]
  },
  motion: {
    label: 'Motion design',
    cadence: 'Pas de visage. Typo grosse, 1 chiffre à l’écran, rythme coupé.',
    hooks: [
      (t) => `${t.toUpperCase()}`,
      (t) => `LE CHIFFRE QUE PERSONNE NE MET EN UNE`,
      (t) => `3 PLANS. 0 BLA-BLA. ${t}`
    ]
  },
  debat: {
    label: 'Débat',
    cadence: 'Deux camps, puis ta lecture. Pas d’insulte.',
    hooks: [
      (t) => `Camp A dit que ${t} change tout. Camp B dit que c’est du bruit.`,
      (t) => `On te vend ${t} comme une évidence. Ça ne l’est pas.`,
      (t) => `${t} : opportunité ou piège ? Les deux réponses tiennent en 40 secondes.`
    ]
  },
  resultats: {
    label: 'Résultats',
    cadence: 'Faits, période, ce qu’on en tire. Aucun rendement promis.',
    hooks: [
      (t) => `Ce qu’on a appris cette semaine sur ${t}.`,
      (t) => `Les chiffres de la semaine, sans filtre : ${t}.`,
      (t) => `Retour terrain sur ${t}.`
    ]
  },
  liste: {
    label: 'Liste',
    cadence: '3 points, chacun en une phrase.',
    hooks: [
      (t) => `3 choses à savoir sur ${t} avant ce soir.`,
      (t) => `${t} en 3 signaux.`,
      (t) => `Checklist ${t}.`
    ]
  }
};

const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const SLOTS = ['07:30', '12:15', '18:45', '08:00', '12:30', '19:10', '11:00'];

function clip(text, max) {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  return s.length <= max ? s : `${s.slice(0, max - 1).trim()}…`;
}

function sentences(text) {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 20);
}

function weekPlan({ topic, angle, style, pillar }) {
  const key = STYLES[style] ? style : 'educatif';
  const spec = STYLES[key];
  const subject = clip(topic || 'les marchés cette semaine', 140);
  const focus = clip(angle || pillar || 'pédagogie, pas de promesse de gain', 180);
  return DAYS.map((day, i) => {
    const hook = spec.hooks[i % spec.hooks.length](subject);
    const points = [
      `Contexte : ${focus}.`,
      i % 2 === 0
        ? `Mécanisme : explique ${subject} avec un seul exemple concret.`
        : `Nuance : ce que ${subject} ne permet pas de conclure.`,
      'Sortie : une question ouverte, pas un ordre d’achat.'
    ];
    return {
      day,
      slot: SLOTS[i],
      style: spec.label,
      title: clip(`${day} — ${subject}`, 80),
      hook,
      script: [
        hook,
        points[0],
        points[1],
        i === 4 ? 'Plan motion : chiffre plein cadre, puis la phrase qui le relativise.' : points[2],
        'CTA : enregistre le plan si tu veux le réexpliquer plus tard. Ce n’est pas un conseil en investissement.'
      ].join('\n'),
      onScreen: [subject, focus.split(',')[0], 'pas un conseil'],
      hashtags: ['#finance', '#marche', '#pedagogie', '#wenbot'].slice(0, 3 + (i % 2)),
      format: key === 'motion' || i === 4 ? 'motion-9:16' : 'voix-9:16',
      durationSec: key === 'liste' ? 25 : 40
    };
  });
}

function xDrafts({ headline, summary, results, topic }) {
  const title = clip(headline || topic || 'Actualité marchés', 180);
  const body = clip(summary || 'Les faits d’abord, l’interprétation ensuite.', 500);
  const metrics = clip(results || '', 400);
  const tweets = [
    clip(`${title}\n\n${body}`, 280),
    clip(`Ce qu’on peut en dire : ${body} Le reste est de la spéculation.`, 280),
    metrics
      ? clip(`Côté atelier : ${metrics} Lecture interne, pas une performance à reproduire.`, 280)
      : clip(`Question ouverte : qu’est-ce que ${title} change concrètement pour quelqu’un qui débute ?`, 280)
  ];
  const article = [
    `# ${title}`,
    '',
    '## Les faits',
    body,
    '',
    '## Ce que ça ne dit pas',
    'Un titre ne donne ni timing, ni sizing, ni garantie. On sépare le mécanisme de l’opinion.',
    '',
    metrics ? `## Notes d’atelier\n${metrics}` : '## Notes d’atelier\nÀ compléter avec des observations datées, pas des screenshots de gains.',
    '',
    '## Pour aller plus loin',
    'Sources primaires (banque centrale, émetteur, régulateur) avant les threads.'
  ].join('\n');
  return { tweets, article, title };
}

function shortsFromTranscript({ transcript, count, targetSec }) {
  const parts = sentences(transcript);
  const asked = Math.min(12, Math.max(2, Number(count) || 5));
  const sec = Math.min(90, Math.max(15, Number(targetSec) || 35));
  if (parts.length < 2) {
    return { error: 'Colle une transcription d’au moins deux phrases.' };
  }
  const n = Math.min(asked, parts.length);
  const size = Math.ceil(parts.length / n);
  const picked = [];
  for (let i = 0; i < n; i += 1) {
    const slice = parts.slice(i * size, (i + 1) * size);
    if (slice.length) picked.push(slice.join(' '));
  }
  return {
    shorts: picked.map((text, i) => ({
      index: i + 1,
      title: clip(text, 72),
      hook: clip(text.split(' ').slice(0, 12).join(' '), 90),
      script: clip(text, 700),
      durationSec: sec,
      note: 'Repère ce passage dans la vidéo source et coupe autour. Vérifie le droit à la citation et le consentement des voix.'
    })),
    sourceSentences: parts.length
  };
}

function motionBoard({ headline, figure, takeaway }) {
  const h = clip(headline || 'Les marchés bougent', 90);
  const f = clip(figure || '—', 24);
  const t = clip(takeaway || 'Un chiffre n’est pas une stratégie.', 140);
  return {
    aspect: '9:16',
    durationSec: 18,
    disclaimer: 'Contenu pédagogique. Pas un conseil en investissement.',
    scenes: [
      { at: 0, duration: 2.2, kind: 'slam', text: 'AUJOURD’HUI', sub: '' },
      { at: 2.2, duration: 3.4, kind: 'type', text: h, sub: '' },
      { at: 5.6, duration: 3.2, kind: 'figure', text: f, sub: 'le chiffre' },
      { at: 8.8, duration: 4.2, kind: 'line', text: t, sub: '' },
      { at: 13, duration: 5, kind: 'end', text: 'À METTRE EN CONTEXTE', sub: 'sources en description' }
    ]
  };
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, name: 'studio-contenu' });
});

app.get('/api/styles', (_req, res) => {
  res.json(Object.entries(STYLES).map(([id, s]) => ({ id, label: s.label, cadence: s.cadence })));
});

app.get('/api/news', async (_req, res) => {
  const now = Date.now();
  if (newsCache.data.length && now - newsCache.at < 30 * 60 * 1000) {
    return res.json({ items: newsCache.data, cached: true });
  }
  const items = [];
  await Promise.all(RSS_SOURCES.map(async (source) => {
    try {
      const feed = await rssParser.parseURL(source.url);
      for (const entry of (feed.items || []).slice(0, 4)) {
        items.push({
          source: source.name,
          title: clip(entry.title, 180),
          summary: clip(entry.contentSnippet || entry.content || '', 320),
          link: entry.link || '',
          isoDate: entry.isoDate || entry.pubDate || null
        });
      }
    } catch (error) {
      items.push({ source: source.name, title: '', summary: '', link: '', error: 'flux indisponible' });
    }
  }));
  const clean = items.filter((i) => i.title);
  newsCache = { data: clean, at: now };
  res.json({ items: clean, cached: false, failed: items.filter((i) => i.error).map((i) => i.source) });
});

app.post('/api/week', (req, res) => {
  const { topic, angle, style, pillar } = req.body || {};
  if (!String(topic || '').trim()) return res.status(400).json({ error: 'Indique un sujet.' });
  res.json({ items: weekPlan({ topic, angle, style, pillar }) });
});

app.post('/api/x', (req, res) => {
  const { headline, summary, results, topic } = req.body || {};
  if (!String(headline || topic || '').trim()) return res.status(400).json({ error: 'Indique un titre ou un sujet.' });
  res.json(xDrafts({ headline, summary, results, topic }));
});

app.post('/api/shorts', (req, res) => {
  const result = shortsFromTranscript(req.body || {});
  if (result.error) return res.status(400).json(result);
  res.json(result);
});

app.post('/api/motion', (req, res) => {
  res.json(motionBoard(req.body || {}));
});

app.post('/api/discord', async (req, res) => {
  const configured = process.env.DISCORD_WEBHOOK_URL || '';
  const url = String(req.body?.webhookUrl || configured).trim();
  const content = clip(req.body?.content, 1800);
  if (!content) return res.status(400).json({ error: 'Rien à envoyer.' });
  if (!/^https:\/\/(discord\.com|discordapp\.com)\/api\/webhooks\/\d+\/[\w-]+$/.test(url)) {
    return res.status(400).json({ error: 'Webhook Discord invalide. Colle l’URL du salon, ou définis DISCORD_WEBHOOK_URL.' });
  }
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: content.slice(0, 1900) })
    });
    if (!response.ok) return res.status(502).json({ error: `Discord a répondu ${response.status}.` });
    res.json({ ok: true });
  } catch (error) {
    res.status(502).json({ error: 'Envoi Discord impossible.' });
  }
});

app.listen(PORT, () => {
  console.log(`studio-contenu sur le port ${PORT}`);
});
