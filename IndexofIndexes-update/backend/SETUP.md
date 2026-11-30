# Brancher la Google Sheet (10 minutes)

La Google Sheet « Index of Indexes, placements » contient tous les placements :
les tiens (colonne `source` = curator) et ceux des visiteurs (`source` = community).
Une fois branchée, le site lit uniquement la Sheet. L'Excel ne sert plus que de secours.

## 1. Le script
1. Ouvre la Sheet. Menu **Extensions > Apps Script**.
2. Efface tout le code, colle le contenu de `apps-script.gs`. Clique sur l'icône disquette.

## 2. Le déploiement
1. En haut à droite : **Déployer > Nouveau déploiement**.
2. Roue dentée à côté de « Sélectionner le type » > **Application Web**.
3. Exécuter en tant que : **Moi**. Qui a accès : **Tout le monde**.
4. **Déployer**. Google demande une autorisation : choisis ton compte, puis
   « Paramètres avancés » > « Accéder à … (non sécurisé) » > Autoriser.
   (C'est normal : c'est ton propre script, Google ne l'a juste pas vérifié.)
5. Copie l'**URL de l'application Web** (elle finit par `/exec`).

## 3. Vérifier
Colle l'URL dans ton navigateur. Tu dois voir du texte qui commence par `{"ok":true,"rows":[`.

## 4. Le site
Dans `script/community.js`, colle l'URL :
`export const ENDPOINT = 'https://script.google.com/macros/s/…/exec';`
Commit, push. C'est en ligne : n'importe qui peut planter un site depuis son ordi ou son téléphone.

## Au quotidien
- **Modifier tes placements :** directement dans la Sheet. Scores de -1 à 1.
- **Retirer une ligne du site :** tape `x` dans la colonne `hidden`.
- **Ajouter ton propre site avec une image locale :** nouvelle ligne, `source` = curator,
  et le nom du fichier de `assets/images/` dans `cover_filename`.
- **Si tu modifies le script :** Déployer > Gérer les déploiements > crayon >
  Version : **Nouvelle version** > Déployer. L'URL reste la même.
