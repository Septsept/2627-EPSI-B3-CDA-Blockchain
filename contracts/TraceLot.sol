// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title TraceLot - registre de traçabilité de lots de marchandises
/// @notice Un lot passe par trois états, toujours dans cet ordre :
///         Créé (producteur) -> En transit (transporteur) -> Livré (distributeur).
contract TraceLot {
    enum Role { Producteur, Transporteur, Distributeur }
    enum Etat { Inexistant, Cree, EnTransit, Livre }

    /// @dev Une étape = un acteur + une date. Rien n'est jamais réécrit (RG-03).
    ///      `empreinte` : keccak256 d'un document du lot (EF-09), le document
    ///      lui-même reste hors chaîne ; bytes32(0) si aucun document.
    struct Lot {
        Etat etat;
        address producteur;
        uint64 dateCreation;
        address transporteur;
        uint64 datePriseEnCharge;
        address distributeur;
        uint64 dateLivraison;
        bytes32 empreinte;
    }

    /// @notice Compte qui a déployé le contrat (RG-05).
    address public immutable admin;

    /// @notice roles[adresse][role] vaut true si l'adresse possède ce rôle (RG-06).
    mapping(address => mapping(Role => bool)) public roles;

    mapping(bytes32 => Lot) private lots;

    // --- Erreurs (EF-08) : une erreur par cas de refus ---
    error NonAutorise();               // l'appelant n'est pas l'administrateur
    error RoleManquant(Role requis);   // l'appelant n'a pas le rôle de l'étape
    error LotInconnu();                // aucune référence de ce nom
    error LotDejaExistant();           // référence déjà utilisée (RG-01)
    error EtapeHorsOrdre();            // l'état courant ne permet pas cette étape (RG-02)

    // --- Événements (EF-07) ---
    event RoleAttribue(address indexed compte, Role role);
    event RoleRetire(address indexed compte, Role role);
    event EtapeDeclaree(bytes32 indexed refLot, address indexed acteur, Etat nouvelEtat);

    modifier onlyAdmin() {
        if (msg.sender != admin) revert NonAutorise();
        _;
    }

    modifier surRole(Role requis) {
        if (!roles[msg.sender][requis]) revert RoleManquant(requis);
        _;
    }

    constructor() {
        admin = msg.sender;
    }

    // ---------- Gestion des rôles (EF-01, EF-02) ----------

    function attribuerRole(address compte, Role role) external onlyAdmin {
        roles[compte][role] = true;
        emit RoleAttribue(compte, role);
    }

    function retirerRole(address compte, Role role) external onlyAdmin {
        roles[compte][role] = false;
        emit RoleRetire(compte, role);
    }

    // ---------- Étapes du cycle de vie (EF-03, EF-04, EF-05) ----------

    /// @param empreinte keccak256 du bon de fabrication, calculé hors chaîne (EF-09) ; 0 si aucun.
    function creerLot(bytes32 refLot, bytes32 empreinte) external surRole(Role.Producteur) {
        Lot storage lot = lots[refLot];
        if (lot.etat != Etat.Inexistant) revert LotDejaExistant();

        lot.etat = Etat.Cree;
        lot.producteur = msg.sender;
        lot.dateCreation = uint64(block.timestamp);
        lot.empreinte = empreinte;

        emit EtapeDeclaree(refLot, msg.sender, Etat.Cree);
    }

    function prendreEnCharge(bytes32 refLot) external surRole(Role.Transporteur) {
        Lot storage lot = lots[refLot];
        if (lot.etat == Etat.Inexistant) revert LotInconnu();
        if (lot.etat != Etat.Cree) revert EtapeHorsOrdre();

        lot.etat = Etat.EnTransit;
        lot.transporteur = msg.sender;
        lot.datePriseEnCharge = uint64(block.timestamp);

        emit EtapeDeclaree(refLot, msg.sender, Etat.EnTransit);
    }

    function receptionner(bytes32 refLot) external surRole(Role.Distributeur) {
        Lot storage lot = lots[refLot];
        if (lot.etat == Etat.Inexistant) revert LotInconnu();
        if (lot.etat != Etat.EnTransit) revert EtapeHorsOrdre();

        lot.etat = Etat.Livre;
        lot.distributeur = msg.sender;
        lot.dateLivraison = uint64(block.timestamp);

        emit EtapeDeclaree(refLot, msg.sender, Etat.Livre);
    }

    // ---------- Lecture gratuite et ouverte à tous (EF-06, RG-08) ----------

    function consulter(bytes32 refLot) external view returns (Lot memory) {
        Lot memory lot = lots[refLot];
        if (lot.etat == Etat.Inexistant) revert LotInconnu();
        return lot;
    }
}