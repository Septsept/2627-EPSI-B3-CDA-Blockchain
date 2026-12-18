import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.connect();

// Valeurs numériques des enums du contrat (dans l'ordre de déclaration)
const ROLE = { Producteur: 0, Transporteur: 1, Distributeur: 2 };
const ETAT = { Inexistant: 0n, Cree: 1n, EnTransit: 2n, Livre: 3n };

// Référence d'un lot : hash du texte, sans donnée personnelle (RG-09)
const REF = ethers.id("LOT-001");

// Empreinte d'un document (EF-09) : seul le hash est inscrit, le document reste hors chaîne
const EMPREINTE = ethers.keccak256(ethers.toUtf8Bytes("Bon de fabrication LOT-001"));
const SANS_DOC = ethers.ZeroHash;

async function deployerContrat() {
  return ethers.deployContract("TraceLot");
}

describe("TraceLot", function () {
  let tracelot: Awaited<ReturnType<typeof deployerContrat>>;
  let admin: Awaited<ReturnType<typeof ethers.getSigners>>[number];
  let producteur: typeof admin;
  let transporteur: typeof admin;
  let distributeur: typeof admin;
  let intrus: typeof admin; // compte sans aucun rôle

  // Avant chaque test : contrat neuf, et un acteur par rôle
  beforeEach(async function () {
    [admin, producteur, transporteur, distributeur, intrus] =
      await ethers.getSigners();
    tracelot = await deployerContrat();

    await tracelot.attribuerRole(producteur.address, ROLE.Producteur);
    await tracelot.attribuerRole(transporteur.address, ROLE.Transporteur);
    await tracelot.attribuerRole(distributeur.address, ROLE.Distributeur);
  });

  // ---------- Rôles (EF-01, EF-02, RG-05, RG-06) ----------
  describe("gestion des rôles", function () {
    it("le déployeur est l'administrateur", async function () {
      expect(await tracelot.admin()).to.equal(admin.address);
    });

    it("l'administrateur attribue un rôle et l'événement est émis", async function () {
      await expect(tracelot.attribuerRole(intrus.address, ROLE.Producteur))
        .to.emit(tracelot, "RoleAttribue")
        .withArgs(intrus.address, ROLE.Producteur);
      expect(await tracelot.roles(intrus.address, ROLE.Producteur)).to.equal(true);
    });

    it("refuse l'attribution d'un rôle par un non-administrateur", async function () {
      await expect(
        tracelot.connect(intrus).attribuerRole(intrus.address, ROLE.Producteur),
      ).to.be.revertedWithCustomError(tracelot, "NonAutorise");
    });

    it("l'administrateur retire un rôle : l'adresse ne peut plus agir", async function () {
      await expect(tracelot.retirerRole(producteur.address, ROLE.Producteur))
        .to.emit(tracelot, "RoleRetire")
        .withArgs(producteur.address, ROLE.Producteur);

      await expect(tracelot.connect(producteur).creerLot(REF, SANS_DOC))
        .to.be.revertedWithCustomError(tracelot, "RoleManquant")
        .withArgs(ROLE.Producteur);
    });

    it("refuse le retrait d'un rôle par un non-administrateur", async function () {
      await expect(
        tracelot.connect(intrus).retirerRole(producteur.address, ROLE.Producteur),
      ).to.be.revertedWithCustomError(tracelot, "NonAutorise");
    });

    it("une même adresse peut cumuler plusieurs rôles", async function () {
      await tracelot.attribuerRole(producteur.address, ROLE.Transporteur);
      expect(await tracelot.roles(producteur.address, ROLE.Producteur)).to.equal(true);
      expect(await tracelot.roles(producteur.address, ROLE.Transporteur)).to.equal(true);
    });
  });

  // ---------- Création (EF-03, EF-07, RG-01) ----------
  describe("création d'un lot", function () {
    it("un producteur crée un lot : état Créé, acteur et date enregistrés", async function () {
      await tracelot.connect(producteur).creerLot(REF, SANS_DOC);

      const lot = await tracelot.consulter(REF);
      const bloc = await ethers.provider.getBlock("latest");

      expect(lot.etat).to.equal(ETAT.Cree);
      expect(lot.producteur).to.equal(producteur.address);
      expect(lot.dateCreation).to.equal(BigInt(bloc!.timestamp)); // RG-07
    });

    it("enregistre l'empreinte du document associée à la création (EF-09)", async function () {
      await tracelot.connect(producteur).creerLot(REF, EMPREINTE);

      const lot = await tracelot.consulter(REF);
      expect(lot.empreinte).to.equal(EMPREINTE);
    });

    it("accepte une création sans document : empreinte nulle", async function () {
      await tracelot.connect(producteur).creerLot(REF, SANS_DOC);

      const lot = await tracelot.consulter(REF);
      expect(lot.etat).to.equal(ETAT.Cree);
      expect(lot.empreinte).to.equal(SANS_DOC);
    });

    it("émet EtapeDeclaree avec la référence, l'acteur et le nouvel état", async function () {
      await expect(tracelot.connect(producteur).creerLot(REF, SANS_DOC))
        .to.emit(tracelot, "EtapeDeclaree")
        .withArgs(REF, producteur.address, ETAT.Cree);
    });

    it("refuse la création sans le rôle producteur", async function () {
      await expect(tracelot.connect(intrus).creerLot(REF, SANS_DOC))
        .to.be.revertedWithCustomError(tracelot, "RoleManquant")
        .withArgs(ROLE.Producteur);
    });

    it("refuse une référence déjà utilisée", async function () {
      await tracelot.connect(producteur).creerLot(REF, SANS_DOC);
      await expect(
        tracelot.connect(producteur).creerLot(REF, SANS_DOC),
      ).to.be.revertedWithCustomError(tracelot, "LotDejaExistant");
    });
  });

  // ---------- Prise en charge (EF-04) ----------
  describe("prise en charge", function () {
    beforeEach(async function () {
      await tracelot.connect(producteur).creerLot(REF, SANS_DOC);
    });

    it("un transporteur prend en charge un lot créé : état En transit", async function () {
      await expect(tracelot.connect(transporteur).prendreEnCharge(REF))
        .to.emit(tracelot, "EtapeDeclaree")
        .withArgs(REF, transporteur.address, ETAT.EnTransit);

      const lot = await tracelot.consulter(REF);
      expect(lot.etat).to.equal(ETAT.EnTransit);
      expect(lot.transporteur).to.equal(transporteur.address);
      expect(lot.datePriseEnCharge).to.be.greaterThan(0n);
    });

    it("refuse la prise en charge sans le rôle transporteur", async function () {
      await expect(tracelot.connect(intrus).prendreEnCharge(REF))
        .to.be.revertedWithCustomError(tracelot, "RoleManquant")
        .withArgs(ROLE.Transporteur);
    });

    it("refuse la prise en charge d'un lot inconnu", async function () {
      await expect(
        tracelot.connect(transporteur).prendreEnCharge(ethers.id("INCONNU")),
      ).to.be.revertedWithCustomError(tracelot, "LotInconnu");
    });

    it("refuse une deuxième prise en charge (étape hors ordre)", async function () {
      await tracelot.connect(transporteur).prendreEnCharge(REF);
      await expect(
        tracelot.connect(transporteur).prendreEnCharge(REF),
      ).to.be.revertedWithCustomError(tracelot, "EtapeHorsOrdre");
    });
  });

  // ---------- Réception (EF-05) ----------
  describe("réception", function () {
    beforeEach(async function () {
      await tracelot.connect(producteur).creerLot(REF, SANS_DOC);
    });

    it("un distributeur réceptionne un lot en transit : état Livré", async function () {
      await tracelot.connect(transporteur).prendreEnCharge(REF);

      await expect(tracelot.connect(distributeur).receptionner(REF))
        .to.emit(tracelot, "EtapeDeclaree")
        .withArgs(REF, distributeur.address, ETAT.Livre);

      const lot = await tracelot.consulter(REF);
      expect(lot.etat).to.equal(ETAT.Livre);
      expect(lot.distributeur).to.equal(distributeur.address);
      expect(lot.dateLivraison).to.be.greaterThan(0n);
    });

    it("refuse la réception sans le rôle distributeur", async function () {
      await tracelot.connect(transporteur).prendreEnCharge(REF);
      await expect(tracelot.connect(intrus).receptionner(REF))
        .to.be.revertedWithCustomError(tracelot, "RoleManquant")
        .withArgs(ROLE.Distributeur);
    });

    it("refuse la réception d'un lot inconnu", async function () {
      await expect(
        tracelot.connect(distributeur).receptionner(ethers.id("INCONNU")),
      ).to.be.revertedWithCustomError(tracelot, "LotInconnu");
    });

    it("refuse de sauter l'étape En transit (RG-02)", async function () {
      await expect(
        tracelot.connect(distributeur).receptionner(REF),
      ).to.be.revertedWithCustomError(tracelot, "EtapeHorsOrdre");
    });

    it("aucun retour en arrière : un lot livré ne peut plus être pris en charge", async function () {
      await tracelot.connect(transporteur).prendreEnCharge(REF);
      await tracelot.connect(distributeur).receptionner(REF);

      await expect(
        tracelot.connect(transporteur).prendreEnCharge(REF),
      ).to.be.revertedWithCustomError(tracelot, "EtapeHorsOrdre");
    });
  });

  // ---------- Lecture (EF-06, RG-08) ----------
  describe("consultation", function () {
    it("refuse la consultation d'un lot inconnu", async function () {
      await expect(
        tracelot.consulter(ethers.id("INCONNU")),
      ).to.be.revertedWithCustomError(tracelot, "LotInconnu");
    });

    it("renvoie l'historique complet après le cycle entier, sans rôle requis", async function () {
      await tracelot.connect(producteur).creerLot(REF, EMPREINTE);
      await tracelot.connect(transporteur).prendreEnCharge(REF);
      await tracelot.connect(distributeur).receptionner(REF);

      // Un compte sans aucun rôle peut lire (RG-08)
      const lot = await tracelot.connect(intrus).consulter(REF);

      expect(lot.etat).to.equal(ETAT.Livre);
      expect(lot.producteur).to.equal(producteur.address);
      expect(lot.transporteur).to.equal(transporteur.address);
      expect(lot.distributeur).to.equal(distributeur.address);
      expect(lot.empreinte).to.equal(EMPREINTE); // inchangée par les étapes suivantes
      expect(lot.dateCreation).to.be.lessThanOrEqual(lot.datePriseEnCharge);
      expect(lot.datePriseEnCharge).to.be.lessThanOrEqual(lot.dateLivraison);
    });
  });
});