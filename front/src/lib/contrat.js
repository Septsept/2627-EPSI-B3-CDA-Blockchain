import { ethers } from "ethers";
import contrat from "../contrat.json";

export { contrat };

export const RPC_URL = import.meta.env.VITE_RPC_URL ?? "http://127.0.0.1:8545";

export const ETATS = ["Inexistant", "Créé", "En transit", "Livré"];

export const fournisseurLecture = new ethers.JsonRpcProvider(RPC_URL, contrat.chainId, {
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

export function formaterDate(secondes) {
  return new Date(secondes * 1000).toLocaleString("fr-FR");
}
