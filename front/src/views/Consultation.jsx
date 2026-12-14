import { useEffect, useRef, useState } from "react";
import { lireLot } from "../lib/contrat.js";
import { messageErreur } from "../lib/erreurs.js";
import HistoriqueLot from "./HistoriqueLot.jsx";

export default function Consultation({ demande, etapeEnDirect }) {
  const [reference, setReference] = useState("");
  const [lot, setLot] = useState(null);
  const [erreur, setErreur] = useState("");
  const [chargement, setChargement] = useState(false);
  const derniereRecherche = useRef(0);

  async function chercher(texte) {
    const numero = ++derniereRecherche.current;
    setChargement(true);
    setErreur("");
    setLot(null);
    try {
      const resultat = await lireLot(texte);
      if (numero === derniereRecherche.current) setLot(resultat);
    } catch (e) {
      if (numero === derniereRecherche.current) setErreur(messageErreur(e));
    } finally {
      if (numero === derniereRecherche.current) setChargement(false);
    }
  }

  useEffect(() => {
    if (!demande) return;
    setReference(demande.reference);
    chercher(demande.reference);
  }, [demande]);

  const referenceAffichee = lot?.reference;

  useEffect(() => {
    if (etapeEnDirect && etapeEnDirect.reference === referenceAffichee) chercher(referenceAffichee);
  }, [etapeEnDirect]);

  function rechercher(evenement) {
    evenement.preventDefault();
    chercher(reference);
  }

  return (
    <div className="consultation">
      <form className="recherche" onSubmit={rechercher}>
        <label htmlFor="reference">Référence du lot</label>
        <div className="recherche-ligne">
          <input
            id="reference"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="LOT-2026-0001"
            maxLength={31}
            autoComplete="off"
          />
          <button type="submit" disabled={chargement}>
            {chargement ? "Recherche…" : "Rechercher"}
          </button>
        </div>
      </form>

      {erreur && (
        <p className="alerte" role="alert">
          {erreur}
        </p>
      )}
      {lot && <HistoriqueLot lot={lot} />}
    </div>
  );
}
