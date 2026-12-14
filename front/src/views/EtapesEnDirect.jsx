import { useEffect, useState } from "react";
import { ETATS, formaterDate, lireDernieresEtapes, NOMS_ETAPES, suivreEtapes } from "../lib/contrat.js";
import { messageErreur } from "../lib/erreurs.js";

const NOMBRE_AFFICHE = 10;

function plusRecenteEnPremier(a, b) {
  return b.bloc - a.bloc || b.position - a.position;
}

function fusionner(etapes, nouvelles) {
  const parId = new Map(etapes.map((etape) => [etape.id, etape]));
  nouvelles.forEach((etape) => parId.set(etape.id, etape));
  return [...parId.values()].sort(plusRecenteEnPremier).slice(0, NOMBRE_AFFICHE);
}

function adresseCourte(adresse) {
  return `${adresse.slice(0, 6)}…${adresse.slice(-4)}`;
}

export default function EtapesEnDirect({ surSelection, surNouvelleEtape }) {
  const [etapes, setEtapes] = useState([]);
  const [nouvelles, setNouvelles] = useState(new Set());
  const [erreur, setErreur] = useState("");
  const [chargement, setChargement] = useState(true);

  useEffect(() => {
    let actif = true;

    lireDernieresEtapes(NOMBRE_AFFICHE)
      .then((historique) => actif && setEtapes((etapesActuelles) => fusionner(etapesActuelles, historique)))
      .catch((e) => actif && setErreur(messageErreur(e)))
      .finally(() => actif && setChargement(false));

    const arreter = suivreEtapes((etape) => {
      if (!actif) return;
      setErreur("");
      setEtapes((etapesActuelles) => fusionner(etapesActuelles, [etape]));
      setNouvelles((ids) => new Set(ids).add(etape.id));
      surNouvelleEtape(etape);
    });

    return () => {
      actif = false;
      arreter();
    };
  }, [surNouvelleEtape]);

  return (
    <section className="carte">
      <div className="direct-entete">
        <span className="direct-pastille" aria-hidden="true" />
        <span>Mise à jour automatique à chaque nouvelle étape</span>
      </div>

      {erreur && (
        <p className="alerte" role="alert">
          {erreur}
        </p>
      )}

      {!erreur && chargement && <p className="aide">Chargement des dernières étapes…</p>}
      {!erreur && !chargement && etapes.length === 0 && (
        <p className="aide">Aucune étape déclarée pour le moment.</p>
      )}

      {etapes.length > 0 && (
        <ol className="flux" aria-live="polite">
          {etapes.map((etape) => (
            <li key={etape.id} className={nouvelles.has(etape.id) ? "flux-ligne flux-nouvelle" : "flux-ligne"}>
              <span className={`badge badge-etat-${etape.etat}`}>{ETATS[etape.etat]}</span>
              <div className="flux-contenu">
                <button type="button" className="lien" onClick={() => surSelection(etape.reference)}>
                  {etape.reference}
                </button>
                <p className="date">
                  {NOMS_ETAPES[etape.etat]} par <span title={etape.acteur}>{adresseCourte(etape.acteur)}</span> ·
                  bloc {etape.bloc} · {formaterDate(etape.date)}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
