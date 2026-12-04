# Traversée sous la Manche — mode hors connexion et ludique

Couche indépendante qui se pose sur n'importe quel site, sans modifier son code.

## Fichiers
| Fichier | Rôle |
|---|---|
| `traversee.js` | Toute l'expérience (Shadow DOM, aucun impact sur le CSS/DOM du site) |
| `sw.js` | Service Worker : met le site et la Traversée en cache pour le hors connexion |
| `manifest.webmanifest`, `icon.svg` | Installation en application (PWA) |
| `index.html` | Page de démonstration (le « site original ») |

## Intégration au projet principal (3 étapes)
1. Copier `traversee.js`, `sw.js`, `manifest.webmanifest` et `icon.svg` à la racine du site.
2. Avant `</body>` : `<script src="traversee.js" data-sw="sw.js"></script>`
3. Dans `sw.js`, ajouter à `CORE` les pages et fichiers essentiels du projet (CSS, JS, images) pour qu'ils restent disponibles hors connexion.

Le site doit être servi en **https** (ou `localhost`) pour que le Service Worker fonctionne.

## Événements de la traversée
| Événement | Réaction |
|---|---|
| Coupure réseau | Le mode Traversée s'active tout seul, en mode intégré : le site reste utilisable |
| Connexion faible | Message « mode dégradé » ; le cache répond immédiatement |
| Passage dans le tunnel | Mode sombre sur tout le site |
| Remous (entrée et sortie du tunnel) | L'écran tremble légèrement, vague en bas de l'écran |
| Contrôle britannique | L'interface passe en anglais |
| Retour côté français | Retour au français |
| Pause en famille | Proposition d'activité hors connexion : quiz, éclate-bulles, objets cachés, défi bilingue, Mafia, Sur ton front !, Qui de nous ? |

## Traduire le site lui-même
Ajouter `data-tr-en="Texte anglais"` sur un élément : il passe en anglais côté britannique et retrouve son texte d'origine ensuite.
Pour une traduction plus complète, écouter les événements :
```js
window.addEventListener('traversee', e => {
  if (e.detail.type === 'lang') monApp.setLangue(e.detail.lang); // 'fr' | 'en'
});
```
Types : `start`, `tunnel-in`, `remous`, `border`, `family-break`, `tunnel-out`, `arrival`, `offline`, `online`, `degraded`, `lang`, `mode`.

## API
`UnderwaterLayer.open()` (immersif) · `openCompact()` (intégré) · `start()` · `close()` · `mode()`

## Démo devant le jury
- La traversée dure 35 minutes, comme le vrai trajet.
- Pour une démonstration rapide (30 s), ajouter `?demo` à l'adresse : `index.html?demo`.
- Pour tester le hors connexion : DevTools → Network → Offline.

## Jeux « Tous ensemble »
- **Mafia des profondeurs** : jeu de rôles à faire tourner (4 à 12 joueurs).
- **Sur ton front !** : téléphone sur le front, on devine le mot. Inclinaison du téléphone (capteur de mouvement) ou toucher gauche/droite. Sur iPhone, l'autorisation du capteur est demandée au lancement (https requis).
- **Qui de nous ?** : une question, tout le monde pointe, la personne la plus désignée gagne la manche.
Les noms des joueurs sont partagés entre Mafia et Qui de nous.

## Mode « Trajet réel · GPS »
Sur téléphone (https obligatoire, l'utilisateur autorise la localisation) :
1. **Au terminal** (Coquelles ou Folkestone, rayon de 6 km) : le GPS détecte le côté et choisit la langue.
2. **Perte du signal GPS près d'un terminal (25 s)** = entrée dans le tunnel → la traversée démarre toute seule (35 min).
3. **Dans le tunnel** : progression estimée au temps écoulé (pas de GPS sous la mer).
4. **Signal retrouvé de l'autre côté** = arrivée, et la langue s'adapte à la position réelle.

La position ne quitte jamais l'appareil. Coordonnées des terminaux approximatives (constante `TERM` dans `traversee.js`).

### Démo devant le jury (sans voyager)
- Chrome DevTools → ⋮ → More tools → **Sensors** → Location : choisir une position près de Coquelles (50.93, 1.815), puis « Location unavailable » (perte du signal), puis Folkestone (51.094, 1.14).
- Ou dans la console : `UnderwaterLayer.simulateGps(50.93, 1.815)`, puis `UnderwaterLayer.simulateGpsLoss()`, puis `UnderwaterLayer.simulateGps(51.094, 1.14)`.

## Chronologie (temps réel, 35 min quai à quai)
Source : LeShuttle — 35 min de quai à quai, 58,4 km parcourus (50 km de tunnel), 140 km/h maximum dans le tunnel.
| Minute | Événement |
|---|---|
| 0 | Départ du quai |
| ≈ 6,5 | Entrée du tunnel : remous (écran qui tremble) + mode sombre |
| ≈ 17,5 | Frontière : contrôle britannique → anglais (ou retour au français) |
| ≈ 19 | Proposition « Pause en famille » |
| ≈ 27,5 | Remous à la sortie du tunnel |
| ≈ 28,5 | Sortie du tunnel : retour au mode clair |
| 35 | Arrivée au quai |
Les minutes d'entrée et de sortie sont des estimations (constantes `T_IN` / `T_OUT` dans `traversee.js`).
