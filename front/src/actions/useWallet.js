import { useEffect, useState } from "react";
import { CHAINE_ATTENDUE, lireRoles, walletDisponible } from "../lib/wallet.js";
import { messageErreur } from "../lib/erreurs.js";

const SANS_ROLE = { admin: false, producteur: false, transporteur: false, distributeur: false };

export function useWallet() {
  const [compte, setCompte] = useState("");
  const [chaine, setChaine] = useState("");
  const [rolesDuCompte, setRolesDuCompte] = useState({ compte: "", valeurs: SANS_ROLE });
  const [erreur, setErreur] = useState("");
  const [connexionEnCours, setConnexionEnCours] = useState(false);

  useEffect(() => {
    if (!compte) return;
    let actif = true;
    setErreur("");
    lireRoles(compte)
      .then((valeurs) => actif && setRolesDuCompte({ compte, valeurs }))
      .catch((e) => {
        if (!actif) return;
        setRolesDuCompte({ compte, valeurs: SANS_ROLE });
        setErreur(messageErreur(e));
      });
    return () => {
      actif = false;
    };
  }, [compte]);

  const rolesCharges = Boolean(compte) && rolesDuCompte.compte === compte;
  const roles = rolesCharges ? rolesDuCompte.valeurs : SANS_ROLE;

  useEffect(() => {
    if (!walletDisponible()) return;
    const ethereum = window.ethereum;

    const surComptes = (comptes) => setCompte(comptes[0] ?? "");
    const surChaine = (id) => setChaine(id);

    ethereum.request({ method: "eth_accounts" }).then(surComptes).catch(() => {});
    ethereum.request({ method: "eth_chainId" }).then(surChaine).catch(() => {});
    ethereum.on?.("accountsChanged", surComptes);
    ethereum.on?.("chainChanged", surChaine);

    return () => {
      ethereum.removeListener?.("accountsChanged", surComptes);
      ethereum.removeListener?.("chainChanged", surChaine);
    };
  }, []);

  async function connecter() {
    setErreur("");
    if (!walletDisponible()) {
      setErreur("MetaMask n'est pas installé dans ce navigateur.");
      return;
    }
    setConnexionEnCours(true);
    try {
      const comptes = await window.ethereum.request({ method: "eth_requestAccounts" });
      setCompte(comptes[0] ?? "");
      setChaine(await window.ethereum.request({ method: "eth_chainId" }));
    } catch (e) {
      setErreur(messageErreur(e));
    } finally {
      setConnexionEnCours(false);
    }
  }

  return {
    compte,
    chaine,
    roles,
    rolesCharges,
    erreur,
    connexionEnCours,
    bonReseau: chaine.toLowerCase() === CHAINE_ATTENDUE,
    connecter,
    setErreur,
  };
}
