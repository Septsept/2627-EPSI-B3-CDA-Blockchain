
import { useCallback, useEffect, useState } from "react";
import type { BrowserProvider } from "ethers";

import {
  assignRole,
  getBrowserProvider,
  getErrorMessage,
  LOCAL_CHAIN_ID,
  readWalletInfo,
  removeRole,
  requestWalletConnection,
  ROLE_NAMES,
  type Role,
  type WalletInfo,
} from "./services/traceLot";

import "./App.css";

function App() {
  const [wallet, setWallet] = useState<WalletInfo | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [targetAddress, setTargetAddress] = useState("");
  const [selectedRole, setSelectedRole] = useState<Role>(0);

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

  const handleRoleChange = async (action: "assign" | "remove") => {
    try {
      setLoading(true);
      setError("");

      const transaction =
        action === "assign"
          ? await assignRole(targetAddress, selectedRole as Role)
          : await removeRole(targetAddress, selectedRole as Role);

      await transaction.wait();
      await refreshWallet();

      setTargetAddress("");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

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

      window.ethereum?.removeListener(
        "accountsChanged",
        handleWalletChange
      );

      window.ethereum?.removeListener(
        "chainChanged",
        handleWalletChange
      );
    };
  }, [refreshWallet]);

  const isCorrectNetwork = wallet?.chainId === LOCAL_CHAIN_ID;

  return (
    <main className="app">
      <header className="header">
        <div>
          <span className="logo">TraceLot</span>
          <p>Registre de traçabilité sur Ethereum</p>
        </div>

        <span className="network-badge">
          {wallet
            ? `Chain ID : ${wallet.chainId.toString()}`
            : "Non connecté"}
        </span>
      </header>

      <section className="welcome">
        <span className="eyebrow">TRAÇABILITÉ BLOCKCHAIN</span>
        <h1>Bienvenue sur TraceLot</h1>
        <p>
          Suivez les étapes de vos lots, de leur création
          jusqu'à leur livraison.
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

                  {wallet.roles.length > 0 ? (
                    wallet.roles.map((role) => (
                      <span className="role" key={role}>
                        {ROLE_NAMES[role]}
                      </span>
                    ))
                  ) : (
                    <span className="no-role">Aucun rôle attribué</span>
                  )}
                </div>
              </div>
            )}

            <button
              className="secondary-button"
              onClick={disconnectWallet}
            >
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

          <label htmlFor="selected-role">Rôle</label>
          <select
            id="selected-role"
            value={selectedRole}
            onChange={(event) => setSelectedRole(Number(event.target.value) as Role)}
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
              disabled={loading || !targetAddress.trim()}
            >
              Attribuer le rôle
            </button>

            <button
              className="secondary-button"
              onClick={() => void handleRoleChange("remove")}
              disabled={loading || !targetAddress.trim()}
            >
              Retirer le rôle
            </button>
          </div>
        </section>
      )}

      <footer>
        <p>TraceLot · Projet Blockchain EPSI · 2026</p>
      </footer>
    </main>
  );
}

export default App;
