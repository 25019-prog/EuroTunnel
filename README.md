<div align="center">
  <img src="icon.svg" width="88" alt="Logo Traversée sous la Manche">
  <h1>Traversée sous la Manche</h1>
  <p><strong>Quand le train plonge sous la mer, le site continue de vivre.</strong></p>
  <p>
    Un mode hors connexion, bilingue et familial pour les 35 minutes du Shuttle,<br>
    qui se pose sur n'importe quel site sans en modifier une ligne.
  </p>
  <p>
    <a href="https://eurotunnelfdefis-production.up.railway.app"><strong>▶ Ouvrir le site (SurfWatch + Traversée)</strong></a>
    &nbsp;·&nbsp;
    <a href="docs/record.mp4"><strong>🎬 Vidéo de démonstration</strong></a>
    &nbsp;·&nbsp;
    <a href="https://github.com/25019-prog/EuroTunnel"><strong>💻 Dépôt GitHub</strong></a>
  </p>
  <p><sub>Nuit de l'Info 2026 · Défi « Traversée sous la Manche » · Équipe NightShift</sub></p>
</div>

---

## Sommaire

- [Liens](#liens)
- [La démo en 42 secondes](#la-démo-en-42-secondes)
- [Le problème, notre réponse](#le-problème-notre-réponse)
- [Intégrée à SurfWatch en une ligne](#intégrée-à-surfwatch-en-une-ligne)
- [Le trajet, minute par minute](#le-trajet-minute-par-minute)
- [Le mode Famille](#le-mode-famille)
- [Quand la connexion coupe](#quand-la-connexion-coupe)
- [Le GPS : suivre le vrai trajet](#le-gps--suivre-le-vrai-trajet)
- [Ergonomie et accessibilité](#ergonomie-et-accessibilité)
- [Réponse au cahier des charges](#réponse-au-cahier-des-charges)
- [Architecture](#architecture)
- [Pour les développeurs](#pour-les-développeurs)

---

## Liens

| Ressource | Adresse |
|---|---|
| Site réalisé pendant la Nuit de l'Info | <https://eurotunnelfdefis-production.up.railway.app> |
| Dépôt GitHub | <https://github.com/25019-prog/EuroTunnel> |
| Vidéo de démonstration | [`docs/record.mp4`](docs/record.mp4) (42 s) |

---

## La démo en 42 secondes

▶ **[Regarder la vidéo de démonstration](docs/record.mp4)**

La vidéo montre la Traversée **branchée sur SurfWatch**, notre projet principal de la Nuit de l'Info :

| Temps | Ce qui se passe |
|:---:|---|
| 0:00 | SurfWatch fonctionne normalement. On coupe le Wi-Fi. |
| 0:02 | La Traversée s'active **toute seule** : « Connexion perdue » et « Entrée dans le tunnel ». Une barre compacte apparaît en bas, **SurfWatch reste utilisable**. |
| 0:05 | Bouton **Immersion** : l'eau monte et recouvre la page. |
| 0:08 | Le monde sous-marin : le train à 19 %, 47 km restants, état « Hors ligne · tout reste disponible ». |
| 0:33 | Le Wi-Fi revient : « Connexion rétablie », état « En ligne ». |
| 0:36 | **Quitter** : l'eau redescend. |
| 0:39 | **SurfWatch réapparaît exactement comme avant.** |

---

## Le problème, notre réponse

> **Le problème**
> Le Shuttle relie Coquelles à Folkestone en 35 minutes, dont une vingtaine sous la mer. Là-dessous, la connexion coupe ou se dégrade : les pages ne chargent plus, les familles s'ennuient, l'application devient inutile.

> **Notre réponse**
> Une couche qui se pose sur le site existant. Elle garde tout en cache, s'active seule quand le réseau tombe, suit le trajet minute par minute, change de langue à la frontière et propose des jeux qui n'ont besoin d'aucun réseau.

---

## Intégrée à SurfWatch en une ligne

**[SurfWatch](https://eurotunnelfdefis-production.up.railway.app)** aide les surfeurs à choisir leur spot (vagues, vent, marée, indicateur de qualité de l'eau) et à garder un journal de leurs sessions. Il a été réalisé pour le défi Surfrider Foundation Europe.

Pour lui ajouter la Traversée, une seule ligne suffit :

```html
<script src="traversee.js" data-sw="sw.js"></script>
```

La Traversée vit dans un **Shadow DOM** : elle n'hérite d'aucun style de SurfWatch et n'en modifie aucun. Quand on la quitte, la page est rendue telle quelle.

**Essayez-le :** ouvrez <https://eurotunnelfdefis-production.up.railway.app>, coupez le Wi-Fi, et la Traversée prend le relais.

---

## Le trajet, minute par minute

| Minute | Événement | Réaction de l'interface |
|:---:|---|---|
| 0 | Départ du quai | Le train démarre sur la voie de progression |
| ≈ 6,5 | **Entrée du tunnel** | Remous : l'écran tremble légèrement · mode sombre |
| ≈ 17,5 | **Contrôle britannique** | L'interface passe en anglais |
| ≈ 19 | **Pause en famille** | Une activité hors connexion est proposée |
| ≈ 27,5 | **Remous de sortie** | L'écran tremble à nouveau |
| ≈ 28,5 | **Sortie du tunnel** | Retour au mode clair |
| 35 | Arrivée | Message d'arrivée |

Au retour, tout se déroule dans l'autre sens et la frontière remet l'interface **en français**.

<sub>Durées officielles de LeShuttle : 35 min de quai à quai, 58,4 km, 140 km/h maximum dans le tunnel. Les minutes d'entrée et de sortie du tunnel sont des estimations.</sub>

La traversée démarre de trois façons :

- avec le bouton **Passer en mode tunnel** ;
- **toute seule** quand la connexion coupe (c'est ce que montre la vidéo) ;
- **toute seule** quand le GPS perd le signal près d'un terminal.

---

## Le mode Famille

Sept jeux, accessibles dès l'ouverture, **sans réseau**. Les scores et les noms des joueurs restent sur l'appareil.

### Tous ensemble, sur un seul téléphone

| Jeu | Joueurs | Principe |
|---|:---:|---|
| **Mafia des profondeurs** | 4 à 12 | Les requins mafieux se cachent parmi les plongeurs : nuits, votes, médecin et détective. |
| **Sur ton front !** | 2 + | Le téléphone sur le front, on devine le mot grâce aux indices des autres, et on **incline** le téléphone pour valider. |
| **Qui de nous ?** | 3 + | « Qui de nous va s'endormir en premier ? » Tout le monde pointe, le plus désigné gagne un titre. |

### Seul ou à deux

| Jeu | Principe |
|---|---|
| **Quiz de la Manche** | Huit questions sur le tunnel et la mer. |
| **Éclate-bulles** | Trente secondes de bulles et de perles, en évitant les méduses. |
| **Objets cachés** | Huit objets à retrouver parmi vingt, dans un fond marin encombré. |
| **Défi bilingue** | Traduire les mots de la mer, du français vers l'anglais et inversement. |

---

## Quand la connexion coupe

1. **Tout est déjà sur l'appareil.** Un Service Worker met le site et la Traversée en cache (*cache d'abord*, mise à jour en arrière-plan). Même avec une connexion très faible, la page répond tout de suite, et elle se recharge hors ligne.
2. **Détection automatique** d'une coupure, d'une connexion très lente (2G, économiseur de données) ou de la perte du signal GPS près d'un terminal.
3. **Bascule sans intervention.** La Traversée s'active seule en mode intégré, avec un message clair : « Connexion perdue : le site et les jeux restent disponibles hors connexion », ou « Connexion faible · mode dégradé ».
4. **Retour à la normale annoncé** : « Connexion rétablie · Vous êtes de nouveau en ligne ».

Aucune ressource externe : ni police, ni image, ni bibliothèque à télécharger. Toutes les illustrations sont dessinées en SVG dans le code.

---

## Le GPS : suivre le vrai trajet

Sous la mer, aucun satellite ne passe. Nous avons fait de cette contrainte un signal.

1. **Au terminal** (Coquelles ou Folkestone, dans un rayon de 6 km), le GPS reconnaît le côté et choisit la langue.
2. **Le signal disparaît pendant 25 s près d'un terminal** : c'est l'entrée du tunnel, et la traversée démarre.
3. **Sous la mer**, la progression est estimée au temps écoulé.
4. **Le signal revient de l'autre côté** : l'arrivée est annoncée et la langue suit la position réelle.

La position ne quitte jamais l'appareil.

---

## Ergonomie et accessibilité

### Ergonomie

- Le site n'est **jamais remplacé** : « Continuer sur le site » réduit la Traversée à une barre compacte.
- **Un seul geste** pour démarrer ; le reste se déclenche tout seul.
- Une **voie de progression** : le train, le pourcentage, les kilomètres restants, les portails du tunnel, la frontière.
- **Un message par changement d'état**, certains avec une action directe (« Jeux en famille », « Plus tard »).
- **Langue automatique, jamais imposée** : les boutons FR / EN restent visibles.
- **Pensé pour le téléphone** : grandes zones tactiles, mot à l'horizontale dans *Sur ton front !*.

### Accessibilité

- Animations et secousses **désactivées** si l'appareil demande moins de mouvement (`prefers-reduced-motion`).
- Notifications **annoncées aux lecteurs d'écran** (`aria-live`), vraie barre de progression (`role="progressbar"`).
- De **vrais boutons** partout, avec `aria-label` et `aria-pressed`.
- **Clavier** : focus visible, <kbd>Échap</kbd> pour revenir ou quitter.
- **Secousses légères et courtes**, texte clair sur fond sombre contrasté.
- **Alternative au capteur** : un simple toucher remplace l'inclinaison.

> [!NOTE]
> Limite connue : *Objets cachés* ne se joue pas encore au clavier seul.

---

## Réponse au cahier des charges

| Demandé par le défi | Notre réponse |
|---|---|
| Remous : l'écran tremble légèrement | Secousses légères à l'entrée et à la sortie du tunnel, vague en bas de l'écran |
| Tunnel : passage en mode sombre | Monde sous-marin assombri ; en mode intégré, le site lui-même passe en sombre |
| Contrôle britannique : interface en anglais | Bascule automatique à la frontière, textes du site compris (`data-tr-en`) |
| Retour côté français : retour au français | Même bascule dans l'autre sens |
| Pause en famille : activité hors connexion | Notification « Jouer » et sept jeux sans réseau |
| Hors connexion ou connexion fortement dégradée | Service Worker, détection coupure et 2G, activation automatique |
| Maintien des fonctionnalités essentielles | SurfWatch reste utilisable pendant tout le trajet (voir la vidéo) |
| Messages clairs et compréhension immédiate | Une notification par événement, voie de progression, état du réseau et du GPS |
| Intégration au projet principal | Une ligne de script dans [SurfWatch](https://eurotunnelfdefis-production.up.railway.app), aucune modification de son code |
| Usage familial, bilingue français / anglais | Jeux de 1 à 12 joueurs, interface entièrement bilingue |

---

## Architecture

HTML, CSS et JavaScript natifs. **Aucun framework, aucune dépendance.**

```text
EuroTunnel/
├── index.html               page témoin qui joue le rôle d'un site existant
├── traversee.js             toute l'expérience, en un seul fichier
│   ├── chronologie          minutes d'entrée et de sortie du tunnel, durée du trajet
│   ├── styles               CSS isolé dans le Shadow DOM
│   ├── dessins SVG          poissons, méduses, train, icônes, vagues
│   ├── trajet               progression, étapes, mode sombre, secousses, frontière
│   ├── notifications        un message par événement + événements JavaScript
│   ├── réseau               détection hors ligne et 2G, Service Worker
│   ├── GPS                  terminaux, perte du signal = entrée du tunnel
│   ├── interface            accueil, barre compacte, mode Famille
│   ├── jeux                 les sept jeux
│   └── modes                immersif, intégré, fermeture, API publique
├── sw.js                    Service Worker : cache d'abord, mise à jour en arrière-plan
├── manifest.webmanifest     application installable (PWA)
├── icon.svg                 logo
└── docs/
    └── record.mp4           vidéo de démonstration (intégration dans SurfWatch)
```

### Comment la couche reste invisible pour le site hôte

| Besoin | Solution |
|---|---|
| Ne jamais casser le style du site | Shadow DOM : styles isolés dans les deux sens |
| Assombrir le site dans le tunnel | Un calque `backdrop-filter` inverse les couleurs, sans toucher au site |
| Faire trembler le site | Web Animations API, sans modifier le style des éléments |
| Traduire les textes du site | `data-tr-en="…"` : le texte d'origine est restauré au retour |
| Laisser le site réagir | Événements JavaScript `traversee` |

---

## Pour les développeurs

### Intégrer la Traversée

1. Copier `traversee.js`, `sw.js`, `manifest.webmanifest` et `icon.svg` à la racine du site.
2. Ajouter avant `</body>` :
   ```html
   <script src="traversee.js" data-sw="sw.js"></script>
   ```
3. Dans `sw.js`, ajouter à `CORE` les pages et fichiers essentiels du site (CSS, JS, images).

> [!IMPORTANT]
> Le site doit être servi en **https** ou en `localhost` (obligatoire pour le Service Worker et le GPS).

### Réagir aux événements

```js
window.addEventListener('traversee', e => {
  if (e.detail.type === 'lang') monApp.setLangue(e.detail.lang); // 'fr' | 'en'
});
```

Types d'événements disponibles :

`start` · `tunnel-in` · `remous` · `border` · `family-break` · `tunnel-out` · `arrival` · `offline` · `online` · `degraded` · `lang` · `mode` · `gps`

### API

| Fonction | Rôle |
|---|---|
| `UnderwaterLayer.open()` | Ouvre la Traversée en mode immersif |
| `UnderwaterLayer.openCompact()` | Ouvre la Traversée en mode intégré |
| `UnderwaterLayer.start()` | Démarre la traversée |
| `UnderwaterLayer.close()` | Ferme la Traversée, le site revient tel quel |
| `UnderwaterLayer.mode()` | Renvoie `closed`, `immersive` ou `compact` |
| `UnderwaterLayer.simulateGps(lat, lon)` | Simule une position GPS |
| `UnderwaterLayer.simulateGpsLoss()` | Simule la perte du signal GPS |

### Réglages

Dans `traversee.js` :

- `T_IN` / `T_OUT` : minutes d'entrée et de sortie du tunnel (6,5 et 28,5) ;
- `TERM` : coordonnées des terminaux.

### Lancer en local et tester

```bash
git clone https://github.com/25019-prog/EuroTunnel.git
cd EuroTunnel
npx serve          # ou l'extension Live Server de VS Code
```

| Pour tester | Comment |
|---|---|
| La coupure réseau | Couper le Wi-Fi, ou DevTools → Network → **Offline** |
| Le GPS sans voyager | DevTools → Sensors → Location : Coquelles (`50.93, 1.815`), puis *Location unavailable*, puis Folkestone (`51.094, 1.14`) |

---

<div align="center">
  <p><strong>Bon voyage sous la Manche. 🌊🚆</strong></p>
  <p><a href="https://eurotunnelfdefis-production.up.railway.app">eurotunnelfdefis-production.up.railway.app</a></p>
  <p><strong>NightShift</strong></p>
  <p><sub>Nuit de l'Info 2026 · Défi « Traversée sous la Manche »</sub></p>
</div>
