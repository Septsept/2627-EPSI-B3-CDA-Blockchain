# TraceLot – Jalons

Plan de travail du 25 novembre au 14 décembre 2026 (remise : lundi 14 décembre). Chaque tâche cite les exigences du cahier des charges (EF, ENF, RG).

## Principe

Le projet est réalisé seul, directement sur la branche `main`. Le travail est découpé par **couche technique**, dans un ordre qui limite les retours en arrière :

1. l'interface du contrat est figée dès le **Jalon 0** (fonctions, événements, erreurs) ;
2. le contrat, puis ses tests, sont écrits à partir de cette interface ;
3. le front est construit en deux temps : la lecture (sans wallet), puis l'écriture (avec MetaMask) ;
4. l'intégration et la documentation viennent en dernier.

Les bonus (EF09, EF14, EF15) ne sont faits que si le reste est terminé.

## Vue d'ensemble

| Jalon | Dates | Objectif | Étape 1 | Étape 2 |
| --- | --- | --- | --- | --- |
| J0 – Cadrage | 25–27 nov | Interface du contrat figée, dépôt prêt | Dépôt et choix techniques | Interface et squelette du contrat |
| J1 – Cœur du contrat | 28 nov – 2 déc | Contrat complet et testé | Contrat Solidity | Tests automatisés |
| J2 – Déploiement et front | 3–7 déc | Contrat déployable, front connecté | Déploiement + consultation | Wallet + déclaration |
| J3 – Intégration | 8–10 déc | Tout fonctionne de bout en bout | Scénario complet et corrections | Relectures et vérifications |
| J4 – Finalisation | 11–13 déc | Livrables complets, rendu poussé | README et note d'architecture | Test à blanc et rendu |

## J0 – Cadrage (25–27 novembre) · \~2 h

Il conditionne tout le reste.

### Étape 1 : dépôt et choix techniques

- [x] Forker le dépôt de départ
- [x] Mettre son nom dans le README
- [x] Choisir le front et la bibliothèque : React (Vite) + ethers.js v6
- [x] Travail directement sur `main`, commits réguliers, aucun secret commité : `.env` ajouté au `.gitignore` (ENF-04)

### Étape 2 : interface et squelette du contrat

- [x] Rédiger `docs/interface.md` : états (Créé, En transit, Livré), fonctions, événements, erreurs personnalisées (un cas de refus = une erreur : rôle manquant, lot inconnu, lot existant, étape hors ordre), lecture d'un lot (EF01–EF08)
- [x] Pousser un **squelette de contrat qui compile** (signatures vides), pour que l'ABI existe pour les tests et le front

**Point de contrôle :** l'interface est écrite et le squelette compile.

## J1 – Cœur du contrat et tests (28 novembre – 2 décembre)

### Étape 1 : smart contract (`contracts/`)

- [x] Gestion des rôles avec AccessControl d'OpenZeppelin : attribuer et retirer un rôle, administrateur = déployeur (EF01, EF02, RG-05, RG-06)
- [x] Création d'un lot : référence unique, état Créé, acteur et date du bloc enregistrés (EF03, RG-01, RG-07)
- [x] Prise en charge (Créé → En transit) et réception (En transit → Livré) avec ordre strict (EF04, EF05, RG-02, RG-04)
- [x] Immuabilité : aucune fonction de modification ou suppression d'étape (RG-03)
- [x] Lecture gratuite de l'état et des acteurs/dates de chaque étape (EF06, RG-08)
- [x] Un événement par étape : référence, acteur, nouvel état (EF07)
- [x] Erreurs personnalisées, une par cas de refus (EF08)
- [x] Contrôles de sécurité : `msg.sender` (jamais `tx.origin`), ordre vérifier → modifier → interagir, aucune boucle non bornée, stockage minimal, aucun avertissement à la compilation (ENF-01, 02, 03, 06, 07, 08, RG-09)

### Étape 2 : tests automatisés (`test/`)

Écrits à partir de `docs/interface.md`.

- [x] Mettre en place la structure des tests Hardhat (Mocha/Chai) et les fixtures de déploiement (ENF-05)
- [x] Tests des rôles : attribution par l'administrateur, refus pour toute autre adresse, retrait, cumul de rôles (EF01, EF02, RG-06)
- [x] Tests de création : succès, référence déjà existante, rôle manquant (EF03, EF08, RG-01)
- [x] Tests des étapes : parcours complet Créé → En transit → Livré, étape hors ordre, lot inconnu, mauvais rôle (EF04, EF05, EF08, RG-02, RG-04)
- [x] Tests de lecture et d'événements : contenu retourné et événement émis à chaque étape (EF06, EF07)
- [x] Vérifier que **chaque fonction et chaque cas de refus** a au moins un test : matrice dans `docs/couverture-tests.md`

**Point de contrôle (2 déc) :** le contrat est complet et tous les tests sont au vert (35 tests).

## J2 – Déploiement et front (3–7 décembre)

### Étape 1 : déploiement et consultation (lecture)

- [x] Script de déploiement sur réseau local Hardhat (Ignition), avec l'adresse du contrat exportée vers le front (`front/src/contrat.json`)
- [ ] Option : déploiement sur Sepolia, avec les secrets hors du dépôt (ENF-04) — prévu (`npm run deploy:sepolia`, keystore Hardhat) mais non réalisé
- [x] Squelette du front : structure du projet, fichier de config (adresse + ABI), lecture seule du contrat via ethers.js, sans wallet (RG-08)
- [x] Page de consultation : recherche d'un lot par référence, affichage de l'état courant et de l'historique avec acteur et date de chaque étape (EF12)
- [x] Gestion des erreurs de lecture : lot inconnu, réseau injoignable (EF13, partie lecture)
- [x] *Bonus :* mise à jour en direct de la liste via les événements (EF14)

### Étape 2 : wallet et déclaration d'étapes (écriture)

- [x] Connexion MetaMask : affichage de l'adresse connectée et de son rôle (EF10)
- [x] Formulaire de déclaration adapté au rôle : créer un lot, prendre en charge, réceptionner (EF11)
- [x] Affichage du hash de transaction et du numéro de bloc après confirmation (EF11)
- [x] Suivi de la transaction : en attente, confirmée, refusée (ENF-09)
- [x] Messages d'erreur clairs pour chaque erreur du contrat et pour une signature refusée dans le wallet (EF13, partie écriture)
- [ ] *Bonus :* dépôt d'un document, calcul de son empreinte dans le navigateur et envoi à la création (EF09, EF15) — non réalisé, il demanderait de modifier le contrat

Les composants de lecture sont dans `front/src/views/`, ceux d'écriture dans `front/src/actions/`.

**Point de contrôle (7 déc) :** on peut lire un lot depuis la page, et déclarer une étape avec le wallet sur le réseau local.

## J3 – Intégration de bout en bout (8–10 décembre)

### Étape 1 : scénario complet et corrections

- [x] Dérouler le scénario complet côté écriture avec 3 comptes (producteur, transporteur, distributeur) et noter les bugs
- [x] Tester la consultation : lot inconnu, historique complet, accès sans wallet
- [x] Corriger les bugs trouvés

### Étape 2 : relectures et vérifications

- [x] Relire le contrat contre la grille Sécurité : msg.sender, ordre, boucles, secrets absents du dépôt
- [x] Vérifier le front contre la grille Intégration : EF-10 à EF-13, ENF-09
- [x] Relancer tous les tests, compilation sans avertissement (ENF-05, ENF-06)

**Point de contrôle (10 déc) :** scénario complet validé, aucun test en échec.

## J4 – Finalisation et rendu (11–13 décembre)

On garde le 14 comme marge de sécurité : tout doit être poussé avant, pas le matin de la remise.

### Étape 1 : documentation

- [x] **README** complet : prérequis, installation, lancement du réseau, déploiement, lancement des tests et de l'application, nom du membre (ENF-10)
- [x] **Note d'architecture** (`docs/note-architecture.md`) : pourquoi une blockchain, modèle retenu (consortium), ce qui est sur et hors chaîne, au moins trois limites (analyse critique)
- [x] Relire les deux livrables

### Étape 2 : test à blanc et rendu

- [x] Test à blanc : cloner le dépôt dans un dossier vide et suivre uniquement le README (ENF-10)
- [x] Nettoyer le code (ENF-06)
- [x] Vérifier que tout est poussé sur le fork et que `main` est à jour

## Charge estimée

| Jalon | Étape 1 | Étape 2 |
| --- | --- | --- |
| J0 – Cadrage | Dépôt et choix techniques (\~1 h) | Interface et squelette (\~1 h) |
| J1 – Cœur du contrat | Contrat complet (\~10 h) | Tests complets (\~8 h) |
| J2 – Déploiement et front | Script + consultation (\~7 h) | Wallet + déclaration (\~9 h) |
| J3 – Intégration | Scénario et corrections (\~2 h) | Relectures (\~1 h) |
| J4 – Finalisation | README + note d'architecture (\~6 h) | Test à blanc et rendu (\~1 h) |
| **Total approximatif** | | **\~46 h** |

En cas de retard, les bonus servent de variable d'ajustement : on les abandonne sans pénalité.

## Points de contrôle

- 27 nov : fin du J0, interface validée
- 2 déc : contrat + tests au vert
- 7 déc : front connecté au contrat
- 10 déc : scénario complet validé
- 13 déc : vérification finale du dépôt

## Risques à surveiller

- **Interface qui change en cours de route** : toute modification passe d'abord par `docs/interface.md`, puis par le contrat, les tests et le front.
- **Travail non poussé** : commits réguliers sur `main`, qui comptent aussi dans la note Qualité.
- **Dépendance des tests au contrat** : les tests partent de l'interface figée, puis sont complétés au fil du contrat.
- **Secrets** : clé privée ou `.env` commité par erreur. `.env` est dans le `.gitignore` dès le J0 (ENF-04).
