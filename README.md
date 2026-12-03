# Studio de création

Atelier local pour préparer une semaine de scripts TikTok, des posts et un article X à partir de l’actualité ou de notes d’atelier, des extraits courts depuis une transcription, et un storyboard motion design finance (lecture 9:16 dans le navigateur).

Un brouillon peut être envoyé vers un salon Discord via un webhook.

Le studio ne crée pas de comptes, ne publie pas sur TikTok ou X, et ne découpe pas le fichier vidéo : il travaille sur le texte que tu colles. Les avatars et publicités restent à produire dans tes outils, sur les comptes que tu possèdes, avec une mention lorsque l’image est générée.

```bash
npm install
cp .env.example .env
npm start
```

Ouvre `http://localhost:3000`.

`DISCORD_WEBHOOK_URL` est optionnel. Tu peux aussi coller le webhook dans l’onglet Discord. L’URL doit viser `discord.com` ou `discordapp.com`.
