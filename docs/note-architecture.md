# Note d'architecture · TraceLot

**Auteur :** ALTOUKHI Humam

## 1. Pourquoi une blockchain ?

Arbre de décision appliqué au besoin du consortium :

- **Données partagées ?** Oui : l'historique d'un lot intéresse les trois types d'entreprises.
- **Plusieurs écrivains ?** Oui : producteur, transporteur et distributeur déclarent chacun leur étape.
- **Tiers de confiance possible ?** Non : aucun membre n'accepte de confier le registre à un autre membre ni à un prestataire unique.
- **Confiance entre acteurs ?** Faible : en cas de litige, chacun doit pouvoir prouver qui a fait quoi et quand.
- **Vérification par tous ?** Oui : tout membre ou auditeur doit pouvoir consulter et vérifier l'historique.

Conclusion : une blockchain est justifiée. Elle remplace le tiers de confiance par un registre répliqué, dont les écritures sont signées par leur auteur, horodatées par le bloc et impossibles à modifier après coup.

## 2. Quel modèle de blockchain ?

En production, une **blockchain de consortium** (permissionnée) conviendrait : les membres sont des entreprises identifiées, chacune peut opérer un nœud validateur, et les données commerciales ne sont pas exposées au public. Le consensus adapté est de type **Proof of Authority / BFT** (par exemple QBFT avec Hyperledger Besu, compatible EVM) : les validateurs sont connus, la finalité est rapide et il n'y a ni minage ni frais en cryptomonnaie. Une blockchain publique apporterait une vérification par tous, mais exposerait les relations commerciales et ferait payer du gas à chaque étape.

Pour ce projet, le contrat est déployé sur le **réseau local Hardhat** (Chain ID 31337) : il est gratuit, rapide et reproductible, et suffit pour démontrer le fonctionnement. Le même contrat se déploierait sans modification sur un réseau EVM de consortium.

## 3. Sur la chaîne, hors chaîne

| Donnée ou traitement | Sur la chaîne ou hors chaîne | Justification |
| --- | --- | --- |
| Rôles des adresses et administrateur | Sur la chaîne | Le contrôle d'accès doit être appliqué par le contrat lui-même (RG-04, RG-05). |
| État du lot, acteur et date de chaque étape | Sur la chaîne | C'est la preuve partagée et infalsifiable attendue par le consortium (RG-03, RG-07). |
| Événements des étapes et des rôles | Sur la chaîne (journaux) | Historique consultable par les applications, sans stockage supplémentaire. |
| Référence du lot (`bytes32`) | Sur la chaîne | Identifiant unique (RG-01) ; elle ne doit contenir aucune donnée personnelle (RG-09). |
| Empreinte keccak256 du bon de fabrication | Sur la chaîne | 32 octets suffisent pour prouver plus tard qu'un document n'a pas été modifié (EF-09). |
| Documents eux-mêmes, descriptif, quantités | Hors chaîne | Sobriété (ENF-07), coût du stockage et confidentialité ; l'empreinte est calculée dans le navigateur (EF-15). |
| Identité des entreprises (lien adresse ↔ société) | Hors chaîne | Données personnelles ou sensibles (RG-09, ENF-08). |
| Clés privées et signature | Hors chaîne (MetaMask) | Le wallet signe après consentement ; aucune clé dans le code (ENF-04). |
| Interface, encodage de la référence, messages d'erreur | Hors chaîne (navigateur) | Traitements de présentation, sans valeur de preuve. |

## 4. Choix de conception du contrat

- **Rôles :** un `enum Role` et une table `roles[adresse][role]`, ce qui permet le cumul (RG-06). L'administrateur est fixé au déploiement (`immutable`). Les modificateurs `onlyAdmin` et `surRole` vérifient `msg.sender`, jamais `tx.origin` (ENF-01). Ce mécanisme, plus léger que `AccessControl` d'OpenZeppelin, suffit pour trois rôles fixes.
- **Lot :** une `struct Lot` (état, puis acteur et date pour chaque étape, dates en `uint64` issues de `block.timestamp`, et l'empreinte `bytes32` du document, nulle s'il n'y en a pas), indexée par `mapping(bytes32 => Lot)`. L'accès se fait en temps constant, sans tableau ni boucle (ENF-03).
- **État :** un `enum Etat { Inexistant, Cree, EnTransit, Livre }`. Chaque fonction vérifie l'état attendu avant de le faire avancer, puis modifie l'état et émet l'événement. Il n'y a aucun appel externe (ENF-02), et aucune fonction ne permet de revenir en arrière (RG-02, RG-03).
- **Événements :** `EtapeDeclaree(refLot, acteur, nouvelEtat)`, avec la référence et l'acteur indexés pour le filtrage (EF-07), ainsi que `RoleAttribue` et `RoleRetire`. L'application les écoute pour afficher les étapes en direct (EF-14).
- **Erreurs :** une erreur personnalisée par cas de refus (`NonAutorise`, `RoleManquant(requis)`, `LotInconnu`, `LotDejaExistant`, `EtapeHorsOrdre`). Elles coûtent moins de gas qu'un message texte, et l'application les traduit en français (EF-08, EF-13).

## 5. Limites de la solution

1. **La blockchain prouve une déclaration, pas un fait physique.** Un transporteur peut déclarer la prise en charge de `LOT-2026-001` sans avoir réellement reçu la marchandise. Il faudrait des preuves externes (scan, capteur, double signature), avec le problème de l'oracle.
2. **Un administrateur unique.** Le compte qui déploie le contrat attribue tous les rôles, ce qui recrée un tiers de confiance. Si sa clé est perdue, plus aucun rôle ne peut être géré ; si elle est volée, un attaquant peut se donner le rôle Producteur. Une gouvernance multisignature serait préférable.
3. **Aucune correction possible.** Une référence mal saisie (`LOT-2026-01` au lieu de `LOT-2026-001`) crée un lot définitif, qui ne peut être ni annulé ni renommé. Seul un nouveau lot, avec une autre référence, peut le remplacer.
4. **Transparence et dates approximatives.** Sur un réseau partagé, tout lecteur voit quelles adresses travaillent ensemble et à quel rythme. La date enregistrée est celle du bloc, et non l'instant réel de la remise. Enfin, la référence est limitée à 31 octets.
