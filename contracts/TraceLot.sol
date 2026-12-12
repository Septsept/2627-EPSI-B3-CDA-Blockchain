// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";

contract TraceLot is AccessControl {
    bytes32 public constant PRODUCTEUR_ROLE = keccak256("PRODUCTEUR_ROLE");
    bytes32 public constant TRANSPORTEUR_ROLE = keccak256("TRANSPORTEUR_ROLE");
    bytes32 public constant DISTRIBUTEUR_ROLE = keccak256("DISTRIBUTEUR_ROLE");

    enum Etat {
        Inexistant,
        Cree,
        EnTransit,
        Livre
    }

    struct Lot {
        Etat etat;
        address producteur;
        uint64 dateCreation;
        address transporteur;
        uint64 datePriseEnCharge;
        address distributeur;
        uint64 dateLivraison;
    }

    mapping(bytes32 => Lot) private lots;

    event EtapeDeclaree(bytes32 indexed refLot, address indexed acteur, Etat nouvelEtat);

    error RoleManquant(address compte, bytes32 role);
    error LotInconnu(bytes32 refLot);
    error LotDejaExistant(bytes32 refLot);
    error EtapeHorsOrdre(bytes32 refLot, Etat etatActuel, Etat etatAttendu);
    error ReferenceVide();

    modifier seulementRole(bytes32 role) {
        if (!hasRole(role, msg.sender)) revert RoleManquant(msg.sender, role);
        _;
    }

    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
    }

    function creerLot(bytes32 refLot) external seulementRole(PRODUCTEUR_ROLE) {
        if (refLot == bytes32(0)) revert ReferenceVide();
        Lot storage lot = lots[refLot];
        if (lot.etat != Etat.Inexistant) revert LotDejaExistant(refLot);

        lot.etat = Etat.Cree;
        lot.producteur = msg.sender;
        lot.dateCreation = uint64(block.timestamp);

        emit EtapeDeclaree(refLot, msg.sender, Etat.Cree);
    }

    function prendreEnCharge(bytes32 refLot) external seulementRole(TRANSPORTEUR_ROLE) {
        Lot storage lot = _lotDansEtat(refLot, Etat.Cree);

        lot.etat = Etat.EnTransit;
        lot.transporteur = msg.sender;
        lot.datePriseEnCharge = uint64(block.timestamp);

        emit EtapeDeclaree(refLot, msg.sender, Etat.EnTransit);
    }

    function receptionner(bytes32 refLot) external seulementRole(DISTRIBUTEUR_ROLE) {
        Lot storage lot = _lotDansEtat(refLot, Etat.EnTransit);

        lot.etat = Etat.Livre;
        lot.distributeur = msg.sender;
        lot.dateLivraison = uint64(block.timestamp);

        emit EtapeDeclaree(refLot, msg.sender, Etat.Livre);
    }

    function lireLot(bytes32 refLot) external view returns (Lot memory) {
        Lot memory lot = lots[refLot];
        if (lot.etat == Etat.Inexistant) revert LotInconnu(refLot);
        return lot;
    }

    function _lotDansEtat(bytes32 refLot, Etat etatAttendu) private view returns (Lot storage lot) {
        lot = lots[refLot];
        if (lot.etat == Etat.Inexistant) revert LotInconnu(refLot);
        if (lot.etat != etatAttendu) revert EtapeHorsOrdre(refLot, lot.etat, etatAttendu);
    }
}
