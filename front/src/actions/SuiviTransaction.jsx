const STATUTS = {
  verification: { libelle: "Vérification", texte: "Vérification de l'opération auprès du contrat…", classe: "attente" },
  signature: { libelle: "En attente de signature", texte: "Confirmez la transaction dans MetaMask.", classe: "attente" },
  attente: { libelle: "En attente", texte: "Transaction envoyée, en attente d'inclusion dans un bloc…", classe: "attente" },
  confirmee: { libelle: "Confirmée", texte: "La transaction est inscrite dans la blockchain.", classe: "confirmee" },
  refusee: { libelle: "Refusée", texte: "", classe: "refusee" },
};

export default function SuiviTransaction({ transaction }) {
  const statut = STATUTS[transaction.statut];

  return (
    <div className={`suivi suivi-${statut.classe}`} role="status" aria-live="polite">
      <div className="suivi-entete">
        <span className={`badge badge-statut-${statut.classe}`}>{statut.libelle}</span>
        <span className="suivi-action">
          {transaction.action} · {transaction.reference || "sans référence"}
        </span>
      </div>
      <p className="suivi-texte">{transaction.statut === "refusee" ? transaction.message : statut.texte}</p>
      {transaction.hash && (
        <dl className="suivi-details">
          <div>
            <dt>Hash</dt>
            <dd className="adresse">{transaction.hash}</dd>
          </div>
          {transaction.bloc !== undefined && (
            <div>
              <dt>Bloc</dt>
              <dd>{transaction.bloc}</dd>
            </div>
          )}
        </dl>
      )}
    </div>
  );
}
