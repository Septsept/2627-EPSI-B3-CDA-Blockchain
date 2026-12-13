import { ethers } from "ethers";
import { contrat, contratLecture, RPC_URL } from "./contrat.js";

export const CHAINE_ATTENDUE = `0x${contrat.chainId.toString(16)}`;

export const ROLES = [
  { cle: "admin", libelle: "Administrateur", fonctionRole: "DEFAULT_ADMIN_ROLE" },
  { cle: "producteur", libelle: "Producteur", fonctionRole: "PRODUCTEUR_ROLE" },
  { cle: "transporteur", libelle: "Transporteur", fonctionRole: "TRANSPORTEUR_ROLE" },
  { cle: "distributeur", libelle: "Distributeur", fonctionRole: "DISTRIBUTEUR_ROLE" },
];

export function walletDisponible() {
  return typeof window !== "undefined" && Boolean(window.ethereum);
}

export async function lireRoles(compte) {
  const resultats = await Promise.all(
    ROLES.map(async ({ cle, fonctionRole }) => {
      const role = await contratLecture[fonctionRole]();
      return [cle, await contratLecture.hasRole(role, compte)];
    }),
  );
  return Object.fromEntries(resultats);
}

export async function basculerSurLeBonReseau() {
  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: CHAINE_ATTENDUE }],
    });
  } catch (erreur) {
    if (erreur?.code !== 4902) throw erreur;
    await window.ethereum.request({
      method: "wallet_addEthereumChain",
      params: [
        {
          chainId: CHAINE_ATTENDUE,
          chainName: "Hardhat local",
          rpcUrls: [RPC_URL],
          nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
        },
      ],
    });
  }
}

export async function contratSigne(compte) {
  const fournisseur = new ethers.BrowserProvider(window.ethereum);
  const signataire = await fournisseur.getSigner(compte);
  return new ethers.Contract(contrat.adresse, contrat.abi, signataire);
}
