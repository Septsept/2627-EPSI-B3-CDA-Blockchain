import { ethers } from "ethers";
import { contrat, ETATS, ErreurLecture, MESSAGE_CONTRAT_ABSENT, RPC_URL } from "./contrat.js";

const interfaceContrat = new ethers.Interface(contrat.abi);

const LIBELLES_ROLES = {
  [ethers.ZeroHash]: "administrateur",
  [ethers.id("PRODUCTEUR_ROLE")]: "producteur",
  [ethers.id("TRANSPORTEUR_ROLE")]: "transporteur",
  [ethers.id("DISTRIBUTEUR_ROLE")]: "distributeur",
};

const ERREURS_RESEAU = ["NETWORK_ERROR", "SERVER_ERROR", "TIMEOUT", "UNKNOWN_ERROR"];

function libelleReference(refLot) {
  try {
    return `« ${ethers.decodeBytes32String(refLot)} »`;
  } catch {
    return "";
  }
}

function messageErreurContrat({ name, args }) {
  switch (name) {
    case "RoleManquant":
      return `Votre compte n'a pas le rôle ${LIBELLES_ROLES[args[1]] ?? "requis"} nécessaire pour cette étape.`;
    case "LotInconnu":
      return `Aucun lot ne porte la référence ${libelleReference(args[0])}.`;
    case "LotDejaExistant":
      return `Un lot porte déjà la référence ${libelleReference(args[0])}. Choisissez une autre référence.`;
    case "EtapeHorsOrdre":
      return `Étape refusée : le lot est « ${ETATS[Number(args[1])]} », il doit être « ${ETATS[Number(args[2])]} » pour cette action.`;
    case "ReferenceVide":
      return "La référence du lot ne peut pas être vide.";
    case "AccessControlUnauthorizedAccount":
      return `Votre compte n'a pas le rôle ${LIBELLES_ROLES[args[1]] ?? "requis"} nécessaire pour cette action.`;
    default:
      return `Le contrat a refusé l'opération (${name}).`;
  }
}

function trouverErreurContrat(erreur) {
  if (erreur?.revert?.name) return erreur.revert;
  const candidats = [erreur?.data, erreur?.error?.data, erreur?.info?.error?.data, erreur?.info?.error?.data?.data];
  for (const donnees of candidats) {
    if (typeof donnees !== "string" || !donnees.startsWith("0x")) continue;
    try {
      const decodee = interfaceContrat.parseError(donnees);
      if (decodee) return decodee;
    } catch {
      continue;
    }
  }
  return null;
}

export function messageErreur(erreur) {
  if (erreur instanceof ErreurLecture) return erreur.message;

  const erreurContrat = trouverErreurContrat(erreur);
  if (erreurContrat) return messageErreurContrat(erreurContrat);

  if (erreur?.code === "ACTION_REJECTED") {
    return "Signature refusée dans le wallet : la transaction n'a pas été envoyée.";
  }
  if (erreur?.code === 4001) {
    return "Demande refusée dans MetaMask.";
  }
  if (erreur?.code === -32002) {
    return "Une demande est déjà ouverte dans MetaMask : ouvrez l'extension pour y répondre.";
  }
  if (erreur?.code === "BAD_DATA") {
    return MESSAGE_CONTRAT_ABSENT;
  }
  if (erreur?.code === "INSUFFICIENT_FUNDS") {
    return "Fonds insuffisants sur ce compte pour payer les frais de la transaction.";
  }
  if (/nonce/i.test(erreur?.message ?? "")) {
    return "Le wallet utilise un historique d'un ancien réseau local. Dans MetaMask : Paramètres, Avancé, Effacer les données de l'onglet activité.";
  }
  if (ERREURS_RESEAU.includes(erreur?.code) || erreur instanceof TypeError) {
    return `Réseau injoignable (${RPC_URL}). Vérifiez que le nœud est démarré avec npm run node.`;
  }
  return `Erreur : ${erreur?.shortMessage ?? erreur?.message ?? erreur}`;
}
