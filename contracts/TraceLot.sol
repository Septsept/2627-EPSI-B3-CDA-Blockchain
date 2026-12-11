// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";

/// @title TraceLot
/// @notice Registre de traçabilité de lots partagé entre producteurs,
///         transporteurs et distributeurs.
/// @dev Squelette du jalon J0 : signatures figées (voir docs/interface.md),
///      corps des fonctions à écrire au jalon J1.
contract TraceLot is AccessControl {
    // ---------------------------------------------------------------------
    // Rôles (EF-01, EF-02)
    // ---------------------------------------------------------------------

    bytes32 public constant PRODUCTEUR_ROLE = keccak256("PRODUCTEUR_ROLE");
    bytes32 public constant TRANSPORTEUR_ROLE = keccak256("TRANSPORTEUR_ROLE");
    bytes32 public constant DISTRIBUTEUR_ROLE = keccak256("DISTRIBUTEUR_ROLE");

    // ---------------------------------------------------------------------
    // Données (EF-03 à EF-06)
    // ---------------------------------------------------------------------

    /// @dev Inexistant (0) est la valeur par défaut d'un lot jamais créé.
    enum Etat {
        Inexistant,
        Cree,
        EnTransit,
        Livre
    }

    /// @dev Acteur et date de chaque étape. Une étape non franchie vaut address(0) et 0.
    struct Lot {
        Etat etat;
        address producteur;
        uint64 dateCreation;
        address transporteur;
        uint64 datePriseEnCharge;
        address distributeur;
        uint64 dateLivraison;
    }

    /// @dev Référence => lot : accès direct, sans boucle (ENF-03).
    mapping(bytes32 => Lot) private lots;

    // ---------------------------------------------------------------------
    // Événements (EF-07)
    // ---------------------------------------------------------------------

    event EtapeDeclaree(bytes32 indexed refLot, address indexed acteur, Etat nouvelEtat);

    // ---------------------------------------------------------------------
    // Erreurs personnalisées (EF-08)
    // ---------------------------------------------------------------------

    error RoleManquant(address compte, bytes32 role);
    error LotInconnu(bytes32 refLot);
    error LotDejaExistant(bytes32 refLot);
    error EtapeHorsOrdre(bytes32 refLot, Etat etatActuel, Etat etatAttendu);
    error ReferenceVide();

    // ---------------------------------------------------------------------
    // Contrôle d'accès
    // ---------------------------------------------------------------------

    /// @dev Vérifie le rôle de msg.sender, jamais tx.origin (ENF-01, RG-04).
    modifier seulementRole(bytes32 role) {
        if (!hasRole(role, msg.sender)) revert RoleManquant(msg.sender, role);
        _;
    }

    /// @dev Le déployeur devient administrateur du consortium (RG-05).
    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
    }

    // ---------------------------------------------------------------------
    // Écriture
    // ---------------------------------------------------------------------

    /// @notice Crée un lot à l'état Créé (EF-03).
    function creerLot(bytes32 refLot) external seulementRole(PRODUCTEUR_ROLE) {
        // À compléter au J1
    }

    /// @notice Prend en charge un lot créé : Créé -> En transit (EF-04).
    function prendreEnCharge(bytes32 refLot) external seulementRole(TRANSPORTEUR_ROLE) {
        // À compléter au J1
    }

    /// @notice Réceptionne un lot en transit : En transit -> Livré (EF-05).
    function receptionner(bytes32 refLot) external seulementRole(DISTRIBUTEUR_ROLE) {
        // À compléter au J1
    }

    // ---------------------------------------------------------------------
    // Lecture (gratuite, sans wallet : EF-06, RG-08)
    // ---------------------------------------------------------------------

    /// @notice Renvoie l'état et les acteurs/dates de chaque étape d'un lot.
    function lireLot(bytes32 refLot) external view returns (Lot memory) {
        // À compléter au J1
    }
}
