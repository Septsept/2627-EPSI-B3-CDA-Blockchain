
import { useCallback, useEffect, useRef, useState } from "react";
import { isAddress, type BrowserProvider, type TransactionResponse } from "ethers";

import {
  assignRole,
  computeFileFingerprint,
  createLot,
  getBrowserProvider,
  getErrorMessage,
  LOCAL_CHAIN_ID,
  NO_FINGERPRINT,
  readLot,
  readRecentSteps,
  readWalletInfo,
  receiveLot,
  removeRole,
  requestWalletConnection,
  ROLE_NAMES,
  takeChargeOfLot,
  watchSteps,
  type LotInfo,
  type Role,
  type StepEvent,
  type WalletInfo,
} from "./services/traceLot";

import "./App.css";

const LOT_STATES = [
  "Inexistant",
  "Créé",
  "En transit",
  "Livré",
];

function formatDate(timestamp: bigint): string {
  if (timestamp === 0n) return "Non renseignée";

  return new Date(Number(timestamp) * 1000).toLocaleString("fr-FR");
}

function shortAddress(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

// Document choisi localement : seul son nom et son empreinte sont conservés.
type LocalDocument = { name: string; fingerprint: string };

// Suivi d'une transaction (EF-11, ENF-09) : signature, confirmation, résultat.
type TxStatus = {
  context: "role" | "lot";
  label: string;
  phase: "signature" | "pending" | "confirmed" | "refused";
  hash?: string;
  blockNumber?: number;
  message?: string;
};

function TransactionStatus({ status }: { status: TxStatus }) {
  const className =
    status.phase === "confirmed"
      ? "tx-status confirmed"
      : status.phase === "refused"
        ? "tx-status refused"
        : "tx-status pending";

  return (
    <div className={className} role="status" aria-live="polite">
      <strong>
        {status.label} :{" "}
        {status.phase === "signature" && "en attente de signature dans MetaMask…"}
        {status.phase === "pending" && "transaction envoyée, en attente de confirmation…"}
        {status.phase === "confirmed" && "transaction confirmée."}
        {status.phase === "refused" && "transaction refusée."}
      </strong>
      {status.message && <span>{status.message}</span>}
      {status.hash && (
        <span>
          Hash de la transaction : <code>{status.hash}</code>
        </span>
      )}
      {status.blockNumber !== undefined && (
        <span>Numéro de bloc : {status.blockNumber}</span>
      )}
    </div>
  );
}

function App() {
  const [wallet, setWallet] = useState<WalletInfo | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [targetAddress, setTargetAddress] = useState("");
  const [selectedRole, setSelectedRole] = useState<Role>(0);

  const [lotReference, setLotReference] = useState("");
  const [lot, setLot] = useState<LotInfo | null>(null);
  const [lotMessage, setLotMessage] = useState("");
  const [lotError, setLotError] = useState("");
  const [txStatus, setTxStatus] = useState<TxStatus | null>(null);

  // Empreinte de document (EF-09, EF-15)
  const [lotDocument, setLotDocument] = useState<LocalDocument | null>(null);
  const [documentInputKey, setDocumentInputKey] = useState(0);
  const [verification, setVerification] = useState<
    (LocalDocument & { matches: boolean }) | null
  >(null);

  // Étapes en direct (EF-14)
  const [steps, setSteps] = useState<StepEvent[]>([]);
  const [liveListening, setLiveListening] = useState(false);
  const [liveError, setLiveError] = useState("");
  const lotReferenceRef = useRef("");

  const refreshWallet = useCallback(async () => {
    if (!window.ethereum) {
      setWallet(null);
      return;
    }

    try {
      const provider: BrowserProvider = getBrowserProvider();
      const accounts = (await provider.send("eth_accounts", [])) as string[];

      if (accounts.length === 0) {
        setWallet(null);
        return;
      }

      const info = await readWalletInfo(provider, accounts[0]);
      setWallet(info);
      setError("");
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }, []);

  const connectWallet = async () => {
    try {
      setLoading(true);
      setError("");

      await requestWalletConnection();
      await refreshWallet();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const disconnectWallet = () => {
    setWallet(null);
    setError("");
  };

  // Envoie une transaction et affiche chaque phase : signature, attente, résultat.
  const runTransaction = async (
    context: TxStatus["context"],
    label: string,
    send: () => Promise<TransactionResponse>,
    onConfirmed: () => Promise<void>,
  ) => {
    setLoading(true);
    setError("");
    setLotError("");
    setLotMessage("");
    setTxStatus({ context, label, phase: "signature" });

    let hash: string | undefined;

    try {
      const transaction = await send();
      hash = transaction.hash;
      setTxStatus({ context, label, phase: "pending", hash });

      const receipt = await transaction.wait();
      setTxStatus({
        context,
        label,
        phase: "confirmed",
        hash,
        blockNumber: receipt?.blockNumber,
      });
    } catch (err) {
      setTxStatus({
        context,
        label,
        phase: "refused",
        hash,
        message: getErrorMessage(err),
      });
      setLoading(false);
      return;
    }

    // Actualisation des données affichées après confirmation.
    try {
      await onConfirmed();
    } catch (err) {
      setLotError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleRoleChange = (action: "assign" | "remove") => {
    const roleName = ROLE_NAMES[selectedRole];

    return runTransaction(
      "role",
      action === "assign"
        ? `Attribution du rôle ${roleName}`
        : `Retrait du rôle ${roleName}`,
      () =>
        action === "assign"
          ? assignRole(targetAddress, selectedRole)
          : removeRole(targetAddress, selectedRole),
      async () => {
        setTargetAddress("");
        await refreshWallet();
      },
    );
  };

  const handleLotLookup = async () => {
    try {
      setLoading(true);
      setLotError("");
      setLotMessage("");

      const result = await readLot(lotReference);
      setLot(result);

      if (result) {
        setLotMessage("Lot trouvé.");
      } else {
        setLotMessage("Aucun lot ne correspond à cette référence.");
      }
    } catch (err) {
      setLot(null);
      setLotMessage("");
      setLotError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleLotAction = (action: "create" | "transport" | "receive") => {
    const reference = lotReference;

    const fingerprint = lotDocument?.fingerprint;

    const actions = {
      create: {
        label: "Création du lot",
        send: () => createLot(reference, fingerprint),
      },
      transport: {
        label: "Prise en charge du lot",
        send: () => takeChargeOfLot(reference),
      },
      receive: { label: "Réception du lot", send: () => receiveLot(reference) },
    };

    return runTransaction(
      "lot",
      actions[action].label,
      actions[action].send,
      async () => {
        if (action === "create") {
          setLotDocument(null);
          setDocumentInputKey((key) => key + 1);
        }

        const updatedLot = await readLot(reference);
        setLot(updatedLot);
        setLotMessage("Le lot a été actualisé.");
        await refreshWallet();
      },
    );
  };

  // Lit le fichier dans le navigateur et calcule son empreinte (EF-15).
  const handleDocumentSelected = async (
    file: File | undefined,
    mode: "create" | "verify",
  ) => {
    setLotError("");

    if (!file) {
      if (mode === "create") setLotDocument(null);
      else setVerification(null);
      return;
    }

    try {
      const fingerprint = await computeFileFingerprint(file);

      if (mode === "create") {
        setLotDocument({ name: file.name, fingerprint });
      } else {
        setVerification({
          name: file.name,
          fingerprint,
          matches: fingerprint.toLowerCase() === lot?.empreinte.toLowerCase(),
        });
      }
    } catch (err) {
      setLotError(getErrorMessage(err));
    }
  };

  useEffect(() => {
    lotReferenceRef.current = lotReference.trim();
  }, [lotReference]);

  // Historique récent puis écoute des nouvelles étapes, sans wallet (EF-14).
  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    const addSteps = (incoming: StepEvent[]) =>
      setSteps((current) => {
        const known = new Set(current.map((step) => step.key));
        return [...incoming.filter((step) => !known.has(step.key)), ...current]
          .sort((a, b) => b.blockNumber - a.blockNumber)
          .slice(0, 10);
      });

    const startListening = async () => {
      try {
        addSteps(await readRecentSteps());
        if (!active) return;

        const stop = await watchSteps((step) => {
          addSteps([step]);

          // Le lot affiché se met à jour sans recharger la page.
          if (step.reference === lotReferenceRef.current) {
            readLot(step.reference)
              .then((updated) => {
                if (active && updated) {
                  setLot(updated);
                  setLotMessage("Lot mis à jour en direct.");
                }
              })
              .catch(() => undefined);
          }
        });

        if (active) {
          unsubscribe = stop;
          setLiveListening(true);
          setLiveError("");
        } else {
          stop();
        }
      } catch (err) {
        if (active) setLiveError(getErrorMessage(err));
      }
    };

    void startListening();

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    let active = true;

    const initializeWallet = async () => {
      await Promise.resolve();

      if (active) {
        await refreshWallet();
      }
    };

    void initializeWallet();

    if (!window.ethereum) return;

    const handleWalletChange = () => {
      if (active) {
        void refreshWallet();
      }
    };

    window.ethereum.on("accountsChanged", handleWalletChange);
    window.ethereum.on("chainChanged", handleWalletChange);

    return () => {
      active = false;
      window.ethereum?.removeListener("accountsChanged", handleWalletChange);
      window.ethereum?.removeListener("chainChanged", handleWalletChange);
    };
  }, [refreshWallet]);

  const isCorrectNetwork = wallet?.chainId === LOCAL_CHAIN_ID;

  const hasRole = (role: Role) =>
    Boolean(isCorrectNetwork && wallet?.roles.includes(role));

  return (
    <main className="app">
      <header className="header">
        <div>
          <span className="logo">TraceLot</span>
          <p>Registre de traçabilité sur Ethereum</p>
        </div>

        <span className="network-badge">
          {wallet ? `Chain ID : ${wallet.chainId.toString()}` : "Non connecté"}
        </span>
      </header>

      <section className="welcome">
        <span className="eyebrow">TRAÇABILITÉ BLOCKCHAIN</span>
        <h1>Bienvenue sur TraceLot</h1>
        <p>
          Suivez les étapes de vos lots, de leur création jusqu'à leur livraison.
        </p>
      </section>

      <section className="wallet-card">
        <div className="section-heading">
          <div>
            <h2>Connexion du portefeuille</h2>
            <p>Connectez votre wallet MetaMask pour interagir avec le contrat.</p>
          </div>
          <span className="wallet-icon">ETH</span>
        </div>

        {!wallet ? (
          <button
            className="primary-button"
            onClick={connectWallet}
            disabled={loading}
          >
            {loading ? "Connexion en cours..." : "Connecter MetaMask"}
          </button>
        ) : (
          <>
            <div className="account-info">
              <span className="info-label">Adresse connectée</span>
              <strong>{wallet.address}</strong>
            </div>

            <div className="account-info">
              <span className="info-label">Réseau</span>
              <strong>
                {isCorrectNetwork ? "Hardhat Local" : "Réseau incorrect"}
              </strong>
            </div>

            {isCorrectNetwork && (
              <div className="account-info">
                <span className="info-label">Rôles attribués</span>
                <div className="roles">
                  {wallet.isAdmin && (
                    <span className="role admin">Administrateur</span>
                  )}

                  {wallet.roles.map((role) => (
                    <span className="role" key={role}>
                      {ROLE_NAMES[role]}
                    </span>
                  ))}

                  {!wallet.isAdmin && wallet.roles.length === 0 && (
                    <span className="no-role">Aucun rôle attribué</span>
                  )}
                </div>
              </div>
            )}

            <button className="secondary-button" onClick={disconnectWallet}>
              Déconnecter de l'application
            </button>
          </>
        )}

        {wallet && !isCorrectNetwork && (
          <p className="warning">
            Veuillez sélectionner le réseau Hardhat Local dans MetaMask.
            Son Chain ID doit être 31337.
          </p>
        )}

        {error && (
          <div className="error-message" role="alert">
            {error}
          </div>
        )}
      </section>

      {wallet?.isAdmin && isCorrectNetwork && (
        <section className="wallet-card admin-card">
          <div className="section-heading">
            <div>
              <h2>Gestion des rôles</h2>
              <p>Attribuez ou retirez un rôle à une adresse Ethereum.</p>
            </div>
          </div>

          <label htmlFor="target-address">Adresse Ethereum</label>
          <input
            id="target-address"
            type="text"
            value={targetAddress}
            onChange={(event) => setTargetAddress(event.target.value)}
            placeholder="0x..."
            disabled={loading}
          />

          {targetAddress.trim() && !isAddress(targetAddress) && (
            <p className="warning">
              Adresse invalide : saisissez « 0x » suivi de 40 caractères
              hexadécimaux (adresse d'un compte, pas une référence de lot).
            </p>
          )}

          <label htmlFor="selected-role">Rôle</label>
          <select
            id="selected-role"
            value={selectedRole}
            onChange={(event) =>
              setSelectedRole(Number(event.target.value) as Role)
            }
            disabled={loading}
          >
            {ROLE_NAMES.map((name, index) => (
              <option key={name} value={index}>
                {name}
              </option>
            ))}
          </select>

          <div className="role-actions">
            <button
              className="primary-button"
              onClick={() => void handleRoleChange("assign")}
              disabled={loading || !isAddress(targetAddress)}
            >
              Attribuer le rôle
            </button>

            <button
              className="secondary-button"
              onClick={() => void handleRoleChange("remove")}
              disabled={loading || !isAddress(targetAddress)}
            >
              Retirer le rôle
            </button>
          </div>

          {txStatus?.context === "role" && (
            <TransactionStatus status={txStatus} />
          )}
        </section>
      )}

      <section className="wallet-card lot-card">
        <div className="section-heading">
          <div>
            <h2>Consulter un lot</h2>
            <p>Recherchez un lot à partir de sa référence.</p>
          </div>
        </div>

        <label htmlFor="lot-reference">Référence du lot</label>
        <input
          id="lot-reference"
          type="text"
          value={lotReference}
          onChange={(event) => {
            setLotReference(event.target.value);
            setLot(null);
            setLotMessage("");
            setVerification(null);
          }}
          placeholder="Ex. LOT-2026-001"
          disabled={loading}
        />

        <button
          className="primary-button"
          onClick={() => void handleLotLookup()}
          disabled={loading || !lotReference.trim()}
        >
          {loading ? "Chargement..." : "Consulter le lot"}
        </button>

        {lotMessage && (
          <p className={lot ? "success-message" : "info-message"}>
            {lotMessage}
          </p>
        )}

        {lotError && (
          <div className="error-message" role="alert">
            {lotError}
          </div>
        )}

        {lot && (
          <div className="lot-details">
            <h3>État : {LOT_STATES[lot.etat] ?? "Inconnu"}</h3>

            <div className="lot-stage">
              <strong>1. Création</strong>
              <span>Producteur : {lot.producteur}</span>
              <span>Date : {formatDate(lot.dateCreation)}</span>
            </div>

            <div className="lot-stage">
              <strong>2. Prise en charge</strong>
              <span>
                Transporteur : {lot.transporteur === "0x0000000000000000000000000000000000000000"
                  ? "En attente"
                  : lot.transporteur}
              </span>
              <span>Date : {formatDate(lot.datePriseEnCharge)}</span>
            </div>

            <div className="lot-stage">
              <strong>3. Livraison</strong>
              <span>
                Distributeur : {lot.distributeur === "0x0000000000000000000000000000000000000000"
                  ? "En attente"
                  : lot.distributeur}
              </span>
              <span>Date : {formatDate(lot.dateLivraison)}</span>
            </div>

            <div className="lot-stage">
              <strong>Document du lot</strong>
              {lot.empreinte === NO_FINGERPRINT ? (
                <span>Aucun document associé à la création.</span>
              ) : (
                <>
                  <span>
                    Empreinte enregistrée : <code>{lot.empreinte}</code>
                  </span>

                  <label htmlFor="verify-document">Vérifier un document</label>
                  <input
                    id="verify-document"
                    type="file"
                    onChange={(event) =>
                      void handleDocumentSelected(event.target.files?.[0], "verify")
                    }
                  />
                  <span className="hint">
                    Le fichier est lu dans votre navigateur et n'est jamais envoyé.
                  </span>

                  {verification && (
                    <p
                      className={
                        verification.matches ? "success-message" : "error-message"
                      }
                    >
                      {verification.matches
                        ? `« ${verification.name} » est conforme : son empreinte correspond à celle du lot.`
                        : `« ${verification.name} » ne correspond pas : le document est différent de celui enregistré.`}
                    </p>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {wallet && isCorrectNetwork && (
          <div className="lot-actions">
            <h3>Actions disponibles</h3>

            {hasRole(0) && !lot && (
              <>
                <label htmlFor="lot-document">
                  Document du lot (facultatif, par exemple le bon de fabrication)
                </label>
                <input
                  key={documentInputKey}
                  id="lot-document"
                  type="file"
                  disabled={loading}
                  onChange={(event) =>
                    void handleDocumentSelected(event.target.files?.[0], "create")
                  }
                />
                <span className="hint">
                  Seule l'empreinte keccak256 est inscrite sur la chaîne ; le fichier
                  reste sur votre poste.
                </span>
                {lotDocument && (
                  <p className="info-message">
                    Empreinte de « {lotDocument.name} » : <code>{lotDocument.fingerprint}</code>
                  </p>
                )}

                <button
                  className="primary-button"
                  onClick={() => void handleLotAction("create")}
                  disabled={loading || !lotReference.trim()}
                >
                  Créer ce lot
                </button>
              </>
            )}

            {hasRole(1) && lot?.etat === 1 && (
              <button
                className="primary-button"
                onClick={() => void handleLotAction("transport")}
                disabled={loading}
              >
                Prendre en charge
              </button>
            )}

            {hasRole(2) && lot?.etat === 2 && (
              <button
                className="primary-button"
                onClick={() => void handleLotAction("receive")}
                disabled={loading}
              >
                Réceptionner le lot
              </button>
            )}

            {!hasRole(0) && !hasRole(1) && !hasRole(2) && (
              <p className="no-role">
                Aucun rôle métier attribué à ce portefeuille.
              </p>
            )}
          </div>
        )}

        {txStatus?.context === "lot" && <TransactionStatus status={txStatus} />}
      </section>

      <section className="wallet-card live-card">
        <div className="section-heading">
          <div>
            <h2>Activité en direct</h2>
            <p>Les nouvelles étapes déclarées s'affichent sans recharger la page.</p>
          </div>
          <span className={liveListening ? "live-badge on" : "live-badge"}>
            {liveListening ? "En direct" : "Hors ligne"}
          </span>
        </div>

        {liveError && (
          <div className="error-message" role="alert">
            {liveError}
          </div>
        )}

        {steps.length === 0 ? (
          <p className="no-role">Aucune étape déclarée pour le moment.</p>
        ) : (
          <ul className="live-list">
            {steps.map((step) => (
              <li key={step.key} className="live-item">
                <strong>{step.reference}</strong>
                <span className="role">{LOT_STATES[step.etat] ?? "Inconnu"}</span>
                <span>par {shortAddress(step.acteur)}</span>
                <span>bloc n° {step.blockNumber}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <footer>
        <p>TraceLot · Projet Blockchain EPSI · 2026</p>
      </footer>
    </main>
  );
}

export default App;
