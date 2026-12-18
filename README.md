# TraceLot

Registre de traçabilité de lots de marchandises sur Ethereum, partagé entre producteurs, transporteurs et distributeurs.

Projet final du module **Développement Blockchain** (BLOE562 · Concepteur développeur d'applications, 3e année).

- Cahier des charges : [docs/cahier-des-charges.md](docs/cahier-des-charges.md)
- Note d'architecture : [docs/note-architecture.md](docs/note-architecture.md)
- Date de remise : **14 décembre 2026**

---

## Équipe et rendu

| Élément                          | Valeur                          |
| -------------------------------- | ------------------------------- |
| Membre                           | ALTOUKHI Humam                  |
| Réseau de déploiement            | Local Hardhat                   |
| Adresse du contrat (si Sepolia)  | non applicable                  |
| Exigences « Pourrait » réalisées | EF-09, EF-14, EF-15             |

## Fonctionnalités

**Smart contract** (`contracts/TraceLot.sol`)

- L'administrateur (compte qui déploie le contrat) attribue et retire les rôles Producteur, Transporteur et Distributeur ; une adresse peut cumuler plusieurs rôles.
- Cycle de vie d'un lot, toujours dans cet ordre : `creerLot` (Producteur, état Créé) → `prendreEnCharge` (Transporteur, état En transit) → `receptionner` (Distributeur, état Livré). L'acteur et la date du bloc de chaque étape sont enregistrés et ne peuvent plus être modifiés.
- `consulter` : lecture gratuite et ouverte à tous de l'état et de l'historique d'un lot.
- `creerLot(refLot, empreinte)` enregistre aussi l'empreinte keccak256 d'un document du lot, par exemple le bon de fabrication (EF-09). Le document reste hors chaîne ; une empreinte nulle signifie « aucun document ».
- Événements `RoleAttribue`, `RoleRetire`, `EtapeDeclaree` ; erreurs personnalisées `NonAutorise`, `RoleManquant`, `LotInconnu`, `LotDejaExistant`, `EtapeHorsOrdre`.

**Application web** (`front/`, React + Vite + ethers.js v6 + MetaMask)

- Connexion du wallet : adresse, réseau et rôles affichés (dont Administrateur).
- Gestion des rôles (visible uniquement pour l'administrateur).
- Consultation d'un lot par sa référence, **sans wallet** : état courant, acteur et date de chaque étape.
- Déclaration de l'étape correspondant au rôle connecté ; suivi de la transaction (en attente de signature, en attente de confirmation, confirmée ou refusée) avec le hash et le numéro de bloc.
- Message clair en français pour chaque erreur du contrat et pour une signature refusée dans MetaMask.
- **Activité en direct** (EF-14) : les nouvelles étapes déclarées s'affichent sans recharger la page, et le lot consulté se met à jour tout seul.
- **Empreinte de document** (EF-15) : à la création, le producteur peut choisir un fichier dont l'empreinte est calculée dans le navigateur ; le fichier n'est jamais envoyé. Lors de la consultation, « Vérifier un document » indique si un fichier correspond à l'empreinte enregistrée.

La référence d'un lot (par exemple `LOT-2026-001`) est saisie en texte, puis encodée en `bytes32` dans le navigateur : 31 octets UTF-8 au maximum. Elle ne doit contenir aucune donnée personnelle (RG-09).

---

## Démarrer

### Prérequis

- [Node.js](https://nodejs.org) 22.13 ou plus récent (`node -v` pour vérifier)
- [Git](https://git-scm.com)
- L'extension [MetaMask](https://metamask.io) dans votre navigateur
- Conseillé : VS Code avec l'extension Solidity de Nomic Foundation (proposée automatiquement à l'ouverture du projet)

### Installer

```bash
git clone https://github.com/humamT/2627-EPSI-B3-CDA-Blockchain.git
cd 2627-EPSI-B3-CDA-Blockchain
npm install
cd front
npm install
cd ..
```

### Compiler et tester le contrat

```bash
npm run build
npm test
```

Les 23 tests couvrent chaque fonction et chaque cas de refus ; ils sont aussi lancés automatiquement à chaque push (GitHub Actions).

---

## Commandes utiles

| Commande | Dossier | Rôle |
| --- | --- | --- |
| `npm run build` | racine | Compile les contrats |
| `npm test` | racine | Lance les tests du contrat |
| `npm run node` | racine | Démarre un réseau local sur `http://127.0.0.1:8545` |
| `npm run deploy:local` | racine | Déploie le contrat sur le réseau local (le réseau doit être démarré) |
| `npm run deploy:sepolia` | racine | Déploie le contrat sur le testnet Sepolia (facultatif, non utilisé pour ce rendu) |
| `npm run dev` | `front/` | Lance l'application web sur `http://localhost:5173` |
| `npm run lint` | `front/` | Analyse le code de l'application |
| `npm run build` | `front/` | Construit l'application pour la production |

---

## Structure du projet

```
contracts/          Smart contract TraceLot
test/               Tests automatisés du contrat
ignition/modules/   Module de déploiement Hardhat Ignition
front/              Application web (React, Vite, ethers.js v6)
docs/               Cahier des charges et note d'architecture
hardhat.config.ts   Configuration Hardhat
```

Dans `front/src/` : `services/traceLot.ts` regroupe la logique blockchain (provider, contrat, encodage des références, décodage des erreurs), `App.tsx` l'interface, `contracts/TraceLot.abi.json` l'ABI du contrat.

---

## Travailler en local

1. Dans un premier terminal, démarrez le réseau local et laissez-le tourner :

```bash
npm run node
```

2. Dans un second terminal, déployez le contrat :

```bash
npm run deploy:local
```

L'adresse du contrat s'affiche à la fin du déploiement. Sur un réseau local neuf, c'est toujours `0x5FbDB2315678afecb367f032d93F642f64180aa3`.

3. Configurez puis lancez l'application web :

```bash
cd front
cp .env.example .env
```

Dans `front/.env`, renseignez `VITE_TRACELOT_CONTRACT_ADDRESS` avec l'adresse du contrat. `VITE_RPC_URL` est facultatif (nœud utilisé pour consulter un lot sans wallet, par défaut `http://127.0.0.1:8545`).

```bash
npm run dev
```

Ouvrez `http://localhost:5173`.

4. Dans MetaMask, ajoutez le réseau local :
   - URL RPC : `http://127.0.0.1:8545`
   - ID de chaîne : `31337`
   - Symbole : `ETH`

5. Importez dans MetaMask les comptes de test affichés par `npm run node` (clé privée). Ces comptes sont publics et ne servent qu'en local : n'y envoyez jamais de vrais fonds. Le compte #0 a déployé le contrat : c'est l'administrateur. Par exemple, attribuez Producteur au compte #1, Transporteur au compte #2 et Distributeur au compte #3.

6. Connectez le site `localhost:5173` à MetaMask et vérifiez que **ce site** utilise le réseau Hardhat Local : le badge en haut de la page doit indiquer `Chain ID : 31337`.

### Scénario de démonstration

1. Compte #0 : attribuer les trois rôles.
2. Compte #1 : saisir `LOT-2026-001`, choisir éventuellement un document (son empreinte s'affiche), puis « Créer ce lot » → état Créé.
3. Compte #2 : consulter le lot, « Prendre en charge » → état En transit.
4. Compte #3 : consulter le lot, « Réceptionner le lot » → état Livré.
5. Sans wallet : consulter `LOT-2026-001` et voir l'acteur et la date de chaque étape ; « Vérifier un document » avec le même fichier (conforme) puis avec un autre (différent).
6. Pendant toute la démonstration, la carte « Activité en direct » affiche chaque nouvelle étape sans recharger la page, y compris dans un autre onglet.

### Dépannage

| Symptôme | Cause et solution |
| --- | --- |
| Badge `Chain ID : 1` et « Réseau incorrect » | MetaMask attribue un réseau à chaque site. Dans MetaMask, cliquez sur l'icône de réseau à côté de `localhost:5173` et choisissez Hardhat Local. |
| « Contrat introuvable à cette adresse sur ce réseau » | Le réseau local a été redémarré : la chaîne repart de zéro. Redéployez avec `npm run deploy:local -- --reset`. |
| « Nonce MetaMask désynchronisé » | MetaMask garde l'historique d'une ancienne chaîne. Pour chaque compte : Paramètres, Avancé, « Effacer les données de l'onglet Activité ». |

---

## Déployer sur Sepolia (facultatif)

Ce rendu utilise le réseau local. Pour Sepolia, les secrets sont stockés dans le gestionnaire chiffré de Hardhat, jamais dans le code :

```bash
npx hardhat keystore set SEPOLIA_RPC_URL
npx hardhat keystore set SEPOLIA_PRIVATE_KEY
npm run deploy:sepolia
```

Il faut alors renseigner `VITE_RPC_URL` avec une URL RPC Sepolia et adapter le réseau attendu par l'application (Chain ID 31337 dans `front/src/services/traceLot.ts`). Ne publiez jamais une clé privée ni une phrase de récupération dans le dépôt (exigence ENF-04) : les fichiers `.env` sont exclus par `.gitignore`.
