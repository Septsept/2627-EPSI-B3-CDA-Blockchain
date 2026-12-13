# TraceLot

Registre de traçabilité de lots de marchandises sur Ethereum, partagé entre producteurs, transporteurs et distributeurs.

Projet final du module **Développement Blockchain** (BLOE562 · Concepteur développeur d'applications, 3e année).

- Cahier des charges : [docs/cahier-des-charges.md](docs/cahier-des-charges.md)
- Modèle de note d'architecture : [docs/note-architecture.md](docs/note-architecture.md)
- Interface du contrat : [docs/interface.md](docs/interface.md)
- Application web : React (Vite) + ethers.js v6 + MetaMask, dans [front/](front/)
- Date de remise : **14 décembre 2026**

---

## Équipe et rendu

> Section à compléter par l'apprenant ou le binôme.

| Élément | Valeur |
| --- | --- |
| Membre 1 | Geffroy Thomas |
| Réseau de déploiement | Hardhat |
| Adresse du contrat (si Sepolia) | [0x...] |
| Exigences « Pourrait » réalisées | [EF-09, EF-14, EF-15 ou aucune] |

---

## Démarrer

### Prérequis

- [Node.js](https://nodejs.org) 22.13 ou plus récent (`node -v` pour vérifier)
- [Git](https://git-scm.com)
- L'extension [MetaMask](https://metamask.io) dans votre navigateur
- Conseillé : VS Code avec l'extension Solidity de Nomic Foundation (proposée automatiquement à l'ouverture du projet)

### Récupérer le projet

1. Cliquez sur **Fork** en haut de cette page pour créer votre copie du dépôt. En binôme, un seul membre crée le fork et ajoute l'autre comme collaborateur (Settings, Collaborators).
2. Clonez **votre fork** :

```bash
git clone https://github.com/<votre-compte>/2627-EPSI-B3-CDA-Blockchain.git
cd 2627-EPSI-B3-CDA-Blockchain
npm install
```

3. Vérifiez que tout fonctionne :

```bash
npm run build
npm test
```

Le test de départ doit passer.

---

## Commandes utiles

| Commande | Rôle |
| --- | --- |
| `npm run build` | Compile les contrats |
| `npm test` | Lance les tests |
| `npm run node` | Démarre un réseau local sur `http://127.0.0.1:8545` |
| `npm run deploy:local` | Déploie le contrat sur le réseau local (le réseau doit être démarré) et exporte son adresse et son ABI vers `front/src/contrat.json` |
| `npm run roles:local` | Attribue les rôles producteur, transporteur et distributeur aux comptes de test n°1, 2 et 3 |
| `npm run demo:local` | Crée trois lots de démonstration : `LOT-2026-0001` (Livré), `LOT-2026-0002` (En transit), `LOT-2026-0003` (Créé) |
| `npm run deploy:sepolia` | Déploie le contrat sur le testnet Sepolia (facultatif, voir plus bas) |
| `npm run front:install` | Installe les dépendances de l'application web |
| `npm run dev` | Lance l'application web sur `http://localhost:5173` |

---

## Structure du projet

```
contracts/          Smart contract TraceLot
test/               Tests automatisés du contrat
ignition/modules/   Module de déploiement Hardhat Ignition
scripts/            Export de l'adresse et de l'ABI vers le front, rôles et lots de démonstration en local
front/              Application web (React, Vite, ethers.js v6)
docs/               Cahier des charges, interface du contrat, couverture des tests, note d'architecture
hardhat.config.ts   Configuration Hardhat
```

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

L'adresse du contrat s'affiche à la fin du déploiement et est copiée automatiquement, avec l'ABI, dans `front/src/contrat.json`.

3. Attribuez les rôles aux comptes de test n°1 (producteur), n°2 (transporteur) et n°3 (distributeur) :

```bash
npm run roles:local
```

Facultatif : créez trois lots de démonstration (`LOT-2026-0001` livré, `LOT-2026-0002` en transit, `LOT-2026-0003` créé) pour tester la consultation :

```bash
npm run demo:local
```

4. Lancez l'application web, puis ouvrez http://localhost:5173 :

```bash
npm run front:install
npm run dev
```

5. Dans MetaMask, ajoutez le réseau local :
   - URL RPC : `http://127.0.0.1:8545`
   - ID de chaîne : `31337`
   - Symbole : `ETH`

6. Importez dans MetaMask un ou plusieurs comptes de test affichés par `npm run node` (clé privée). Ces comptes sont publics et ne servent qu'en local : n'y envoyez jamais de vrais fonds.

Si vous redémarrez le réseau local, la chaîne repart de zéro : redéployez le contrat et, dans MetaMask, effacez l'historique du compte (Paramètres, Avancé).

---

## Déployer sur Sepolia (facultatif)

Les secrets sont stockés dans le gestionnaire chiffré de Hardhat, jamais dans le code :

```bash
npx hardhat keystore set SEPOLIA_RPC_URL
npx hardhat keystore set SEPOLIA_PRIVATE_KEY
npm run deploy:sepolia
```

Utilisez un compte MetaMask dédié aux tests, alimenté par un faucet Sepolia. Ne publiez jamais une clé privée ni une phrase de récupération dans le dépôt (exigence ENF-04).

---

## Rendre le projet

- Poussez régulièrement votre travail sur votre fork : les commits réguliers font partie des critères d'évaluation.
- Seul ce qui est poussé sur votre fork au **14 décembre 2026** est évalué.
- Complétez la section « Équipe et rendu » en haut de ce fichier.
- Le dépôt contient une vérification automatique (compilation et tests) à chaque push. Sur un fork, activez-la une fois dans l'onglet **Actions** de votre dépôt.
