import { ethers } from "ethers";
import contrat from "../contrat.json";

export { contrat };

export const RPC_URL = import.meta.env.VITE_RPC_URL ?? "http://127.0.0.1:8545";

export const ETATS = ["Inexistant", "Créé", "En transit", "Livré"];

const fournisseurLecture = new ethers.JsonRpcProvider(RPC_URL, contrat.chainId, {
  staticNetwork: true,
});

export const contratLecture = new ethers.Contract(contrat.adresse, contrat.abi, fournisseurLecture);

export class ErreurLecture extends Error {}

export function referenceEnBytes32(reference) {
  const texte = reference.trim();
  if (texte === "") throw new ErreurLecture("Saisissez la référence d'un lot.");
  try {
    return ethers.encodeBytes32String(texte);
  } catch {
    throw new ErreurLecture("La référence ne doit pas dépasser 31 caractères.");
  }
}

export const MESSAGE_CONTRAT_ABSENT = `Aucun contrat TraceLot à l'adresse ${contrat.adresse} sur ce réseau. Redéployez-le avec npm run deploy:local.`;

export async function verifierContrat() {
  const code = await fournisseurLecture.getCode(contrat.adresse);
  if (code === "0x") throw new ErreurLecture(MESSAGE_CONTRAT_ABSENT);
}

export async function lireLot(reference) {
  const refLot = referenceEnBytes32(reference);
  await verifierContrat();

  const lot = await contratLecture.lireLot(refLot);
  return {
    reference: reference.trim(),
    etat: Number(lot.etat),
    etapes: [
      { nom: "Création", role: "Producteur", etat: 1, acteur: lot.producteur, date: Number(lot.dateCreation) },
      {
        nom: "Prise en charge",
        role: "Transporteur",
        etat: 2,
        acteur: lot.transporteur,
        date: Number(lot.datePriseEnCharge),
      },
      { nom: "Réception", role: "Distributeur", etat: 3, acteur: lot.distributeur, date: Number(lot.dateLivraison) },
    ],
  };
}

export const NOMS_ETAPES = ["", "Création", "Prise en charge", "Réception"];

const BLOCS_HISTORIQUE = 10000;

function texteReference(refLot) {
  try {
    return ethers.decodeBytes32String(refLot);
  } catch {
    return refLot;
  }
}

async function etapeDepuisJournal(journal) {
  const { refLot, acteur, nouvelEtat } = contratLecture.interface.parseLog(journal).args;
  const bloc = await fournisseurLecture.getBlock(journal.blockNumber);
  return {
    id: `${journal.transactionHash}-${journal.index}`,
    reference: texteReference(refLot),
    etat: Number(nouvelEtat),
    acteur,
    bloc: journal.blockNumber,
    position: journal.index,
    date: bloc ? Number(bloc.timestamp) : 0,
  };
}

export async function lireDernieresEtapes(nombre) {
  await verifierContrat();
  const dernierBloc = await fournisseurLecture.getBlockNumber();
  const journaux = await contratLecture.queryFilter(
    contratLecture.filters.EtapeDeclaree(),
    Math.max(0, dernierBloc - BLOCS_HISTORIQUE),
    dernierBloc,
  );
  return Promise.all(journaux.slice(-nombre).reverse().map(etapeDepuisJournal));
}

export function suivreEtapes(surEtape) {
  let actif = true;
  let enCours = false;
  let dernierBloc = null;

  async function verifier() {
    if (enCours) return;
    enCours = true;
    try {
      const blocCourant = await fournisseurLecture.getBlockNumber();
      if (dernierBloc === null || blocCourant < dernierBloc) {
        dernierBloc = blocCourant;
      } else if (blocCourant > dernierBloc) {
        const journaux = await contratLecture.queryFilter(
          contratLecture.filters.EtapeDeclaree(),
          dernierBloc + 1,
          blocCourant,
        );
        dernierBloc = blocCourant;
        for (const journal of journaux) {
          const etape = await etapeDepuisJournal(journal);
          if (actif) surEtape(etape);
        }
      }
    } catch {
      return;
    } finally {
      enCours = false;
    }
  }

  verifier();
  const minuteur = setInterval(verifier, 1000);
  return () => {
    actif = false;
    clearInterval(minuteur);
  };
}

export function formaterDate(secondes) {
  return new Date(secondes * 1000).toLocaleString("fr-FR");
}
