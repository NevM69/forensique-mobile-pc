# Forensique Lab

Application web en français qui sépare la **forensique mobile** et la **forensique PC** : conduite à tenir selon l'état de l'appareil, checklists de saisie, niveaux d'acquisition, ordre de volatilité, artefacts, outils, comparaison et registre d'entraînement avec empreinte SHA-256.

## Lancer

Aucune installation ni dépendance.

```bash
python3 -m http.server 8000
# puis http://localhost:8000
```

Compatible GitHub Pages (Settings > Pages > branche `main`, dossier racine).

## Confidentialité

Aucun appel réseau (CSP `connect-src 'none'`). Les fichiers sont empreintés localement ; checklists et registre restent dans le `localStorage` du navigateur.

## Fiabilité des contenus

| Note | Signification |
|------|---------------|
| A | Norme ou publication officielle (NIST SP 800-101r1, SP 800-86, RFC 3227) |
| B | Éditeur ou laboratoire reconnu |
| C | Non vérifié indépendamment |

Le contenu de départ vient d'une réponse d'un assistant IA, puis a été partiellement recoupé. Corrections notables : la classification NIST compte cinq niveaux (« système de fichiers » n'en est pas un), et Amcache/Shimcache ne prouvent pas à eux seuls une exécution.

## Limites

Support pédagogique, sans valeur probante. N'examinez que des appareils avec autorisation écrite ou mandat.
