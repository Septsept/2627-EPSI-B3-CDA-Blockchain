# Note d'architecture · TraceLot

**Auteur :** Geffroy Thomas

## 1. Pourquoi une blockchain ?

En suivant l'arbre de décision du cours :

- **Données partagées :** oui. Producteurs, transporteurs et distributeurs doivent consulter le même historique de chaque lot.
- **Plusieurs écrivains :** oui. Chaque type d'acteur déclare lui-même ses propres étapes.
- **Tiers de confiance :** non. Le consortium refuse de confier le registre à l'un de ses membres ou à un prestataire unique.
- **Confiance entre acteurs :** limitée. En cas de litige (lot perdu, livraison contestée), chacun a intérêt à défendre sa version, et aujourd'hui personne ne peut prouver qui a fait quoi et quand.
- **Vérification :** nécessaire. Tout membre ou auditeur doit pouvoir vérifier l'historique sans faire confiance à celui qui le lui présente.

**Conclusion :** une base de données centralisée suppose un gestionnaire en qui tout le monde a confiance, ce qui est exclu. Une blockchain répond au besoin : un registre commun, sans propriétaire unique, où une étape inscrite ne peut plus être modifiée (RG-03), et où le contrat applique lui-même les règles de rôle et d'ordre (RG-02, RG-04).

## 2. Quel modèle de blockchain ?

**En production : une blockchain de consortium.** Les acteurs sont des entreprises identifiées, en nombre limité, qui ne veulent ni dépendre d'un tiers ni exposer leur activité à tous.

- **Pas une blockchain publique :** n'importe qui pourrait y lire les flux entre membres. Chaque déclaration coûterait des frais en cryptomonnaie au cours variable. Et l'ouverture à tous n'apporte rien, puisque seuls des membres habilités écrivent.
- **Pas une blockchain privée** tenue par une seule organisation : on retomberait sur le tiers de confiance que le consortium refuse.
- **Consensus adapté : preuve d'autorité** (par exemple QBFT ou Clique). Chaque membre fait tourner un nœud validateur, et aucun membre ne peut réécrire l'historique seul. Ce consensus est rapide et ne consomme pas d'énergie inutilement : pas de minage ni de mise en jeu de cryptomonnaie.

**Pour ce projet :** le contrat est déployé sur le **réseau local Hardhat**. Ce réseau est gratuit, instantané et rejouable à volonté pour les tests et la démonstration. Il suffit pour valider le contrat et le front, qui fonctionneraient sans modification sur un réseau compatible EVM de consortium. Le déploiement sur Sepolia, facultatif, est prévu dans le dépôt mais n'a pas été réalisé.

## 3. Sur la chaîne, hors chaîne

| Donnée ou traitement | Sur la chaîne ou hors chaîne | Justification |
| --- | --- | --- |
| Rôles des acteurs (adresse → producteur, transporteur, distributeur) | Sur la chaîne | Le contrat doit vérifier lui-même qui a le droit de déclarer (RG-04, ENF-01). |
| Référence du lot (`bytes32`) | Sur la chaîne | Identifiant unique du lot (RG-01). Elle ne doit contenir aucune donnée personnelle (RG-09). |
| État courant, acteur et date de chaque étape | Sur la chaîne | C'est la preuve partagée et infalsifiable que recherche le consortium (EF-03 à EF-06). |
| Événement émis à chaque étape | Sur la chaîne (journaux) | Permet aux applications de suivre l'activité sans relire tout l'état (EF-07). La page s'en sert pour afficher les nouvelles étapes en direct (EF-14). |
| Contrôle des règles (rôle, ordre, unicité) | Sur la chaîne | Exécuté par tous les nœuds, il ne dépend de la bonne foi de personne. |
| Descriptif des lots (produit, quantité, origine) | Hors chaîne | Données métier volumineuses et parfois confidentielles (ENF-07). Le stockage sur la chaîne est coûteux et visible par tous. |
| Documents (bons de livraison, factures) | Hors chaîne | Exclus du périmètre (RG-09). Leur empreinte pourrait être inscrite pour en prouver l'intégrité (bonus EF-09). |
| Identité des entreprises (nom, contact) | Hors chaîne | Données personnelles ou commerciales (ENF-08). La chaîne ne connaît que des adresses. |
| Interface web, signature des transactions | Navigateur et wallet | La lecture est gratuite et sans wallet (RG-08). Les clés privées restent dans MetaMask. |

## 4. Choix de conception du contrat

- **Rôles :** j'utilise `AccessControl` d'OpenZeppelin, une bibliothèque auditée plutôt qu'une gestion maison. Le déployeur est administrateur et attribue ou retire les rôles (RG-05). Une adresse peut cumuler plusieurs rôles (RG-06).
- **Lot :** un `mapping(bytes32 => Lot)` donne un accès direct par référence, sans boucle (ENF-03). La structure `Lot` regroupe l'état, les trois acteurs et les trois dates sur 64 bits, qui tiennent en trois emplacements de stockage (ENF-07). La date est celle du bloc (RG-07).
- **État :** une énumération `Inexistant → Cree → EnTransit → Livre`. Chaque fonction exige un état précis, ce qui interdit de sauter ou de répéter une étape (RG-02). Aucune fonction ne revient en arrière ni ne supprime une étape (RG-03).
- **Événements :** un seul événement `EtapeDeclaree(refLot, acteur, nouvelEtat)` pour toutes les étapes. La référence et l'acteur sont indexés pour pouvoir filtrer par lot ou par acteur (EF-07).
- **Erreurs :** une erreur personnalisée par cas de refus (`RoleManquant`, `LotInconnu`, `LotDejaExistant`, `EtapeHorsOrdre`, `ReferenceVide`), avec ses paramètres. C'est moins coûteux qu'un message texte, et le front peut l'expliquer précisément à l'utilisateur (EF-08, EF-13).
- **Sécurité :** les contrôles s'appuient sur `msg.sender`. Chaque fonction suit l'ordre vérifier, modifier, émettre, sans aucun appel externe (ENF-01, ENF-02).

## 5. Limites de la solution

1. **La blockchain garantit la déclaration, pas la réalité.** Si un transporteur déclare avoir pris en charge le lot `LOT-2026-0002` alors qu'il ne l'a jamais reçu, le registre l'enregistre comme vrai et pour toujours. Le contrat prouve qui a dit quoi et quand, mais pas que c'est exact : c'est le problème de l'oracle. Il faudrait par exemple des capteurs, des scans ou la double signature de la remise.
2. **Une erreur ne peut pas être corrigée.** Un producteur qui crée `LOT-2026-0O01` (lettre O au lieu du zéro) ne peut ni renommer ni supprimer ce lot : il reste « Créé » à vie et la référence est perdue. De même, aucun état « lot perdu » ou « retour à l'expéditeur » n'existe. L'immuabilité voulue (RG-03) rend la gestion des incidents rigide.
3. **L'administrateur reste un point de confiance unique.** C'est le compte déployeur qui attribue les rôles. S'il perd sa clé, plus personne ne peut ajouter de membre. S'il est malveillant ou piraté, il peut donner le rôle de distributeur à n'importe quelle adresse. En production, il faudrait confier ce rôle à un portefeuille multisignature ou à un vote du consortium.
4. **Confidentialité limitée.** Tous les participants du réseau voient toutes les étapes de tous les lots, et peuvent donc déduire les volumes et les partenaires commerciaux de chaque membre à partir des adresses. Sur une blockchain publique, ce serait visible par le monde entier.
5. **Contraintes techniques.** La référence est limitée à 31 caractères (`bytes32`). La date d'une étape est celle du bloc, que le validateur peut décaler de quelques secondes. Sur un réseau public, chaque déclaration coûterait des frais de gas et attendrait l'inclusion dans un bloc.
