# Interface du contrat · TraceLot

> Interface figée au jalon J0. Les tests (`test/`) et l'application web (`front/`) sont écrits à partir de ce document.
> Toute modification de l'interface passe d'abord par ce fichier.

**Contrat :** `contracts/TraceLot.sol` · Solidity `^0.8.24` · hérite de `AccessControl` (OpenZeppelin)

## 1. Choix techniques

| Élément | Choix | Raison |
| --- | --- | --- |
| Front | React (Vite) + ethers.js v6 + MetaMask | Section 9.1 du cahier des charges |
| Rôles | `AccessControl` d'OpenZeppelin | Réutiliser plutôt que réécrire (cours, check-list) |
| Référence d'un lot | `bytes32` | Taille fixe, clé de `mapping` peu coûteuse (ENF-07) |
| Dates | `uint64`, valeur de `block.timestamp` | Un `uint64` suffit pour un horodatage (RG-07) |

**Référence d'un lot.** Côté front, la référence saisie (ex. `LOT-2026-0001`, 31 caractères max) est convertie avec
`ethers.encodeBytes32String(ref)` avant l'appel, et relue avec `ethers.decodeBytes32String(bytes32)`.
La référence ne doit contenir aucune information personnelle (RG-09).
Dans le code, le paramètre s'appelle `refLot`, car `reference` est un mot réservé de Solidity.

## 2. États d'un lot

```solidity
enum Etat { Inexistant, Cree, EnTransit, Livre }
```

| Valeur | État | Déclaré par |
| --- | --- | --- |
| 0 | `Inexistant` | (valeur par défaut d'une entrée jamais remplie : le lot n'existe pas) |
| 1 | `Cree` | Producteur |
| 2 | `EnTransit` | Transporteur |
| 3 | `Livre` | Distributeur |

Ordre strict, sans retour en arrière ni saut : `Inexistant → Cree → EnTransit → Livre` (RG-02, RG-03).

## 3. Rôles

| Constante | Valeur | Action autorisée |
| --- | --- | --- |
| `DEFAULT_ADMIN_ROLE` | `0x00…00` (OpenZeppelin) | Attribuer et retirer les rôles. Donné au déployeur (RG-05) |
| `PRODUCTEUR_ROLE` | `keccak256("PRODUCTEUR_ROLE")` | Créer un lot |
| `TRANSPORTEUR_ROLE` | `keccak256("TRANSPORTEUR_ROLE")` | Prendre en charge un lot créé |
| `DISTRIBUTEUR_ROLE` | `keccak256("DISTRIBUTEUR_ROLE")` | Réceptionner un lot en transit |

Une même adresse peut cumuler plusieurs rôles (RG-06).

## 4. Données stockées

```solidity
struct Lot {
    Etat etat;
    address producteur;
    uint64 dateCreation;
    address transporteur;
    uint64 datePriseEnCharge;
    address distributeur;
    uint64 dateLivraison;
}

mapping(bytes32 => Lot) private lots; // référence => lot, accès direct sans boucle (ENF-03)
```

Seuls l'état, les acteurs et les dates sont sur la chaîne. Le reste (descriptif, documents, entreprises) reste hors chaîne (ENF-07).

## 5. Fonctions

### Écriture (transaction signée par le wallet)

| Fonction | Rôle requis | Effet | Exigences |
| --- | --- | --- | --- |
| `grantRole(bytes32 role, address compte)` | `DEFAULT_ADMIN_ROLE` | Attribue un rôle (hérité d'OpenZeppelin) | EF-01, RG-05 |
| `revokeRole(bytes32 role, address compte)` | `DEFAULT_ADMIN_ROLE` | Retire un rôle (hérité d'OpenZeppelin) | EF-02, RG-05 |
| `creerLot(bytes32 refLot)` | `PRODUCTEUR_ROLE` | `Inexistant → Cree`, enregistre producteur et date | EF-03, RG-01, RG-07 |
| `prendreEnCharge(bytes32 refLot)` | `TRANSPORTEUR_ROLE` | `Cree → EnTransit`, enregistre transporteur et date | EF-04, RG-02, RG-04 |
| `receptionner(bytes32 refLot)` | `DISTRIBUTEUR_ROLE` | `EnTransit → Livre`, enregistre distributeur et date | EF-05, RG-02, RG-04 |

Aucune fonction ne modifie ni ne supprime une étape déjà déclarée (RG-03).

### Lecture (gratuite, sans wallet)

| Fonction | Retour | Exigences |
| --- | --- | --- |
| `lireLot(bytes32 refLot) view` | `Lot memory` (état, acteurs et dates de chaque étape franchie) | EF-06, RG-08 |
| `hasRole(bytes32 role, address compte) view` | `bool` (hérité d'OpenZeppelin, sert au front pour afficher le rôle) | EF-10 |
| `PRODUCTEUR_ROLE()`, `TRANSPORTEUR_ROLE()`, `DISTRIBUTEUR_ROLE()`, `DEFAULT_ADMIN_ROLE()` | `bytes32` | EF-10 |

Pour une étape non encore franchie, l'adresse vaut `address(0)` et la date `0`.

## 6. Événement

Un seul événement, émis à chaque étape (EF-07) :

```solidity
event EtapeDeclaree(bytes32 indexed refLot, address indexed acteur, Etat nouvelEtat);
```

`indexed` permet au front de filtrer par lot ou par acteur. Les changements de rôle émettent les événements
`RoleGranted` et `RoleRevoked` d'OpenZeppelin.

## 7. Erreurs personnalisées

Une erreur par cas de refus (EF-08) :

| Erreur | Cas de refus | Fonctions concernées |
| --- | --- | --- |
| `RoleManquant(address compte, bytes32 role)` | L'appelant n'a pas le rôle de l'étape | `creerLot`, `prendreEnCharge`, `receptionner` |
| `LotInconnu(bytes32 refLot)` | Aucun lot n'a cette référence | `prendreEnCharge`, `receptionner`, `lireLot` |
| `LotDejaExistant(bytes32 refLot)` | La référence est déjà utilisée (RG-01) | `creerLot` |
| `EtapeHorsOrdre(bytes32 refLot, Etat etatActuel, Etat etatAttendu)` | Le lot n'est pas dans l'état attendu (RG-02) | `prendreEnCharge`, `receptionner` |
| `ReferenceVide()` | La référence vaut `bytes32(0)` | `creerLot` |
| `AccessControlUnauthorizedAccount(address account, bytes32 neededRole)` | Un non-administrateur attribue ou retire un rôle (OpenZeppelin) | `grantRole`, `revokeRole` |

## 8. Ordre des contrôles

Chaque fonction d'écriture suit l'ordre **vérifier → modifier l'état → émettre** (ENF-02), avec `msg.sender` (jamais `tx.origin`, ENF-01) :

1. rôle de `msg.sender` → `RoleManquant`
2. existence du lot → `LotInconnu` / `LotDejaExistant`
3. état attendu → `EtapeHorsOrdre`
4. mise à jour du `Lot` puis `emit EtapeDeclaree(...)`
