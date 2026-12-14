import { ETATS, formaterDate } from "../lib/contrat.js";

export default function HistoriqueLot({ lot }) {
  return (
    <section className="carte">
      <div className="carte-entete">
        <div>
          <p className="etiquette">Lot</p>
          <h2>{lot.reference}</h2>
        </div>
        <span className={`badge badge-etat-${lot.etat}`}>{ETATS[lot.etat]}</span>
      </div>

      <ol className="frise">
        {lot.etapes.map((etape) => {
          const franchie = lot.etat >= etape.etat;
          return (
            <li key={etape.etat} className={franchie ? "etape franchie" : "etape"}>
              <span className="pastille" />
              <div className="etape-contenu">
                <p className="etape-titre">
                  {etape.nom} <span className="etape-role">· {etape.role}</span>
                </p>
                {franchie ? (
                  <>
                    <p className="adresse" title={etape.acteur}>
                      {etape.acteur}
                    </p>
                    <p className="date">{formaterDate(etape.date)}</p>
                  </>
                ) : (
                  <p className="date">Pas encore déclarée</p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
