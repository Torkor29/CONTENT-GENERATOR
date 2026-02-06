# 🚀 Trading Content Generator

**Générateur de Contenu Éducatif pour Twitter/X - Trading & Économie**

Application web pour générer des tweets, threads et articles éducatifs sur le trading et l'économie.

[![Node](https://img.shields.io/badge/node-%3E%3D18.0.0-green.svg)](https://nodejs.org/)

---

## 🚀 Déploiement sur Render

### 1. Pousser le code sur GitHub

```bash
# Initialiser Git (si pas déjà fait)
git init

# Ajouter le remote
git remote add origin https://github.com/Torkor29/CONTENT-GENERATOR.git

# Ajouter tous les fichiers
git add .

# Commit
git commit -m "Initial commit - Trading Content Generator"

# Pousser sur GitHub
git push -u origin main
```

Si votre branche s'appelle `master` :
```bash
git push -u origin master
```

### 2. Créer le service sur Render

1. Allez sur [render.com](https://render.com) et connectez-vous
2. **New** → **Web Service**
3. Connectez votre repo GitHub : **Torkor29/CONTENT-GENERATOR**
4. Configurer :
   - **Name** : `trading-content-generator` (ou au choix)
   - **Runtime** : Node
   - **Build Command** : `npm install`
   - **Start Command** : `npm start`
   - **Instance Type** : Free

### 3. Variables d'environnement (obligatoire)

Dans **Environment** → **Add Environment Variable** :

| Variable | Valeur | Obligatoire |
|----------|--------|-------------|
| `GEMINI_API_KEY` | Votre clé Gemini | Oui (pour l'IA) |
| `NODE_ENV` | `production` | Automatique |

Obtenir une clé Gemini : [Google AI Studio](https://aistudio.google.com/apikey)

### 4. Déployer

Cliquez sur **Create Web Service**. Render build et déploie automatiquement.

Votre app sera disponible sur : `https://votre-app.onrender.com`

---

## 📦 Installation locale

```bash
# Cloner
git clone https://github.com/Torkor29/CONTENT-GENERATOR.git
cd CONTENT-GENERATOR

# Installer
npm install

# Configurer
cp .env.example .env
# Éditer .env et ajouter GEMINI_API_KEY

# Lancer
npm start
```

Ouvrir [http://localhost:3000](http://localhost:3000)

---

## 🔧 Configuration

| Variable | Description | Où la configurer |
|----------|-------------|------------------|
| `GEMINI_API_KEY` | Clé API Google Gemini | Render Dashboard / .env |
| `GROQ_API_KEY` | Alternative Groq (gratuit) | Render Dashboard / .env |
| `OPENAI_API_KEY` | Alternative OpenAI | Render Dashboard / .env |
| `PORT` | Port (auto sur Render) | .env local uniquement |

---

## 📁 Structure

```
├── server.js           # API + serveur
├── package.json
├── render.yaml         # Blueprint Render
├── .env.example        # Template config
├── data/
│   └── trading-concepts.json
└── public/
    ├── index.html
    ├── css/style.css
    └── js/app.js
```

---

## 📜 Licence

MIT
