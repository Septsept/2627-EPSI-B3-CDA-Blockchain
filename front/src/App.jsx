import { useCallback, useState } from "react";
import { contrat, RPC_URL } from "./lib/contrat.js";
import { useWallet } from "./actions/useWallet.js";
import ConnexionWallet from "./actions/ConnexionWallet.jsx";
import DeclarationEtape from "./actions/DeclarationEtape.jsx";
import Consultation from "./views/Consultation.jsx";
import EtapesEnDirect from "./views/EtapesEnDirect.jsx";

export default function App() {
  const wallet = useWallet();
  const [demande, setDemande] = useState(null);
  const [etapeEnDirect, setEtapeEnDirect] = useState(null);
  const surNouvelleEtape = useCallback((etape) => setEtapeEnDirect(etape), []);

  return (
    <div className="page">
      <header className="entete">
        <div>
          <h1>TraceLot</h1>
          <p className="sous-titre">Registre de traçabilité des lots</p>
        </div>
        <dl className="infos-reseau">
          <div>
            <dt>Contrat</dt>
            <dd className="adresse">{contrat.adresse}</dd>
          </div>
          <div>
            <dt>Réseau</dt>
            <dd>
              {RPC_URL} · chaîne {contrat.chainId}
            </dd>
          </div>
        </dl>
      </header>

      <main>
        <section className="section">
          <h2 className="titre-section">Déclarer une étape</h2>
          <p className="aide">Chaque déclaration est signée avec votre wallet et devient définitive.</p>
          <div className="pile">
            <ConnexionWallet wallet={wallet} />
            <DeclarationEtape wallet={wallet} surConfirmation={(reference) => setDemande({ reference })} />
          </div>
        </section>

        <section className="section">
          <h2 className="titre-section">Consulter un lot</h2>
          <p className="aide">Lecture libre et gratuite, sans wallet.</p>
          <Consultation demande={demande} etapeEnDirect={etapeEnDirect} />
        </section>

        <section className="section">
          <h2 className="titre-section">Dernières étapes déclarées</h2>
          <p className="aide">Activité du registre en direct, sans recharger la page. Cliquez sur un lot pour le consulter.</p>
          <div className="pile">
            <EtapesEnDirect surSelection={(reference) => setDemande({ reference })} surNouvelleEtape={surNouvelleEtape} />
          </div>
        </section>
      </main>
    </div>
  );
}
