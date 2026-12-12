import { expect } from "chai";
import { network } from "hardhat";

const { ethers, networkHelpers } = await network.create();

const Etat = { Inexistant: 0n, Cree: 1n, EnTransit: 2n, Livre: 3n };
const REF = ethers.encodeBytes32String("LOT-2026-0001");
const REF_INCONNUE = ethers.encodeBytes32String("LOT-INCONNU");

async function deployerFixture() {
  const [admin, producteur, transporteur, distributeur, intrus] = await ethers.getSigners();
  const traceLot = await ethers.deployContract("TraceLot");
  const PRODUCTEUR_ROLE = await traceLot.PRODUCTEUR_ROLE();
  const TRANSPORTEUR_ROLE = await traceLot.TRANSPORTEUR_ROLE();
  const DISTRIBUTEUR_ROLE = await traceLot.DISTRIBUTEUR_ROLE();
  const DEFAULT_ADMIN_ROLE = await traceLot.DEFAULT_ADMIN_ROLE();
  return {
    traceLot,
    admin,
    producteur,
    transporteur,
    distributeur,
    intrus,
    PRODUCTEUR_ROLE,
    TRANSPORTEUR_ROLE,
    DISTRIBUTEUR_ROLE,
    DEFAULT_ADMIN_ROLE,
  };
}

async function rolesFixture() {
  const f = await deployerFixture();
  await f.traceLot.grantRole(f.PRODUCTEUR_ROLE, f.producteur.address);
  await f.traceLot.grantRole(f.TRANSPORTEUR_ROLE, f.transporteur.address);
  await f.traceLot.grantRole(f.DISTRIBUTEUR_ROLE, f.distributeur.address);
  return f;
}

async function lotCreeFixture() {
  const f = await rolesFixture();
  await f.traceLot.connect(f.producteur).creerLot(REF);
  return f;
}

async function lotEnTransitFixture() {
  const f = await lotCreeFixture();
  await f.traceLot.connect(f.transporteur).prendreEnCharge(REF);
  return f;
}

async function lotLivreFixture() {
  const f = await lotEnTransitFixture();
  await f.traceLot.connect(f.distributeur).receptionner(REF);
  return f;
}

async function dateDuBloc(tx: { wait: () => Promise<{ blockNumber: number } | null> }) {
  const recu = await tx.wait();
  const bloc = await ethers.provider.getBlock(recu!.blockNumber);
  return BigInt(bloc!.timestamp);
}

describe("TraceLot", function () {
  describe("Déploiement", function () {
    it("se déploie et reçoit une adresse", async function () {
      const { traceLot } = await networkHelpers.loadFixture(deployerFixture);
      expect(await traceLot.getAddress()).to.be.properAddress;
    });

    it("donne le rôle administrateur au déployeur", async function () {
      const { traceLot, admin, DEFAULT_ADMIN_ROLE } = await networkHelpers.loadFixture(deployerFixture);
      expect(await traceLot.hasRole(DEFAULT_ADMIN_ROLE, admin.address)).to.equal(true);
    });

    it("ne donne aucun rôle métier au déployeur", async function () {
      const { traceLot, admin, PRODUCTEUR_ROLE, TRANSPORTEUR_ROLE, DISTRIBUTEUR_ROLE } =
        await networkHelpers.loadFixture(deployerFixture);
      expect(await traceLot.hasRole(PRODUCTEUR_ROLE, admin.address)).to.equal(false);
      expect(await traceLot.hasRole(TRANSPORTEUR_ROLE, admin.address)).to.equal(false);
      expect(await traceLot.hasRole(DISTRIBUTEUR_ROLE, admin.address)).to.equal(false);
    });

    it("expose les identifiants des rôles", async function () {
      const { PRODUCTEUR_ROLE, TRANSPORTEUR_ROLE, DISTRIBUTEUR_ROLE } =
        await networkHelpers.loadFixture(deployerFixture);
      expect(PRODUCTEUR_ROLE).to.equal(ethers.id("PRODUCTEUR_ROLE"));
      expect(TRANSPORTEUR_ROLE).to.equal(ethers.id("TRANSPORTEUR_ROLE"));
      expect(DISTRIBUTEUR_ROLE).to.equal(ethers.id("DISTRIBUTEUR_ROLE"));
    });
  });

  describe("Rôles", function () {
    it("l'administrateur attribue un rôle", async function () {
      const { traceLot, admin, producteur, PRODUCTEUR_ROLE } = await networkHelpers.loadFixture(deployerFixture);
      await expect(traceLot.grantRole(PRODUCTEUR_ROLE, producteur.address))
        .to.emit(traceLot, "RoleGranted")
        .withArgs(PRODUCTEUR_ROLE, producteur.address, admin.address);
      expect(await traceLot.hasRole(PRODUCTEUR_ROLE, producteur.address)).to.equal(true);
    });

    it("refuse l'attribution par une autre adresse", async function () {
      const { traceLot, intrus, PRODUCTEUR_ROLE, DEFAULT_ADMIN_ROLE } =
        await networkHelpers.loadFixture(deployerFixture);
      await expect(traceLot.connect(intrus).grantRole(PRODUCTEUR_ROLE, intrus.address))
        .to.be.revertedWithCustomError(traceLot, "AccessControlUnauthorizedAccount")
        .withArgs(intrus.address, DEFAULT_ADMIN_ROLE);
    });

    it("refuse l'attribution par un acteur qui a déjà un rôle métier", async function () {
      const { traceLot, producteur, intrus, TRANSPORTEUR_ROLE, DEFAULT_ADMIN_ROLE } =
        await networkHelpers.loadFixture(rolesFixture);
      await expect(traceLot.connect(producteur).grantRole(TRANSPORTEUR_ROLE, intrus.address))
        .to.be.revertedWithCustomError(traceLot, "AccessControlUnauthorizedAccount")
        .withArgs(producteur.address, DEFAULT_ADMIN_ROLE);
    });

    it("l'administrateur retire un rôle", async function () {
      const { traceLot, admin, producteur, PRODUCTEUR_ROLE } = await networkHelpers.loadFixture(rolesFixture);
      await expect(traceLot.revokeRole(PRODUCTEUR_ROLE, producteur.address))
        .to.emit(traceLot, "RoleRevoked")
        .withArgs(PRODUCTEUR_ROLE, producteur.address, admin.address);
      expect(await traceLot.hasRole(PRODUCTEUR_ROLE, producteur.address)).to.equal(false);
    });

    it("refuse le retrait par une autre adresse", async function () {
      const { traceLot, intrus, producteur, PRODUCTEUR_ROLE, DEFAULT_ADMIN_ROLE } =
        await networkHelpers.loadFixture(rolesFixture);
      await expect(traceLot.connect(intrus).revokeRole(PRODUCTEUR_ROLE, producteur.address))
        .to.be.revertedWithCustomError(traceLot, "AccessControlUnauthorizedAccount")
        .withArgs(intrus.address, DEFAULT_ADMIN_ROLE);
    });

    it("une adresse dont le rôle est retiré ne peut plus agir", async function () {
      const { traceLot, producteur, PRODUCTEUR_ROLE } = await networkHelpers.loadFixture(rolesFixture);
      await traceLot.revokeRole(PRODUCTEUR_ROLE, producteur.address);
      await expect(traceLot.connect(producteur).creerLot(REF))
        .to.be.revertedWithCustomError(traceLot, "RoleManquant")
        .withArgs(producteur.address, PRODUCTEUR_ROLE);
    });

    it("une même adresse peut cumuler plusieurs rôles", async function () {
      const { traceLot, intrus, PRODUCTEUR_ROLE, TRANSPORTEUR_ROLE, DISTRIBUTEUR_ROLE } =
        await networkHelpers.loadFixture(deployerFixture);
      await traceLot.grantRole(PRODUCTEUR_ROLE, intrus.address);
      await traceLot.grantRole(TRANSPORTEUR_ROLE, intrus.address);
      await traceLot.grantRole(DISTRIBUTEUR_ROLE, intrus.address);

      await traceLot.connect(intrus).creerLot(REF);
      await traceLot.connect(intrus).prendreEnCharge(REF);
      await traceLot.connect(intrus).receptionner(REF);

      const lot = await traceLot.lireLot(REF);
      expect(lot.etat).to.equal(Etat.Livre);
      expect(lot.producteur).to.equal(intrus.address);
      expect(lot.transporteur).to.equal(intrus.address);
      expect(lot.distributeur).to.equal(intrus.address);
    });
  });

  describe("creerLot", function () {
    it("crée un lot à l'état Créé avec le producteur et la date du bloc", async function () {
      const { traceLot, producteur } = await networkHelpers.loadFixture(rolesFixture);
      const tx = await traceLot.connect(producteur).creerLot(REF);
      const date = await dateDuBloc(tx);

      const lot = await traceLot.lireLot(REF);
      expect(lot.etat).to.equal(Etat.Cree);
      expect(lot.producteur).to.equal(producteur.address);
      expect(lot.dateCreation).to.equal(date);
    });

    it("émet EtapeDeclaree avec la référence, l'acteur et l'état Créé", async function () {
      const { traceLot, producteur } = await networkHelpers.loadFixture(rolesFixture);
      await expect(traceLot.connect(producteur).creerLot(REF))
        .to.emit(traceLot, "EtapeDeclaree")
        .withArgs(REF, producteur.address, Etat.Cree);
    });

    it("refuse une référence déjà existante", async function () {
      const { traceLot, producteur } = await networkHelpers.loadFixture(lotCreeFixture);
      await expect(traceLot.connect(producteur).creerLot(REF))
        .to.be.revertedWithCustomError(traceLot, "LotDejaExistant")
        .withArgs(REF);
    });

    it("refuse une adresse sans le rôle producteur", async function () {
      const { traceLot, transporteur, PRODUCTEUR_ROLE } = await networkHelpers.loadFixture(rolesFixture);
      await expect(traceLot.connect(transporteur).creerLot(REF))
        .to.be.revertedWithCustomError(traceLot, "RoleManquant")
        .withArgs(transporteur.address, PRODUCTEUR_ROLE);
    });

    it("refuse l'administrateur s'il n'est pas producteur", async function () {
      const { traceLot, admin, PRODUCTEUR_ROLE } = await networkHelpers.loadFixture(rolesFixture);
      await expect(traceLot.connect(admin).creerLot(REF))
        .to.be.revertedWithCustomError(traceLot, "RoleManquant")
        .withArgs(admin.address, PRODUCTEUR_ROLE);
    });

    it("refuse une référence vide", async function () {
      const { traceLot, producteur } = await networkHelpers.loadFixture(rolesFixture);
      await expect(traceLot.connect(producteur).creerLot(ethers.ZeroHash)).to.be.revertedWithCustomError(
        traceLot,
        "ReferenceVide",
      );
    });

    it("permet de créer plusieurs lots indépendants", async function () {
      const { traceLot, producteur } = await networkHelpers.loadFixture(lotCreeFixture);
      const ref2 = ethers.encodeBytes32String("LOT-2026-0002");
      await traceLot.connect(producteur).creerLot(ref2);
      expect((await traceLot.lireLot(REF)).etat).to.equal(Etat.Cree);
      expect((await traceLot.lireLot(ref2)).etat).to.equal(Etat.Cree);
    });
  });

  describe("prendreEnCharge", function () {
    it("passe un lot créé à l'état En transit avec le transporteur et la date du bloc", async function () {
      const { traceLot, transporteur } = await networkHelpers.loadFixture(lotCreeFixture);
      const tx = await traceLot.connect(transporteur).prendreEnCharge(REF);
      const date = await dateDuBloc(tx);

      const lot = await traceLot.lireLot(REF);
      expect(lot.etat).to.equal(Etat.EnTransit);
      expect(lot.transporteur).to.equal(transporteur.address);
      expect(lot.datePriseEnCharge).to.equal(date);
    });

    it("émet EtapeDeclaree avec la référence, l'acteur et l'état En transit", async function () {
      const { traceLot, transporteur } = await networkHelpers.loadFixture(lotCreeFixture);
      await expect(traceLot.connect(transporteur).prendreEnCharge(REF))
        .to.emit(traceLot, "EtapeDeclaree")
        .withArgs(REF, transporteur.address, Etat.EnTransit);
    });

    it("refuse un lot inconnu", async function () {
      const { traceLot, transporteur } = await networkHelpers.loadFixture(rolesFixture);
      await expect(traceLot.connect(transporteur).prendreEnCharge(REF_INCONNUE))
        .to.be.revertedWithCustomError(traceLot, "LotInconnu")
        .withArgs(REF_INCONNUE);
    });

    it("refuse un lot déjà en transit", async function () {
      const { traceLot, transporteur } = await networkHelpers.loadFixture(lotEnTransitFixture);
      await expect(traceLot.connect(transporteur).prendreEnCharge(REF))
        .to.be.revertedWithCustomError(traceLot, "EtapeHorsOrdre")
        .withArgs(REF, Etat.EnTransit, Etat.Cree);
    });

    it("refuse une adresse sans le rôle transporteur", async function () {
      const { traceLot, producteur, TRANSPORTEUR_ROLE } = await networkHelpers.loadFixture(lotCreeFixture);
      await expect(traceLot.connect(producteur).prendreEnCharge(REF))
        .to.be.revertedWithCustomError(traceLot, "RoleManquant")
        .withArgs(producteur.address, TRANSPORTEUR_ROLE);
    });
  });

  describe("receptionner", function () {
    it("passe un lot en transit à l'état Livré avec le distributeur et la date du bloc", async function () {
      const { traceLot, distributeur } = await networkHelpers.loadFixture(lotEnTransitFixture);
      const tx = await traceLot.connect(distributeur).receptionner(REF);
      const date = await dateDuBloc(tx);

      const lot = await traceLot.lireLot(REF);
      expect(lot.etat).to.equal(Etat.Livre);
      expect(lot.distributeur).to.equal(distributeur.address);
      expect(lot.dateLivraison).to.equal(date);
    });

    it("émet EtapeDeclaree avec la référence, l'acteur et l'état Livré", async function () {
      const { traceLot, distributeur } = await networkHelpers.loadFixture(lotEnTransitFixture);
      await expect(traceLot.connect(distributeur).receptionner(REF))
        .to.emit(traceLot, "EtapeDeclaree")
        .withArgs(REF, distributeur.address, Etat.Livre);
    });

    it("refuse un lot inconnu", async function () {
      const { traceLot, distributeur } = await networkHelpers.loadFixture(rolesFixture);
      await expect(traceLot.connect(distributeur).receptionner(REF_INCONNUE))
        .to.be.revertedWithCustomError(traceLot, "LotInconnu")
        .withArgs(REF_INCONNUE);
    });

    it("refuse de sauter l'étape En transit", async function () {
      const { traceLot, distributeur } = await networkHelpers.loadFixture(lotCreeFixture);
      await expect(traceLot.connect(distributeur).receptionner(REF))
        .to.be.revertedWithCustomError(traceLot, "EtapeHorsOrdre")
        .withArgs(REF, Etat.Cree, Etat.EnTransit);
    });

    it("refuse un lot déjà livré", async function () {
      const { traceLot, distributeur } = await networkHelpers.loadFixture(lotLivreFixture);
      await expect(traceLot.connect(distributeur).receptionner(REF))
        .to.be.revertedWithCustomError(traceLot, "EtapeHorsOrdre")
        .withArgs(REF, Etat.Livre, Etat.EnTransit);
    });

    it("refuse une adresse sans le rôle distributeur", async function () {
      const { traceLot, transporteur, DISTRIBUTEUR_ROLE } = await networkHelpers.loadFixture(lotEnTransitFixture);
      await expect(traceLot.connect(transporteur).receptionner(REF))
        .to.be.revertedWithCustomError(traceLot, "RoleManquant")
        .withArgs(transporteur.address, DISTRIBUTEUR_ROLE);
    });
  });

  describe("lireLot", function () {
    it("renvoie l'historique complet d'un lot livré", async function () {
      const { traceLot, producteur, transporteur, distributeur } = await networkHelpers.loadFixture(rolesFixture);
      const date1 = await dateDuBloc(await traceLot.connect(producteur).creerLot(REF));
      const date2 = await dateDuBloc(await traceLot.connect(transporteur).prendreEnCharge(REF));
      const date3 = await dateDuBloc(await traceLot.connect(distributeur).receptionner(REF));

      const lot = await traceLot.lireLot(REF);
      expect(lot.etat).to.equal(Etat.Livre);
      expect(lot.producteur).to.equal(producteur.address);
      expect(lot.dateCreation).to.equal(date1);
      expect(lot.transporteur).to.equal(transporteur.address);
      expect(lot.datePriseEnCharge).to.equal(date2);
      expect(lot.distributeur).to.equal(distributeur.address);
      expect(lot.dateLivraison).to.equal(date3);
    });

    it("renvoie address(0) et 0 pour les étapes non franchies", async function () {
      const { traceLot } = await networkHelpers.loadFixture(lotCreeFixture);
      const lot = await traceLot.lireLot(REF);
      expect(lot.transporteur).to.equal(ethers.ZeroAddress);
      expect(lot.datePriseEnCharge).to.equal(0n);
      expect(lot.distributeur).to.equal(ethers.ZeroAddress);
      expect(lot.dateLivraison).to.equal(0n);
    });

    it("est accessible à une adresse sans rôle", async function () {
      const { traceLot, intrus } = await networkHelpers.loadFixture(lotCreeFixture);
      const lot = await traceLot.connect(intrus).lireLot(REF);
      expect(lot.etat).to.equal(Etat.Cree);
    });

    it("refuse un lot inconnu", async function () {
      const { traceLot } = await networkHelpers.loadFixture(rolesFixture);
      await expect(traceLot.lireLot(REF_INCONNUE))
        .to.be.revertedWithCustomError(traceLot, "LotInconnu")
        .withArgs(REF_INCONNUE);
    });
  });

  describe("Immuabilité", function () {
    it("aucune étape d'un lot livré ne peut être redéclarée", async function () {
      const { traceLot, producteur, transporteur, distributeur } = await networkHelpers.loadFixture(lotLivreFixture);
      const avant = await traceLot.lireLot(REF);

      await expect(traceLot.connect(producteur).creerLot(REF)).to.be.revertedWithCustomError(
        traceLot,
        "LotDejaExistant",
      );
      await expect(traceLot.connect(transporteur).prendreEnCharge(REF)).to.be.revertedWithCustomError(
        traceLot,
        "EtapeHorsOrdre",
      );
      await expect(traceLot.connect(distributeur).receptionner(REF)).to.be.revertedWithCustomError(
        traceLot,
        "EtapeHorsOrdre",
      );

      expect(await traceLot.lireLot(REF)).to.deep.equal(avant);
    });

    it("le retrait d'un rôle ne modifie pas les étapes déjà déclarées", async function () {
      const { traceLot, producteur, PRODUCTEUR_ROLE } = await networkHelpers.loadFixture(lotCreeFixture);
      const avant = await traceLot.lireLot(REF);
      await traceLot.revokeRole(PRODUCTEUR_ROLE, producteur.address);
      expect(await traceLot.lireLot(REF)).to.deep.equal(avant);
    });
  });
});
