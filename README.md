# SafeGeo Morocco 🇲🇦

Application web de démonstration qui aide à trouver rapidement le lieu sûr le plus proche au Maroc en cas de :

- séisme,
- inondation,
- forte pluie.

Le projet fonctionne localement (sans backend) et utilise une **logique IA explicable** (scoring multi-critères) pour recommander un abri selon le type de risque.

## Fonctionnalités

- Sélection du type d'événement (séisme, inondation, forte pluie).
- Position utilisateur (coordonnées GPS ou ville marocaine présélectionnée).
- Recommandation du lieu sûr le plus proche avec score IA.
- Itinéraire textuel simple (direction + axes routiers conseillés).
- Affichage des centres de sécurité marocains sur carte interactive.

## Démarrage

```bash
python3 -m http.server 8080
```

Puis ouvrez : `http://localhost:8080`

## Structure

- `index.html` : interface utilisateur.
- `styles.css` : styles.
- `app.js` : logique IA, calcul de distance, affichage carte.
- `data/morocco_safe_points.json` : données d'abris et centres de sécurité marocains.

## Limites

- L’itinéraire est une estimation locale pour démonstration.
- En production, connecter une API de cartographie (ex. OpenStreetMap routing) et des flux météo/sismiques en temps réel.
