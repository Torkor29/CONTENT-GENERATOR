# Déploiement sur Render - Guide rapide

## Étape 1 : Pousser sur GitHub

Dans le dossier du projet :

```bash
git init
git add .
git commit -m "Initial commit - Trading Content Generator"
git branch -M main
git remote add origin https://github.com/Torkor29/CONTENT-GENERATOR.git
git push -u origin main
```

> ⚠️ Le fichier `.env` n'est **pas** envoyé (dans .gitignore). Vous configurerez les clés directement sur Render.

## Étape 2 : Créer le service Render

1. [render.com](https://render.com) → **New** → **Web Service**
2. Connecter le repo **Torkor29/CONTENT-GENERATOR**
3. Renseigner :
   - **Build Command** : `npm install`
   - **Start Command** : `npm start`
   - **Instance** : Free

## Étape 3 : Variables d'environnement

Dans Render : **Environment** → **Add Environment Variable**

| Clé | Valeur |
|-----|--------|
| `GEMINI_API_KEY` | Votre clé (obtenir sur [aistudio.google.com/apikey](https://aistudio.google.com/apikey)) |

## Étape 4 : Déployer

Cliquer sur **Create Web Service**. L'app sera en ligne sous `https://xxx.onrender.com`.
