import { useState } from "react";
import { contrat } from "../lib/contrat.js";
import { basculerSurLeBonReseau, ROLES } from "../lib/wallet.js";
import { messageErreur } from "../lib/erreurs.js";

export default function ConnexionWallet({ wallet }) {
  const { compte, roles, rolesCharges, bonReseau, erreur, connexionEnCours, connecter, setErreur } = wallet;
  const [bascule, setBascule] = useState(false);

  async function basculer() {
    setErreur("");
    setBascule(true);
    try {
      await basculerSurLeBonReseau();
    } catch (e) {
      setErreur(messageErreur(e));
    } finally {
      setBascule(false);
    }
  }

  const rolesDuCompte = ROLES.filter(({ cle }) => roles[cle]);

  return (
    <section className="carte">
      {!compte ? (
        <div className="wallet-deconnecte">
          <p>Connectez MetaMask pour déclarer une étape.</p>
          <button type="button" onClick={connecter} disabled={connexionEnCours}>
            {connexionEnCours ? "Connexion…" : "Connecter MetaMask"}
          </button>
        </div>
      ) : (
        <dl className="wallet-infos">
          <div>
            <dt>Compte connecté</dt>
            <dd className="adresse">{compte}</dd>
          </div>
          <div>
            <dt>Rôle</dt>
            <dd className="liste-roles">
              {!rolesCharges ? (
                <span className="badge badge-neutre">Lecture des rôles…</span>
              ) : rolesDuCompte.length === 0 ? (
                <span className="badge badge-neutre">Aucun rôle</span>
              ) : (
                rolesDuCompte.map(({ cle, libelle }) => (
                  <span key={cle} className={`badge badge-role-${cle}`}>
                    {libelle}
                  </span>
                ))
              )}
            </dd>
          </div>
        </dl>
      )}

      {compte && !bonReseau && (
        <div className="alerte alerte-action" role="alert">
          <span>MetaMask n'est pas sur le réseau du contrat (chaîne {contrat.chainId}).</span>
          <button type="button" onClick={basculer} disabled={bascule}>
            {bascule ? "Changement…" : "Changer de réseau"}
          </button>
        </div>
      )}

      {erreur && (
        <p className="alerte" role="alert">
          {erreur}
        </p>
      )}
    </section>
  );
}
