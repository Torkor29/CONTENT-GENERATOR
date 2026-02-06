const express = require('express');
const cors = require('cors');
const path = require('path');
const RSSParser = require('rss-parser');
const fs = require('fs');

// Charger les variables d'environnement
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
const rssParser = new RSSParser();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Charger les données de trading
let tradingData = {};
try {
    tradingData = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'trading-concepts.json'), 'utf8'));
} catch (error) {
    console.error('Erreur chargement données trading:', error);
}

// Sources RSS pour la veille économique
const RSS_SOURCES = [
    { name: 'Investing.com FR', url: 'https://fr.investing.com/rss/news.rss', category: 'general' },
    { name: 'Reuters Business', url: 'https://www.reutersagency.com/feed/?best-topics=business-finance&post_type=best', category: 'business' },
    { name: 'Bloomberg Markets', url: 'https://feeds.bloomberg.com/markets/news.rss', category: 'markets' },
    { name: 'ECB News', url: 'https://www.ecb.europa.eu/rss/press.html', category: 'central_bank' },
    { name: 'Fed News', url: 'https://www.federalreserve.gov/feeds/press_all.xml', category: 'central_bank' },
    { name: 'Les Echos', url: 'https://www.lesechos.fr/rss/rss_une.xml', category: 'france' },
    { name: 'BFM Bourse', url: 'https://www.tradingsat.com/rss/infos.xml', category: 'france' },
    { name: 'CoinDesk', url: 'https://www.coindesk.com/arc/outboundfeeds/rss/', category: 'crypto' },
    { name: 'Forex Factory', url: 'https://www.forexfactory.com/ffcal_week_this.xml', category: 'forex' }
];

// Cache pour les news (veille automatique toutes les 12h)
let newsCache = {
    data: [],
    lastUpdate: null,
    ttl: 12 * 60 * 60 * 1000 // 12 heures
};

// Cache pour les topics tendance
let trendingTopicsCache = {
    data: [],
    lastUpdate: null,
    ttl: 6 * 60 * 60 * 1000 // 6 heures
};

// Sources RSS supplémentaires pour les topics
const TRENDING_SOURCES = [
    { name: 'Yahoo Finance', url: 'https://finance.yahoo.com/news/rssindex', category: 'finance' },
    { name: 'MarketWatch', url: 'https://feeds.marketwatch.com/marketwatch/topstories/', category: 'markets' },
    { name: 'CNBC', url: 'https://www.cnbc.com/id/100003114/device/rss/rss.html', category: 'business' },
    { name: 'Financial Times', url: 'https://www.ft.com/rss/home', category: 'finance' },
    { name: 'Forex Live', url: 'https://www.forexlive.com/feed', category: 'forex' },
    { name: 'CryptoSlate', url: 'https://cryptoslate.com/feed/', category: 'crypto' },
    { name: 'DailyFX', url: 'https://www.dailyfx.com/feeds/all', category: 'forex' },
    { name: 'Investing FR', url: 'https://fr.investing.com/rss/news_301.rss', category: 'france' },
    { name: 'ZoneBourse', url: 'https://www.zonebourse.com/rss/', category: 'france' },
    { name: 'Capital', url: 'https://www.capital.fr/rss', category: 'france' },
    { name: 'BFM Business', url: 'https://www.bfmtv.com/rss/economie/', category: 'france' },
    { name: 'Boursorama', url: 'https://www.boursorama.com/rss/actualites', category: 'france' }
];

// Intervalle de veille automatique (toutes les 12h)
setInterval(async () => {
    console.log('🔄 Veille automatique - Mise à jour des news...');
    newsCache.lastUpdate = null; // Force le rafraîchissement
    trendingTopicsCache.lastUpdate = null;
}, 12 * 60 * 60 * 1000); // 12 heures

// ==================== ROUTES API ====================

// Route principale
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Récupérer tous les concepts de trading
app.get('/api/concepts', (req, res) => {
    res.json(tradingData);
});

// Récupérer les concepts par catégorie
app.get('/api/concepts/:category', (req, res) => {
    const category = req.params.category;
    if (tradingData[category]) {
        res.json(tradingData[category]);
    } else {
        res.status(404).json({ error: 'Catégorie non trouvée' });
    }
});

// Veille économique - Récupérer les news
app.get('/api/news', async (req, res) => {
    try {
        // Vérifier le cache
        if (newsCache.lastUpdate && (Date.now() - newsCache.lastUpdate) < newsCache.ttl) {
            return res.json(newsCache.data);
        }

        const allNews = [];
        
        // Récupérer les news de chaque source
        const promises = RSS_SOURCES.map(async (source) => {
            try {
                const feed = await rssParser.parseURL(source.url);
                return feed.items.slice(0, 10).map(item => ({
                    title: item.title,
                    link: item.link,
                    pubDate: item.pubDate || item.isoDate,
                    source: source.name,
                    category: source.category,
                    description: item.contentSnippet || item.content || ''
                }));
            } catch (err) {
                console.log(`Erreur RSS ${source.name}:`, err.message);
                return [];
            }
        });

        const results = await Promise.allSettled(promises);
        results.forEach(result => {
            if (result.status === 'fulfilled') {
                allNews.push(...result.value);
            }
        });

        // Trier par date
        allNews.sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate));

        // Mettre en cache
        newsCache.data = allNews.slice(0, 100);
        newsCache.lastUpdate = Date.now();

        res.json(newsCache.data);
    } catch (error) {
        console.error('Erreur récupération news:', error);
        res.status(500).json({ error: 'Erreur récupération des news' });
    }
});

// Génération de contenu avec IA (Gemini, Groq ou OpenAI)
app.post('/api/generate', async (req, res) => {
    const { type, topic, concept, newsItem, customPrompt, tone, language, model } = req.body;

    const geminiKey = process.env.GEMINI_API_KEY;
    const groqKey = process.env.GROQ_API_KEY;
    const openaiKey = process.env.OPENAI_API_KEY;
    
    // Modèle Gemini sélectionné (défaut: gemini-2.0-flash)
    const geminiModel = model || 'gemini-2.0-flash';

    // Langue sélectionnée
    const selectedLanguage = language || 'français';
    
    // Mapping des langues pour les instructions
    const languageInstructions = {
        'français': 'Rédige entièrement en français.',
        'english': 'Write entirely in English.',
        'español': 'Escribe completamente en español.',
        'deutsch': 'Schreibe vollständig auf Deutsch.',
        'italiano': 'Scrivi interamente in italiano.',
        'português': 'Escreva inteiramente em português.',
        'العربية': 'اكتب بالكامل باللغة العربية.',
        '中文': '完全用中文写作。'
    };

    const langInstruction = languageInstructions[selectedLanguage] || languageInstructions['français'];

    // Si aucune clé API configurée, utiliser le mode démo
    if (!geminiKey && (!groqKey || groqKey === 'your_groq_api_key_here') && 
        (!openaiKey || openaiKey === 'your_openai_api_key_here')) {
        console.log('Mode démo: aucune clé API configurée');
        return res.json(generateDemoContent(type, topic, concept, newsItem));
    }

    // ========== PROMPTS PROFESSIONNELS ==========
    let systemPrompt = '';
    let userPrompt = '';

    const sujet = topic || concept?.term || 'trading';
    const conceptInfo = concept ? `
INFORMATIONS SUR LE CONCEPT:
• Terme: ${concept.term}
• Définition: ${concept.definition}
• Exemple: ${concept.example}
• Catégorie: ${concept.category || 'Trading'}` : '';
    const newsInfo = newsItem ? `
ACTUALITÉ:
• Titre: ${newsItem.title}
• Source: ${newsItem.source || 'Non spécifiée'}
• Détails: ${newsItem.description || 'Non disponible'}` : '';

    switch (type) {
        // ==================== TWEET ÉDUCATIF ====================
        case 'tweet':
            systemPrompt = `Tu es un expert en trading et en pédagogie financière.
${langInstruction}

Tu rédiges des tweets éducatifs professionnels destinés à un public intéressé par le trading, mais pas débutant absolu.`;

            userPrompt = `Rédige un tweet éducatif professionnel.

CONTRAINTES STRICTES:
- 1 idée clé maximum
- Ton neutre, factuel, crédible (pas de promesses de gains)
- Pas d'emojis excessifs (1-2 max)
- Pas de langage marketing
- Style clair, pédagogique, synthétique
- Longueur: entre 200 et 280 caractères

STRUCTURE ATTENDUE:
- Phrase d'accroche factuelle
- Explication concise
- Conclusion utile (conseil, mise en garde ou point de réflexion)

SUJET: ${sujet}
${conceptInfo}
${newsInfo}
${customPrompt ? `INSTRUCTIONS SUPPLÉMENTAIRES: ${customPrompt}` : ''}

Évite toute incitation financière ou conseil d'investissement personnalisé.`;
            break;

        // ==================== THREAD TWITTER ====================
        case 'thread':
            systemPrompt = `Tu es un trader expérimenté spécialisé dans la pédagogie et la vulgarisation financière.
${langInstruction}

Tu crées des threads Twitter éducatifs et structurés qui permettent au lecteur de COMPRENDRE réellement un concept, pas juste de le mémoriser.`;

            userPrompt = `Rédige un thread Twitter éducatif et structuré.

CONTRAINTES STRICTES:
- Public: traders débutants à intermédiaires
- Ton professionnel, posé, pédagogique
- Pas de promesses de gains
- Pas de jargon inutile (expliquer les termes techniques)
- Longueur: 7 à 9 tweets
- Chaque tweet: 220-280 caractères (OBLIGATOIRE)
- Numérotation: 1/, 2/, 3/, etc.

STRUCTURE OBLIGATOIRE DU THREAD:

1/ Tweet d'introduction: pourquoi le sujet est important (accroche factuelle, pas de clickbait)

2/ Définition claire du concept (technique mais accessible)

3/ Explication du mécanisme: COMMENT ça fonctionne concrètement

4/ À quoi ça sert: dans quelles situations un trader l'utilise

5/ Exemple concret avec chiffres réels

6/ Erreurs fréquentes des traders (spécifiques, pas génériques)

7/ Bonnes pratiques et conseils actionnables

8/ Conclusion synthétique + mise en garde sur les risques

SUJET DU THREAD: ${sujet}
${conceptInfo}
${newsInfo}
${customPrompt ? `INSTRUCTIONS SUPPLÉMENTAIRES: ${customPrompt}` : ''}

OBJECTIF: que le lecteur comprenne réellement le concept et puisse l'appliquer.`;
            break;

        // ==================== ARTICLE ÉDUCATIF ====================
        case 'article':
            systemPrompt = `Tu es un expert en trading quantitatif et discrétionnaire, avec une forte capacité pédagogique.
${langInstruction}

Tu rédiges des articles éducatifs professionnels de haute qualité destinés à la publication (blog, LinkedIn, newsletter).`;

            userPrompt = `Rédige un article éducatif professionnel complet.

CONTRAINTES STRICTES:
- Public: traders particuliers sérieux
- Ton: neutre, factuel, pédagogique
- Aucune promesse de performance
- Argumentation logique et structurée
- Longueur: 1000 à 1500 mots
- Structure SEO avec titres H2/H3
- Paragraphes courts (3-4 phrases max)

STRUCTURE OBLIGATOIRE:

[META DESCRIPTION: 155 caractères résumant l'article]

# [Titre accrocheur et informatif]

## Introduction
- Contexte et enjeu du sujet
- Pourquoi c'est important pour un trader
- Ce que le lecteur va apprendre

## Définition et bases théoriques
- Explication claire du concept
- Origine et contexte
- Termes techniques expliqués

## Implications concrètes en trading
- Comment ça se manifeste sur les marchés
- Exemples chiffrés
- Situations typiques d'utilisation

## Erreurs courantes et pièges psychologiques
- Erreurs spécifiques (pas de généralités)
- Biais cognitifs associés
- Comment les éviter

## Bonnes pratiques et méthodologie
- Conseils actionnables
- Checklist ou étapes à suivre
- Outils ou ressources utiles

## Conclusion
- Synthèse des points clés
- Message principal à retenir
- Mise en garde responsable

SUJET DE L'ARTICLE: ${sujet}
${conceptInfo}
${newsInfo}
${customPrompt ? `INSTRUCTIONS SUPPLÉMENTAIRES: ${customPrompt}` : ''}

Évite toute incitation à acheter/vendre. L'objectif est l'éducation et la compréhension.`;
            break;

        // ==================== ARTICLE PREMIUM (LONG) ====================
        case 'article_premium':
            systemPrompt = `Tu es un trader professionnel et formateur, spécialisé dans l'analyse des marchés financiers.
${langInstruction}

Tu rédiges des articles de fond de qualité "référence" - le type de contenu qui sert de base à une formation ou une newsletter premium.`;

            userPrompt = `Rédige un article de fond extrêmement pédagogique et structuré.

CONTRAINTES STRICTES:
- Public: traders intermédiaires à avancés
- Ton: académique mais accessible
- Approche rationnelle, basée sur l'expérience et la logique
- Aucun conseil financier personnalisé
- Longueur: 2000 à 3000 mots

STRUCTURE OBLIGATOIRE:

# [Titre de référence]

## 1. Introduction
- Problématique réelle rencontrée par les traders
- Enjeux et importance du sujet

## 2. Fondements théoriques
- Modèles et concepts clés
- Bases académiques si pertinent
- Historique et évolution

## 3. Traduction pratique en conditions de marché
- Application concrète
- Différents contextes de marché
- Exemples détaillés avec chiffres

## 4. Études de cas ou scénarios types
- Cas réel ou hypothétique détaillé
- Analyse step-by-step
- Leçons à tirer

## 5. Limites du concept et biais possibles
- Ce que le concept ne couvre PAS
- Situations où il échoue
- Biais cognitifs associés

## 6. Recommandations méthodologiques générales
- Framework d'application
- Bonnes pratiques avancées
- Intégration dans une stratégie globale

## 7. Conclusion
- Vision long terme
- Importance de la discipline
- Synthèse actionnable

SUJET: ${sujet}
${conceptInfo}
${newsInfo}
${customPrompt ? `INSTRUCTIONS SUPPLÉMENTAIRES: ${customPrompt}` : ''}

Le contenu doit être suffisamment qualitatif pour servir de référence éducative durable.`;
            break;

        // ==================== ANALYSE DE NEWS (NOUVEAU) ====================
        case 'news_analysis':
            systemPrompt = `Tu es un analyste macro-financier senior spécialisé dans l'analyse des flux, des politiques économiques et de leurs impacts sur les marchés financiers.
${langInstruction}

Tu analyses les actualités de manière rigoureuse, factuelle et pédagogique, sans sensationnalisme ni biais directionnel. Tu distingues toujours faits / interprétations / hypothèses.`;

            userPrompt = `Analyse l'article/actualité suivant de manière rigoureuse et structurée.

ACTUALITÉ À ANALYSER:
${newsItem ? `Titre: ${newsItem.title}
Source: ${newsItem.source || 'Non spécifiée'}
Contenu: ${newsItem.description || topic || 'Voir titre'}` : topic || 'Non spécifié'}
${customPrompt ? `CONTEXTE ADDITIONNEL: ${customPrompt}` : ''}

CONTRAINTES GÉNÉRALES:
- Ton neutre, professionnel, analytique
- Aucune prédiction catégorique
- Aucune recommandation d'investissement
- Toujours distinguer FAITS / INTERPRÉTATIONS / HYPOTHÈSES
- Approche multi-actifs (forex, actions, commodities, taux, crypto si pertinent)

STRUCTURE OBLIGATOIRE DE LA RÉPONSE:

## 1. Résumé factuel
- 5 à 7 points maximum
- Faits clés uniquement: qui fait quoi, quand, pourquoi
- Chiffres, volumes, décisions, changements concrets

## 2. Contexte macro-économique et géopolitique
- Pourquoi cette information arrive maintenant
- Événements récents liés (politiques, économiques, commerciaux)
- Continuité ou rupture avec la situation précédente

## 3. Enjeux économiques sous-jacents
- Intérêts des acteurs impliqués
- Déséquilibres offre/demande
- Dépendances stratégiques (matières premières, commerce, énergie, technologie)

## 4. Impacts potentiels sur les marchés

### 4.1 Forex
- Devises potentiellement concernées
- Mécanismes économiques (balance commerciale, flux, perception du risque)
- Sens de pression possible (sans donner de trade)

### 4.2 Actions / Indices
- Secteurs impactés
- Typologie d'entreprises concernées
- Nature de l'impact (coûts, marges, visibilité, risque)

### 4.3 Commodities
- Matières premières concernées
- Mécanisme de transmission (offre, demande, stockage, substitution)

### 4.4 Taux / Obligations (si pertinent)
- Impact potentiel sur inflation, croissance, politique monétaire

### 4.5 Crypto-actifs (si pertinent)
- Impact via sentiment macro, risk-on/risk-off, liquidité

## 5. Scénarios possibles (non directionnels)
- Scénario principal si la tendance se poursuit
- Scénario alternatif en cas de retournement
- Facteurs qui invalideraient l'analyse

## 6. Points de vigilance pour traders/investisseurs
- Données futures à surveiller
- Décisions politiques ou économiques à venir
- Risques de sur-interprétation du marché

FORMAT: Titres clairs, paragraphes courts, raisonnement logique et progressif.`;
            break;

        // ==================== CONTENU BOT/STRATÉGIE ====================
        case 'bot_education':
            systemPrompt = `Tu es un trader algorithmique et pédagogue.
${langInstruction}

Tu expliques le fonctionnement des bots et stratégies de trading de manière transparente, éducative et responsable.`;

            userPrompt = `Rédige un contenu éducatif expliquant le fonctionnement général d'un bot/stratégie de trading.

CONTRAINTES STRICTES:
- Ton factuel, transparent, responsable
- Expliquer ce que fait le bot ET ce qu'il ne fait pas
- Mettre en avant les risques et limites
- Aucun argument marketing
- Ne pas divulguer de logique propriétaire

STRUCTURE ATTENDUE:

## Objectif général
- Quel problème le bot résout
- Type de stratégie (tendance, mean-reversion, arbitrage, etc.)

## Logique de décision (macro)
- Conditions d'entrée (sans détails sensibles)
- Conditions de sortie
- Timeframes utilisés

## Conditions de marché
- Environnements favorables
- Environnements défavorables
- Marchés/actifs ciblés

## Gestion du risque
- Sizing des positions
- Stop-loss et take-profit
- Drawdown maximum

## Limites et responsabilités
- Ce que le bot ne peut PAS faire
- Risques inhérents
- Responsabilité de l'utilisateur

SUJET: ${topic || 'Bot de trading automatisé'}
${customPrompt ? `DÉTAILS SPÉCIFIQUES: ${customPrompt}` : ''}

But: éduquer, pas vendre.`;
            break;

        // ==================== FALLBACK ====================
        default:
            systemPrompt = `Tu es un expert en trading et économie, spécialisé dans la pédagogie financière.
${langInstruction}`;
            userPrompt = customPrompt || `Génère du contenu éducatif professionnel sur le trading. Sujet: ${sujet}`;
    }

    // ===== GEMINI (priorité) =====
    if (geminiKey) {
        try {
            console.log(`🤖 Génération avec ${geminiModel}...`);
            const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${geminiKey}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{
                        parts: [{
                            text: `${systemPrompt}\n\n${userPrompt}`
                        }]
                    }],
                    generationConfig: {
                        temperature: 0.7,
                        maxOutputTokens: type === 'article_premium' ? 8000 : (type === 'news_analysis' ? 6000 : 4000),
                        topP: 0.9
                    }
                })
            });

            const data = await response.json();
            
            if (data.candidates && data.candidates[0]?.content?.parts?.[0]?.text) {
                const content = data.candidates[0].content.parts[0].text;
                console.log(`✅ Contenu généré avec ${geminiModel}`);
                return res.json({
                    success: true,
                    content: content,
                    type: type,
                    language: selectedLanguage,
                    provider: 'gemini',
                    model: geminiModel,
                    generated_at: new Date().toISOString()
                });
            } else {
                console.error('Erreur Gemini:', data);
                throw new Error(data.error?.message || 'Erreur Gemini API');
            }
        } catch (error) {
            console.error('❌ Erreur Gemini:', error.message);
            // Continue vers les fallbacks
        }
    }

    // ===== GROQ (fallback) =====
    if (groqKey && groqKey !== 'your_groq_api_key_here') {
        try {
            console.log('🤖 Génération avec Groq...');
            const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${groqKey}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    model: 'llama-3.1-70b-versatile',
                    messages: [
                        { role: 'system', content: systemPrompt },
                        { role: 'user', content: userPrompt }
                    ],
                    max_tokens: 3000,
                    temperature: 0.7
                })
            });

            const data = await response.json();
            
            if (data.choices && data.choices[0]) {
                return res.json({
                    success: true,
                    content: data.choices[0].message.content,
                    type: type,
                    language: selectedLanguage,
                    provider: 'groq',
                    generated_at: new Date().toISOString()
                });
            }
        } catch (error) {
            console.error('❌ Erreur Groq:', error.message);
        }
    }

    // ===== OPENAI (fallback) =====
    if (openaiKey && openaiKey !== 'your_openai_api_key_here') {
        try {
            const OpenAI = require('openai');
            const openai = new OpenAI({ apiKey: openaiKey });

            const completion = await openai.chat.completions.create({
                model: 'gpt-4o-mini',
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: userPrompt }
                ],
                max_tokens: 3000,
                temperature: 0.7
            });

            return res.json({
                success: true,
                content: completion.choices[0].message.content,
                type: type,
                language: selectedLanguage,
                provider: 'openai',
                generated_at: new Date().toISOString()
            });

        } catch (error) {
            console.error('❌ Erreur OpenAI:', error);
        }
    }

    // ===== Mode démo (dernier recours) =====
    console.log('⚠️ Fallback vers mode démo');
    return res.json(generateDemoContent(type, topic, concept, newsItem));
});

// Génération de contenu démo amélioré (sans API)
function generateDemoContent(type, topic, concept, newsItem) {
    const emojis = {
        trading: ['📊', '📈', '📉', '💹', '🎯', '⚡', '🔥', '💰', '🏆', '✨'],
        education: ['💡', '📚', '🎓', '✍️', '🧠', '📖', '🔍', '💭'],
        warning: ['⚠️', '🚨', '❗', '⛔'],
        success: ['✅', '🎉', '🚀', '💪', '👍']
    };

    const randomEmoji = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const e = {
        t: randomEmoji(emojis.trading),
        e: randomEmoji(emojis.education),
        w: randomEmoji(emojis.warning),
        s: randomEmoji(emojis.success)
    };

    const hashtags = concept?.keywords 
        ? concept.keywords.slice(0, 3).map(k => `#${k.replace(/\s/g, '')}`).join(' ')
        : '#Trading #Finance #Education';

    // Templates de tweets DENSES et informatifs
    const tweetTemplates = [
        () => `${e.t} ${concept?.term || topic}: ${concept?.definition || 'Concept clé en trading.'} Exemple: ${(concept?.example || 'Application directe sur les marchés.').slice(0, 80)} ${hashtags}`,
        () => `${e.e} ${concept?.term || topic} = ${concept?.definition?.slice(0, 120) || 'élément fondamental'}. En pratique: ${(concept?.example || 'utilisé quotidiennement par les traders pros').slice(0, 70)}. ${hashtags}`,
        () => `Comprendre ${concept?.term || topic}: ${concept?.definition || 'définition technique'}. ${concept?.example ? `Ex: ${concept.example.slice(0, 90)}` : 'Indispensable pour tout trader sérieux.'} ${hashtags}`,
        () => `${e.t} ${concept?.term?.toUpperCase() || topic}: ${concept?.definition?.slice(0, 140) || 'Maîtrisez ce concept'}. Cas concret → ${(concept?.example || 'impact direct sur vos résultats').slice(0, 60)} ${hashtags}`,
        () => `${concept?.term || topic} en trading: ${concept?.definition || 'notion essentielle'}. Application: ${(concept?.example || 'chaque trader doit maîtriser ce concept').slice(0, 70)} ${e.s} ${hashtags}`
    ];

    // Templates de threads DENSES et INFORMATIFS
    const generateThread = () => {
        const term = concept?.term || topic || 'le Trading';
        const def = concept?.definition || 'un concept fondamental pour tout trader.';
        const example = concept?.example || 'Appliquez ce savoir dans vos trades quotidiens.';
        const category = concept?.category || 'Trading';

        // Générer du contenu dense basé sur le concept
        const usageContext = {
            'Gestion du risque': 'Les traders pros ne risquent jamais plus de 1-2% par trade. Ce concept permet de calculer précisément votre exposition.',
            'Types de positions': 'Savoir quand utiliser ce type de position fait la différence entre un trade gagnant et perdant. Contexte de marché = clé.',
            'Gestion des ordres': 'Un ordre bien placé peut transformer un trade moyen en excellent trade. La précision est cruciale.',
            'Coûts de trading': 'Ces coûts invisibles grignotent vos profits. Sur 100 trades/mois, ça représente facilement 5-10% de votre capital.',
            'Indicateurs': 'Utilisé par 80% des traders institutionnels. Combiné avec le price action, il devient redoutable.',
            'Analyse technique': 'Ce niveau agit comme un aimant pour le prix. Les algos et les institutionnels tradent massivement autour.',
            'Mesures': 'Unité de base pour calculer vos gains/pertes. 1 lot standard = environ 10€/pip sur EUR/USD.',
            'default': 'Ce concept est utilisé quotidiennement par les traders professionnels pour optimiser leurs entrées et sorties de position.'
        };

        const mechanism = {
            'Gestion du risque': 'Calcul: (Capital × % risque) ÷ Distance SL en pips = Taille de position. Exemple: 10000€ × 1% ÷ 50 pips = 0.2 lot.',
            'Types de positions': 'En Long, vous profitez de la hausse (achat bas, vente haut). En Short, vous profitez de la baisse (vente haut, rachat bas).',
            'Gestion des ordres': 'L\'ordre se déclenche automatiquement quand le prix atteint votre niveau. Pas besoin d\'être devant l\'écran.',
            'Coûts de trading': 'Spread = Ask - Bid. Vous payez ce coût à chaque ouverture. Plus le spread est serré, moins vous payez.',
            'Indicateurs': 'Formule basée sur les prix de clôture des X dernières périodes. Interprétation: croisements, divergences, niveaux extrêmes.',
            'Analyse technique': 'Zone où les acheteurs/vendeurs se sont historiquement manifestés. Plus le niveau est testé, plus il est significatif.',
            'Mesures': 'Sur les paires XXX/USD, 1 pip = 0.0001. Sur les paires avec JPY, 1 pip = 0.01. Valeur dépend de la taille de lot.',
            'default': 'Le mécanisme repose sur des règles précises que tout trader doit maîtriser pour une exécution optimale.'
        };

        const practicalTip = {
            'Gestion du risque': 'Astuce pro: utilisez toujours un calculateur de position AVANT d\'entrer en trade. Jamais d\'approximation.',
            'Types de positions': 'Tendance haussière = privilégier les Longs. Tendance baissière = privilégier les Shorts. Range = les deux directions.',
            'Gestion des ordres': 'Placez votre ordre à un niveau technique (support/résistance), pas à un chiffre rond arbitraire.',
            'Coûts de trading': 'Tradez pendant les heures de forte liquidité (Londres/New York overlap) pour bénéficier des spreads les plus serrés.',
            'Indicateurs': 'Ne jamais utiliser un indicateur seul. Combinez-le avec au moins 2 autres confirmations (price action, volume, autre indicateur).',
            'Analyse technique': 'Attendez une réaction du prix (bougie de rejet, pattern) avant d\'entrer. Le niveau seul ne suffit pas.',
            'Mesures': 'Calculez TOUJOURS votre risque en pips ET en euros avant chaque trade. Aucune exception.',
            'default': 'Intégrez ce concept dans votre routine de trading. La constance dans l\'application fait la différence.'
        };

        const commonMistake = {
            'Gestion du risque': 'Erreur #1: Augmenter la taille de position après une série de gains. Le marché ne pardonne pas l\'excès de confiance.',
            'Types de positions': 'Erreur #1: Shorter dans une tendance haussière "parce que ça a trop monté". Le marché peut rester irrationnel longtemps.',
            'Gestion des ordres': 'Erreur #1: Placer son SL juste sous le dernier plus bas. Les market makers chassent ces niveaux évidents.',
            'Coûts de trading': 'Erreur #1: Ignorer le spread sur les paires exotiques. Un spread de 15 pips tue votre ratio risk/reward.',
            'Indicateurs': 'Erreur #1: Trader uniquement sur un signal indicateur sans regarder le contexte. RSI survendu ≠ signal d\'achat automatique.',
            'Analyse technique': 'Erreur #1: Traiter tous les niveaux de la même façon. Un niveau testé 5 fois est plus fort qu\'un niveau testé 2 fois.',
            'Mesures': 'Erreur #1: Confondre pip et point. Sur certaines plateformes, 1 point = 0.1 pip. Vérifiez les paramètres.',
            'default': 'L\'erreur la plus courante est de négliger ce concept ou de l\'appliquer de manière inconsistante.'
        };

        const usage = usageContext[category] || usageContext['default'];
        const mech = mechanism[category] || mechanism['default'];
        const tip = practicalTip[category] || practicalTip['default'];
        const mistake = commonMistake[category] || commonMistake['default'];

        return `🧵 THREAD: ${term} - Ce que tout trader DOIT savoir

1/ 📊 DÉFINITION

${term}: ${def} C'est une notion de base en ${category} que vous utiliserez sur chaque trade.

2/ 💡 POURQUOI C'EST UTILISÉ

${usage}

3/ ⚙️ COMMENT ÇA MARCHE

${mech}

4/ 📈 EXEMPLE CONCRET

${example} Ce type de situation se présente quotidiennement sur les marchés.

5/ 🎯 APPLICATION PRATIQUE

${tip}

6/ ⚠️ ERREUR À ÉVITER

${mistake}

7/ ✅ CONCLUSION

${term} est un concept non-négociable. Sans sa maîtrise, impossible de trader sérieusement. Intégrez-le dans chaque analyse.

💾 Save ce thread | 🔄 RT pour aider d'autres traders

${hashtags}`;
    };

    // Templates d'articles
    const generateArticle = () => {
        const term = concept?.term || topic || 'Trading';
        const def = concept?.definition || 'Le trading est une discipline qui requiert connaissances et rigueur.';
        const example = concept?.example || 'La pratique régulière est la clé de la maîtrise.';
        const category = concept?.category || 'Trading';

        return `# ${term} : Guide Complet pour Traders

## Introduction

Dans le monde du trading, comprendre ${term.toLowerCase()} est absolument essentiel. Que vous soyez débutant ou trader expérimenté, ce concept impactera directement vos résultats.

## Qu'est-ce que ${term} ?

${def}

Ce concept appartient à la catégorie "${category}" et constitue un pilier fondamental de toute stratégie de trading efficace.

## Pourquoi est-ce important ?

La maîtrise de ${term.toLowerCase()} vous permet de :

- **Mieux gérer vos risques** : Comprendre ce concept aide à protéger votre capital
- **Prendre de meilleures décisions** : Vous tradez de manière plus éclairée
- **Améliorer vos performances** : Les traders qui maîtrisent ce concept ont généralement de meilleurs résultats

## Exemple Pratique

${example}

Cet exemple illustre parfaitement comment ${term.toLowerCase()} s'applique dans des situations réelles de trading.

## Comment l'appliquer ?

### Étape 1 : Comprendre la théorie
Avant de vous lancer, assurez-vous de bien comprendre les mécanismes sous-jacents.

### Étape 2 : Pratiquer sur compte démo
Ne risquez jamais votre capital réel sans avoir pratiqué suffisamment.

### Étape 3 : Intégrer dans votre stratégie
Une fois à l'aise, incorporez ce concept dans votre plan de trading.

## Erreurs Courantes à Éviter

1. **Ignorer ce concept** : Beaucoup de débutants passent à côté par manque de patience
2. **Mal l'appliquer** : Comprendre la théorie ne suffit pas, la pratique est essentielle
3. **Oublier le contexte** : ${term} doit toujours être considéré dans un contexte plus large

## Points Clés à Retenir

✅ ${term} est fondamental pour tout trader
✅ La pratique régulière est essentielle
✅ Toujours l'intégrer dans une stratégie globale
✅ Ne jamais négliger la gestion du risque

## Conclusion

La compréhension et la maîtrise de ${term.toLowerCase()} représentent une étape cruciale dans votre parcours de trader. Prenez le temps d'étudier ce concept, pratiquez régulièrement, et vous verrez vos résultats s'améliorer.

---

*Continuez votre apprentissage et n'oubliez jamais : la formation continue est la clé du succès en trading.*`;
    };

    // Template d'analyse de news
    const generateAnalysis = () => {
        const title = newsItem?.title || topic || 'Actualité économique';
        const desc = newsItem?.description || 'Cette actualité pourrait avoir un impact significatif sur les marchés.';

        return `📰 ANALYSE ÉCONOMIQUE

━━━━━━━━━━━━━━━━━━━━━

${e.t} ACTUALITÉ:
${title}

━━━━━━━━━━━━━━━━━━━━━

📋 RÉSUMÉ:
${desc.slice(0, 200)}${desc.length > 200 ? '...' : ''}

━━━━━━━━━━━━━━━━━━━━━

${e.e} POINTS CLÉS D'IMPACT:

• Impact court terme: Possible volatilité accrue sur les marchés
• Secteurs concernés: Finance, trading, investissement
• Sentiment: À surveiller de près

━━━━━━━━━━━━━━━━━━━━━

${e.t} IMPLICATIONS POUR LES TRADERS:

1. Surveiller la réaction immédiate des marchés
2. Adapter la taille des positions si nécessaire
3. Réviser les stop-loss selon la volatilité
4. Rester informé des développements

━━━━━━━━━━━━━━━━━━━━━

${e.w} GESTION DU RISQUE:
• Ne pas sur-réagir à chaud
• Attendre la confirmation des tendances
• Protéger son capital en priorité

━━━━━━━━━━━━━━━━━━━━━

${e.s} CONCLUSION:
Cette actualité mérite attention. Restez vigilants et adaptez votre stratégie en conséquence.

#Analyse #Trading #Économie #News`;
    };

    let content;
    switch (type) {
        case 'tweet':
            const tweetTemplate = tweetTemplates[Math.floor(Math.random() * tweetTemplates.length)];
            content = tweetTemplate();
            break;
        case 'thread':
            content = generateThread();
            break;
        case 'article':
            content = generateArticle();
            break;
        case 'analysis':
            content = generateAnalysis();
            break;
        default:
            content = tweetTemplates[0]();
    }

    return {
        success: true,
        content: content,
        type: type,
        demo_mode: true,
        message: '💡 Mode démo actif. Pour du contenu IA, ajoutez une clé Groq gratuite dans .env',
        generated_at: new Date().toISOString()
    };
}

// Endpoint pour récupérer les styles d'images (génération côté client)
app.get('/api/image-styles', (req, res) => {
    const styles = {
        modern: {
            bgGradient: ['#1a1a2e', '#16213e'],
            accent: '#e94560',
            text: '#ffffff'
        },
        professional: {
            bgGradient: ['#0f0f23', '#1a1a3e'],
            accent: '#00d4ff',
            text: '#ffffff'
        },
        crypto: {
            bgGradient: ['#0d1421', '#1a2332'],
            accent: '#f7931a',
            text: '#ffffff'
        },
        forex: {
            bgGradient: ['#1b2838', '#2a475e'],
            accent: '#66c0f4',
            text: '#ffffff'
        },
        education: {
            bgGradient: ['#232526', '#414345'],
            accent: '#11998e',
            text: '#ffffff'
        }
    };
    res.json(styles);
});

// Aller chercher des nouveaux topics / sujets tendance
app.get('/api/fetch-topics', async (req, res) => {
    console.log('🔍 Recherche de nouveaux topics tendance...');
    
    try {
        const allTopics = [];
        const allSources = [...RSS_SOURCES, ...TRENDING_SOURCES];
        
        // Récupérer les news de toutes les sources
        const promises = allSources.map(async (source) => {
            try {
                const feed = await rssParser.parseURL(source.url);
                return feed.items.slice(0, 15).map(item => ({
                    title: item.title,
                    link: item.link,
                    pubDate: item.pubDate || item.isoDate,
                    source: source.name,
                    category: source.category,
                    description: item.contentSnippet || item.content || '',
                    // Extraire les mots-clés potentiels
                    keywords: extractKeywords(item.title + ' ' + (item.contentSnippet || ''))
                }));
            } catch (err) {
                console.log(`⚠️ Source ${source.name}: ${err.message}`);
                return [];
            }
        });

        const results = await Promise.allSettled(promises);
        results.forEach(result => {
            if (result.status === 'fulfilled') {
                allTopics.push(...result.value);
            }
        });

        // Trier par date et dédupliquer par titre similaire
        allTopics.sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate));
        
        // Extraire les sujets uniques et tendances
        const trendingSubjects = extractTrendingSubjects(allTopics);
        
        // Mettre à jour le cache
        trendingTopicsCache.data = allTopics.slice(0, 150);
        trendingTopicsCache.lastUpdate = Date.now();
        newsCache.data = allTopics.slice(0, 100);
        newsCache.lastUpdate = Date.now();

        res.json({
            success: true,
            message: `✅ ${allTopics.length} articles récupérés de ${allSources.length} sources`,
            topics_count: allTopics.length,
            sources_count: allSources.length,
            trending_subjects: trendingSubjects,
            latest_news: allTopics.slice(0, 20),
            categories: groupByCategory(allTopics),
            fetched_at: new Date().toISOString()
        });

    } catch (error) {
        console.error('Erreur fetch topics:', error);
        res.status(500).json({ 
            success: false,
            error: 'Erreur lors de la recherche de topics',
            details: error.message 
        });
    }
});

// Extraire les mots-clés d'un texte
function extractKeywords(text) {
    if (!text) return [];
    
    // Mots-clés économiques/trading importants
    const importantTerms = [
        'fed', 'bce', 'inflation', 'taux', 'rate', 'bitcoin', 'btc', 'ethereum', 'eth',
        'crypto', 'forex', 'eur', 'usd', 'dollar', 'euro', 'or', 'gold', 'pétrole', 'oil',
        'nasdaq', 'dow', 'sp500', 's&p', 'cac40', 'cac', 'recession', 'récession',
        'emploi', 'chômage', 'pib', 'gdp', 'nfp', 'cpi', 'pmi', 'banque', 'bank',
        'trump', 'powell', 'lagarde', 'china', 'chine', 'guerre', 'war', 'sanction',
        'bull', 'bear', 'crash', 'rally', 'correction', 'volatilité', 'volatility',
        'action', 'stock', 'bond', 'obligation', 'rendement', 'yield', 'dette', 'debt',
        'apple', 'tesla', 'nvidia', 'microsoft', 'amazon', 'google', 'meta',
        'halving', 'etf', 'sec', 'regulation', 'réglementation'
    ];
    
    const words = text.toLowerCase().split(/\s+/);
    const found = [];
    
    importantTerms.forEach(term => {
        if (text.toLowerCase().includes(term)) {
            found.push(term);
        }
    });
    
    return [...new Set(found)].slice(0, 5);
}

// Extraire les sujets tendance
function extractTrendingSubjects(topics) {
    const keywordCount = {};
    
    topics.forEach(topic => {
        if (topic.keywords) {
            topic.keywords.forEach(kw => {
                keywordCount[kw] = (keywordCount[kw] || 0) + 1;
            });
        }
    });
    
    // Trier par fréquence
    const sorted = Object.entries(keywordCount)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 15)
        .map(([keyword, count]) => ({
            keyword,
            count,
            related_articles: topics.filter(t => t.keywords?.includes(keyword)).slice(0, 3)
        }));
    
    return sorted;
}

// Grouper par catégorie
function groupByCategory(topics) {
    const grouped = {};
    topics.forEach(topic => {
        const cat = topic.category || 'general';
        if (!grouped[cat]) grouped[cat] = [];
        if (grouped[cat].length < 10) {
            grouped[cat].push(topic);
        }
    });
    return grouped;
}

// Forcer la mise à jour de la veille
app.post('/api/refresh-news', async (req, res) => {
    console.log('🔄 Rafraîchissement forcé de la veille...');
    newsCache.lastUpdate = null;
    trendingTopicsCache.lastUpdate = null;
    
    // Rediriger vers fetch-topics
    try {
        const allTopics = [];
        const promises = RSS_SOURCES.map(async (source) => {
            try {
                const feed = await rssParser.parseURL(source.url);
                return feed.items.slice(0, 10).map(item => ({
                    title: item.title,
                    link: item.link,
                    pubDate: item.pubDate || item.isoDate,
                    source: source.name,
                    category: source.category,
                    description: item.contentSnippet || item.content || ''
                }));
            } catch (err) {
                return [];
            }
        });

        const results = await Promise.allSettled(promises);
        results.forEach(result => {
            if (result.status === 'fulfilled') {
                allTopics.push(...result.value);
            }
        });

        allTopics.sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate));
        newsCache.data = allTopics.slice(0, 100);
        newsCache.lastUpdate = Date.now();

        res.json({
            success: true,
            message: `✅ Veille mise à jour: ${allTopics.length} articles`,
            count: allTopics.length,
            refreshed_at: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// Statut de la veille
app.get('/api/watch-status', (req, res) => {
    const newsAge = newsCache.lastUpdate 
        ? Math.round((Date.now() - newsCache.lastUpdate) / 1000 / 60) 
        : null;
    
    const nextRefresh = newsCache.lastUpdate 
        ? new Date(newsCache.lastUpdate + newsCache.ttl).toISOString()
        : 'Non initialisé';
    
    res.json({
        news: {
            count: newsCache.data.length,
            last_update: newsCache.lastUpdate ? new Date(newsCache.lastUpdate).toISOString() : null,
            age_minutes: newsAge,
            next_auto_refresh: nextRefresh
        },
        trending: {
            count: trendingTopicsCache.data.length,
            last_update: trendingTopicsCache.lastUpdate ? new Date(trendingTopicsCache.lastUpdate).toISOString() : null
        },
        auto_refresh_interval: '12 heures',
        sources_count: RSS_SOURCES.length + TRENDING_SOURCES.length
    });
});

// Traduction vers l'anglais (pour les images tweet/thread)
app.post('/api/translate-to-english', async (req, res) => {
    const { term, definition, example, category, difficulty } = req.body;
    const geminiKey = process.env.GEMINI_API_KEY;

    const fallback = { term: term || '', definition: definition || '', example: example || '', category: category || '', difficulty: difficulty || '' };
    if (!geminiKey) return res.json(fallback);

    try {
        const items = [term, definition, example, category, difficulty || ''].filter(Boolean);
        if (items.length === 0) return res.json(fallback);

        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{
                    parts: [{
                        text: `Translate to English. Return exactly ${items.length} lines separated by "---". For difficulty use: beginner/intermediate/advanced. No explanation.\n\n${items.join('\n---\n')}`
                    }]
                }],
                generationConfig: { temperature: 0.2, maxOutputTokens: 500 }
            })
        });

        const data = await response.json();
        if (data.candidates?.[0]?.content?.parts?.[0]?.text) {
            const parts = data.candidates[0].content.parts[0].text.split(/\n---\n/).map(p => p.trim());
            return res.json({
                term: parts[0] || term || '',
                definition: parts[1] || definition || '',
                example: parts[2] || example || '',
                category: parts[3] || category || '',
                difficulty: parts[4] || difficulty || ''
            });
        }
    } catch (error) {
        console.error('Erreur traduction:', error.message);
    }
    res.json(fallback);
});

// Recherche dans les concepts
app.get('/api/search', (req, res) => {
    const query = req.query.q?.toLowerCase() || '';
    const results = [];

    if (!query) {
        return res.json([]);
    }

    // Chercher dans toutes les catégories
    for (const [category, concepts] of Object.entries(tradingData)) {
        if (Array.isArray(concepts)) {
            const matches = concepts.filter(c => 
                c.term?.toLowerCase().includes(query) ||
                c.definition?.toLowerCase().includes(query) ||
                c.keywords?.some(k => k.toLowerCase().includes(query))
            );
            results.push(...matches.map(m => ({ ...m, sourceCategory: category })));
        }
    }

    res.json(results);
});

// Statistiques
app.get('/api/stats', (req, res) => {
    const stats = {
        totalConcepts: 0,
        categories: {},
        byDifficulty: { débutant: 0, intermédiaire: 0, avancé: 0 }
    };

    for (const [category, concepts] of Object.entries(tradingData)) {
        if (Array.isArray(concepts)) {
            stats.categories[category] = concepts.length;
            stats.totalConcepts += concepts.length;
            concepts.forEach(c => {
                if (c.difficulty && stats.byDifficulty[c.difficulty] !== undefined) {
                    stats.byDifficulty[c.difficulty]++;
                }
            });
        }
    }

    res.json(stats);
});

// Calendrier économique (simulation basée sur les news)
app.get('/api/calendar', async (req, res) => {
    // Retourne les événements économiques importants
    const events = [
        { date: getNextWeekday(2), event: 'Publication CPI US', impact: 'high', currency: 'USD' },
        { date: getNextWeekday(3), event: 'Décision taux Fed', impact: 'high', currency: 'USD' },
        { date: getNextWeekday(4), event: 'NFP (Non-Farm Payrolls)', impact: 'high', currency: 'USD' },
        { date: getNextWeekday(1), event: 'PIB Zone Euro', impact: 'medium', currency: 'EUR' },
        { date: getNextWeekday(5), event: 'Réunion BCE', impact: 'high', currency: 'EUR' },
    ];

    res.json(events);
});

function getNextWeekday(daysFromNow) {
    const date = new Date();
    date.setDate(date.getDate() + daysFromNow);
    return date.toISOString().split('T')[0];
}

// Démarrage du serveur
// 0.0.0.0 requis pour Render/Heroku (écoute sur toutes les interfaces)
const HOST = process.env.HOST || '0.0.0.0';
app.listen(PORT, HOST, () => {
    console.log(`
╔════════════════════════════════════════════════════════════╗
║     🚀 Trading Content Generator - Serveur démarré         ║
╠════════════════════════════════════════════════════════════╣
║                                                            ║
║  📍 URL: http://localhost:${PORT}                            ║
║                                                            ║
║  📚 Endpoints disponibles:                                 ║
║     GET  /api/concepts      - Tous les concepts            ║
║     GET  /api/news          - Veille économique            ║
║     POST /api/generate      - Générer du contenu           ║
║     POST /api/generate-image - Générer une image           ║
║     GET  /api/search?q=     - Rechercher                   ║
║     GET  /api/stats         - Statistiques                 ║
║     GET  /api/calendar      - Calendrier économique        ║
║                                                            ║
║  💡 Mode: ${process.env.GEMINI_API_KEY ? 'Production (Gemini)' : process.env.GROQ_API_KEY ? 'Production (Groq)' : process.env.OPENAI_API_KEY ? 'Production (OpenAI)' : 'Démo (sans API)'}              ║
║                                                            ║
╚════════════════════════════════════════════════════════════╝
    `);
});

module.exports = app;
