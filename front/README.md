# Application web

Ce dossier accueille l'application web de TraceLot.

La technologie est libre (HTML et JavaScript, Vite, React ou équivalent), à condition d'utiliser **ethers.js v6** et **MetaMask** (cahier des charges, section 9.1).

**Choix retenu :** React (créé avec Vite) + ethers.js v6 + MetaMask. L'interface du contrat utilisée par le front est décrite dans [docs/interface.md](../docs/interface.md).

## Fonctionnalités

| Fonctionnalité | Exigences |
| --- | --- |
| Connexion MetaMask, affichage de l'adresse connectée et de ses rôles | EF-10 |
| Détection du mauvais réseau et bouton pour basculer sur le réseau du contrat | EF-10 |
| Déclaration de l'étape correspondant au rôle : créer un lot, prendre en charge, réceptionner | EF-11 |
| Affichage du hash de la transaction et du numéro de bloc après confirmation | EF-11 |
| Suivi de la transaction : vérification, signature, en attente, confirmée, refusée | ENF-09 |
| Consultation d'un lot par sa référence : état courant et historique (acteur, date) sans wallet | EF-12, RG-08 |
| Message clair pour chaque erreur du contrat, une signature refusée, un réseau injoignable | EF-13 |
| Bonus : liste des dernières étapes mise à jour en direct à chaque événement `EtapeDeclaree`, sans recharger la page ; le lot consulté est actualisé s'il change | EF-14 |

Avant d'ouvrir MetaMask, l'opération est simulée sur le nœud (`staticCall`) : une déclaration refusée par le contrat
est expliquée tout de suite, sans faire signer de transaction vouée à l'échec.

## Utiliser MetaMask en local

1. Ajouter le réseau : URL RPC `http://127.0.0.1:8545`, ID de chaîne `31337`, symbole `ETH`.
2. Importer les comptes de test affichés par `npm run node` (clé privée) :
   - compte n°1 : producteur ;
   - compte n°2 : transporteur ;
   - compte n°3 : distributeur (rôles attribués par `npm run roles:local`).
3. Après un redémarrage du réseau local, effacer l'activité du compte dans MetaMask (Paramètres, Avancé), sinon les transactions sont refusées.

## Connexion au contrat

L'application lit l'adresse, l'ABI et l'identifiant de chaîne du contrat dans `src/contrat.json`.
Ce fichier est régénéré automatiquement à chaque `npm run deploy:local` (script `scripts/exporter-front.ts`).

L'URL du nœud vaut `http://127.0.0.1:8545` par défaut. Pour la changer, copier `.env.example` en `.env` et modifier `VITE_RPC_URL`.

## Structure

```
src/lib/contrat.js   Connexion en lecture seule (ethers.js), conversion des références
src/lib/wallet.js    MetaMask : rôles du compte, changement de réseau, contrat signé
src/lib/erreurs.js   Traduction des erreurs du contrat, du wallet et du réseau en messages clairs
src/views/           Composants de lecture : consultation d'un lot, historique et étapes en direct (EF-12, EF-13, EF-14)
src/actions/         Composants d'écriture : wallet, déclaration d'étapes, suivi de transaction (EF-10, EF-11, ENF-09)
```

## Lancement

Depuis la racine du dépôt, le réseau local démarré et le contrat déployé :

```bash
npm run front:install
npm run dev
```

Puis ouvrir http://localhost:5173.
