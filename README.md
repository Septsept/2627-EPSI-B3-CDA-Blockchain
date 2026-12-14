# TraceLot

Registre de traçabilité de lots de marchandises sur Ethereum, partagé entre producteurs, transporteurs et distributeurs.

Projet final du module **Développement Blockchain** (BLOE562 · Concepteur développeur d'applications, 3e année).

- Cahier des charges : [docs/cahier-des-charges.md](docs/cahier-des-charges.md)
- Note d'architecture : [docs/note-architecture.md](docs/note-architecture.md)
- Interface du contrat : [docs/interface.md](docs/interface.md)
- Couverture des tests : [docs/couverture-tests.md](docs/couverture-tests.md)
- Jalons du projet : [docs/jalons.md](docs/jalons.md)
- Application web : React (Vite) + ethers.js v6 + MetaMask, dans [front/](front/)
- Date de remise : **14 décembre 2026**

---

## Équipe et rendu

| Élément | Valeur |
| --- | --- |
| Membre | Geffroy Thomas |
| Réseau de déploiement | Réseau local Hardhat (chaîne 31337) |
| Adresse du contrat (si Sepolia) | Non déployé sur Sepolia |
| Exigences « Pourrait » réalisées | EF-14 (affichage en direct des nouvelles étapes) |

## Fonctionnalités

| Partie | Ce qui est réalisé | Exigences |
| --- | --- | --- |
| Smart contract | Rôles producteur, transporteur et distributeur attribués et retirés par l'administrateur | EF-01, EF-02 |
| Smart contract | Création, prise en charge et réception d'un lot, dans l'ordre strict, avec acteur et date de chaque étape | EF-03 à EF-05, RG-01 à RG-07 |
| Smart contract | Lecture gratuite d'un lot, un événement par étape, une erreur personnalisée par cas de refus | EF-06 à EF-08 |
| Tests | 35 tests automatisés : chaque fonction et chaque cas de refus | ENF-05 |
| Application web | Connexion MetaMask, adresse et rôles du compte, détection du mauvais réseau | EF-10 |
| Application web | Déclaration de l'étape du rôle, hash et numéro de bloc, suivi de la transaction | EF-11, ENF-09 |
| Application web | Consultation d'un lot sans wallet : état courant et historique | EF-12, RG-08 |
| Application web | Message clair pour chaque erreur du contrat, du wallet et du réseau | EF-13 |
| Application web (bonus) | Liste des dernières étapes mise à jour en direct à chaque événement, et lot consulté actualisé automatiquement | EF-14 |

---

## Démarrer

### Prérequis

- [Node.js](https://nodejs.org) 22.13 ou plus récent (`node -v` pour vérifier)
- [Git](https://git-scm.com)
- L'extension [MetaMask](https://metamask.io) dans votre navigateur
- Conseillé : VS Code avec l'extension Solidity de Nomic Foundation (proposée automatiquement à l'ouverture du projet)

### Récupérer le projet

1. Clonez le dépôt et installez les dépendances :

```bash
git clone https://github.com/TomGeff/2627-EPSI-B3-CDA-Blockchain.git
cd 2627-EPSI-B3-CDA-Blockchain
npm install
```

2. Compilez le contrat et lancez les tests :

```bash
npm run build
npm test
```

La compilation se fait sans avertissement et les 35 tests doivent passer. Toutes les commandes `npm run` se lancent depuis la racine du dépôt.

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
docs/               Cahier des charges, jalons, interface du contrat, couverture des tests, note d'architecture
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

6. Importez dans MetaMask les comptes de test n°1, 2 et 3 affichés par `npm run node` (Ajouter un compte, Importer un compte, puis coller la clé privée). Ces comptes sont publics et ne servent qu'en local : n'y envoyez jamais de vrais fonds.

7. Sur la page, connectez MetaMask avec le compte n°1 et créez un lot (par exemple `LOT-2026-0004`), puis changez de compte dans MetaMask : le n°2 le prend en charge, le n°3 le réceptionne. La partie « Consulter un lot » affiche l'état et l'historique de n'importe quel lot, sans wallet.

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

## Intégration continue

À chaque push, GitHub Actions compile le contrat et lance les tests (`.github/workflows/tests.yml`).
