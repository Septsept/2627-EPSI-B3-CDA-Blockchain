# Matrice de couverture des tests · TraceLot

Tests : [test/TraceLot.ts](../test/TraceLot.ts) · lancement : `npm test` · résultat : 35 tests, tous au vert (ENF-05).

## Fonctions

| Fonction | Cas nominal testé | Exigences |
| --- | --- | --- |
| `constructor` | Le déployeur est administrateur, sans rôle métier | RG-05 |
| `grantRole` | L'administrateur attribue un rôle, événement `RoleGranted` | EF-01 |
| `revokeRole` | L'administrateur retire un rôle, événement `RoleRevoked`, l'adresse ne peut plus agir | EF-02 |
| `creerLot` | État Créé, producteur et date du bloc enregistrés, événement `EtapeDeclaree` | EF-03, EF-07, RG-07 |
| `prendreEnCharge` | État En transit, transporteur et date du bloc enregistrés, événement `EtapeDeclaree` | EF-04, EF-07, RG-07 |
| `receptionner` | État Livré, distributeur et date du bloc enregistrés, événement `EtapeDeclaree` | EF-05, EF-07, RG-07 |
| `lireLot` | Historique complet, étapes non franchies à zéro, lecture par une adresse sans rôle | EF-06, RG-08 |
| `PRODUCTEUR_ROLE`, `TRANSPORTEUR_ROLE`, `DISTRIBUTEUR_ROLE` | Valeur égale à `keccak256` du nom | EF-10 |

## Cas de refus

| Cas de refus | Erreur attendue | Fonctions testées | Exigences |
| --- | --- | --- | --- |
| Attribution ou retrait par un non-administrateur | `AccessControlUnauthorizedAccount` | `grantRole`, `revokeRole` | EF-01, RG-05 |
| Rôle manquant | `RoleManquant` | `creerLot`, `prendreEnCharge`, `receptionner` | EF-08, RG-04 |
| Rôle retiré | `RoleManquant` | `creerLot` | EF-02, RG-04 |
| Lot inconnu | `LotInconnu` | `prendreEnCharge`, `receptionner`, `lireLot` | EF-08 |
| Lot déjà existant | `LotDejaExistant` | `creerLot` | EF-08, RG-01 |
| Étape hors ordre | `EtapeHorsOrdre` | `prendreEnCharge` (déjà en transit), `receptionner` (saut d'étape, déjà livré) | EF-08, RG-02 |
| Référence vide | `ReferenceVide` | `creerLot` | EF-08 |

## Règles de gestion

| Règle | Test |
| --- | --- |
| RG-01 Référence unique | refuse une référence déjà existante ; plusieurs lots indépendants |
| RG-02 Ordre strict | refuse de sauter En transit ; refuse un lot déjà en transit ou déjà livré |
| RG-03 Immuabilité | aucune étape d'un lot livré ne peut être redéclarée ; le lot est identique avant et après |
| RG-04 Rôle au moment de la déclaration | une adresse dont le rôle est retiré ne peut plus agir ; le retrait ne modifie pas l'historique |
| RG-05 Administrateur = déployeur | donne le rôle administrateur au déployeur ; refuse l'attribution par un acteur métier |
| RG-06 Cumul de rôles | une même adresse peut cumuler plusieurs rôles et faire tout le parcours |
| RG-07 Date du bloc | chaque date stockée est comparée au `timestamp` du bloc de la transaction |
| RG-08 Lecture ouverte | `lireLot` appelé par une adresse sans rôle |
