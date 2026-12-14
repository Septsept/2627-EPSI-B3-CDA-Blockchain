import { useEffect, useMemo, useState } from "react";
import { contratLecture, referenceEnBytes32, verifierContrat } from "../lib/contrat.js";
import { contratSigne } from "../lib/wallet.js";
import { messageErreur } from "../lib/erreurs.js";
import SuiviTransaction from "./SuiviTransaction.jsx";

const ACTIONS = [
  { fonction: "creerLot", libelle: "Créer un lot", role: "producteur" },
  { fonction: "prendreEnCharge", libelle: "Prendre en charge", role: "transporteur" },
  { fonction: "receptionner", libelle: "Réceptionner", role: "distributeur" },
];

export default function DeclarationEtape({ wallet, surConfirmation }) {
  const { compte, roles, rolesCharges, bonReseau } = wallet;
  const actionsPermises = useMemo(() => ACTIONS.filter(({ role }) => roles[role]), [roles]);

  const [fonction, setFonction] = useState("");
  const [reference, setReference] = useState("");
  const [transaction, setTransaction] = useState(null);

  useEffect(() => {
    setTransaction(null);
  }, [compte]);

  useEffect(() => {
    if (!actionsPermises.some((action) => action.fonction === fonction)) {
      setFonction(actionsPermises[0]?.fonction ?? "");
    }
  }, [actionsPermises, fonction]);

  const enCours = ["verification", "signature", "attente"].includes(transaction?.statut);

  async function declarer(evenement) {
    evenement.preventDefault();
    const action = ACTIONS.find((a) => a.fonction === fonction);
    const texte = reference.trim();
    setTransaction({ statut: "verification", action: action.libelle, reference: texte });
    try {
      const refLot = referenceEnBytes32(texte);
      await verifierContrat();
      await contratLecture[fonction].staticCall(refLot, { from: compte });

      setTransaction((t) => ({ ...t, statut: "signature" }));
      const contrat = await contratSigne(compte);
      const tx = await contrat[fonction](refLot);

      setTransaction((t) => ({ ...t, statut: "attente", hash: tx.hash }));
      const recu = await tx.wait();

      setTransaction((t) => ({ ...t, statut: "confirmee", hash: recu.hash, bloc: recu.blockNumber }));
      surConfirmation(texte);
    } catch (e) {
      setTransaction((t) => ({ ...t, statut: "refusee", message: messageErreur(e) }));
    }
  }

  if (!compte || !rolesCharges) return null;

  if (actionsPermises.length === 0) {
    return (
      <section className="carte">
        <p className="aide">
          Ce compte n'a aucun rôle métier. Demandez à l'administrateur du consortium de vous attribuer le rôle de
          producteur, transporteur ou distributeur.
        </p>
      </section>
    );
  }

  return (
    <section className="carte">
      <form className="declaration" onSubmit={declarer}>
        <fieldset className="choix-actions" disabled={enCours}>
          <legend>Étape à déclarer</legend>
          {actionsPermises.map((action) => (
            <label key={action.fonction} className="choix">
              <input
                type="radio"
                name="action"
                value={action.fonction}
                checked={fonction === action.fonction}
                onChange={() => setFonction(action.fonction)}
              />
              {action.libelle}
            </label>
          ))}
        </fieldset>

        <label htmlFor="reference-declaration">Référence du lot</label>
        <div className="recherche-ligne">
          <input
            id="reference-declaration"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="LOT-2026-0004"
            maxLength={31}
            autoComplete="off"
            disabled={enCours}
          />
          <button type="submit" disabled={enCours || !bonReseau || !fonction}>
            Déclarer
          </button>
        </div>
        {!bonReseau && <p className="aide">Changez de réseau dans MetaMask pour pouvoir déclarer une étape.</p>}
      </form>

      {transaction && <SuiviTransaction transaction={transaction} />}
    </section>
  );
}
