# Application web

Ce dossier accueille l'application web de TraceLot.

La technologie est libre (HTML et JavaScript, Vite, React ou équivalent), à condition d'utiliser **ethers.js v6** et **MetaMask** (cahier des charges, section 9.1).

## Fonctionnalités attendues

Voir le cahier des charges, section 6.2 (exigences EF-10 à EF-15).

## Connexion au contrat

L'application a besoin de deux informations sur le contrat déployé :

- **son adresse**, affichée à la fin du déploiement (`npm run deploy:local`) ;
- **son ABI**, à copier depuis le champ `abi` du fichier `artifacts/contracts/TraceLot.sol/TraceLot.json`, généré par `npm run build`.

## Lancement

Prérequis : le réseau local tourne (`npm run node`) et le contrat est déployé (`npm run deploy:local`), depuis la racine du dépôt.

```bash
cd front
npm install
cp .env.example .env   # puis renseigner VITE_TRACELOT_CONTRACT_ADDRESS
npm run dev            # http://localhost:5173
```

| Variable | Rôle |
| --- | --- |
| `VITE_TRACELOT_CONTRACT_ADDRESS` | Adresse du contrat déployé (obligatoire) |
| `VITE_RPC_URL` | Nœud utilisé pour consulter un lot sans wallet (facultatif, par défaut `http://127.0.0.1:8545`) |

Dans MetaMask, le site `localhost:5173` doit être connecté au réseau Hardhat Local (Chain ID 31337). Après un redémarrage du réseau local, redéployez le contrat (`npm run deploy:local -- --reset`) et effacez les données de l'onglet Activité de chaque compte (Paramètres, Avancé).

Autres commandes : `npm run lint` (analyse du code) et `npm run build` (build de production dans `dist/`).

L'ABI utilisée se trouve dans `src/contracts/TraceLot.abi.json`.
