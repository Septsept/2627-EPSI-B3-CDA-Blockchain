
import { useCallback, useEffect, useState } from "react";
import { BrowserProvider, Contract, isAddress } from "ethers";
import abi from "./contracts/TraceLot.abi.json";
import "./App.css";

const CONTRACT_ADDRESS = import.meta.env.VITE_TRACELOT_CONTRACT_ADDRESS;
const LOCAL_CHAIN_ID = 31337n;

const ROLE_NAMES = [
  "Producteur",
  "Transporteur",
  "Distributeur",
] as const;

type WalletInfo = {
  address: string;
  chainId: bigint;
  roles: string[];
  isAdmin: boolean;
};

function getErrorMessage(error: unknown): string {
  const err = error as {
    code?: number | string;
    shortMessage?: string;
    message?: string;
  };

  if (err.code === 4001 || err.code === "ACTION_REJECTED") {
    return "Vous avez refusé la demande dans MetaMask.";
  }

  if (err.code === "METAMASK_NOT_INSTALLED") {
    return "MetaMask n'est pas installé dans votre navigateur.";
  }

  if (err.code === "CONTRACT_NOT_CONFIGURED") {
    return "L'adresse du contrat n'est pas configurée.";
  }

  return err.shortMessage || err.message || "Une erreur inattendue est survenue.";
}

function App() {
  const [wallet, setWallet] = useState<WalletInfo | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const refreshWallet = useCallback(async () => {
    if (!window.ethereum) {
      setWallet(null);
      return;
    }

    try {
      const provider = new BrowserProvider(window.ethereum);
      const accounts = (await provider.send("eth_accounts", [])) as string[];

      if (accounts.length === 0) {
        setWallet(null);
        return;
      }

      const network = await provider.getNetwork();
      const address = accounts[0];

      let roles: string[] = [];
      let isAdmin = false;

      if (network.chainId === LOCAL_CHAIN_ID) {
        if (!CONTRACT_ADDRESS || !isAddress(CONTRACT_ADDRESS)) {
          throw Object.assign(
            new Error("Contract address not configured"),
            { code: "CONTRACT_NOT_CONFIGURED" }
          );
        }

        const contract = new Contract(
          CONTRACT_ADDRESS,
          abi,
          provider
        );

        const roleChecks = await Promise.all(
          ROLE_NAMES.map((_, index) =>
            contract.roles(address, index) as Promise<boolean>
          )
        );

        roles = ROLE_NAMES.filter((_, index) => roleChecks[index]);

        const adminAddress = await contract.admin();
        isAdmin = adminAddress.toLowerCase() === address.toLowerCase();
      }

      setWallet({
        address,
        chainId: network.chainId,
        roles,
        isAdmin,
      });

      setError("");
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }, []);

  const connectWallet = async () => {
    if (!window.ethereum) {
      setError("MetaMask n'est pas installé dans votre navigateur.");
      return;
    }

    try {
      setLoading(true);
      setError("");

      const provider = new BrowserProvider(window.ethereum);
      await provider.send("eth_requestAccounts", []);

      await refreshWallet();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const disconnectWallet = () => {
    // Cela déconnecte l'interface, pas les permissions MetaMask.
    setWallet(null);
    setError("");
  };

  useEffect(() => {
    let active = true;

    // Vérifier le portefeuille après l'exécution de l'effet.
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
                {isCorrectNetwork
                  ? "Hardhat Local"
                  : "Réseau incorrect"}
              </strong>
            </div>

            {isCorrectNetwork && (
              <>
                <div className="account-info">
                  <span className="info-label">Rôles attribués</span>
                  <div className="roles">
                    {wallet.isAdmin && (
                      <span className="role admin">Administrateur</span>
                    )}

                    {wallet.roles.length > 0 ? (
                      wallet.roles.map((role) => (
                        <span className="role" key={role}>
                          {role}
                        </span>
                      ))
                    ) : (
                      <span className="no-role">
                        Aucun rôle attribué
                      </span>
                    )}
                  </div>
                </div>
              </>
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

      <footer>
        <p>TraceLot · Projet Blockchain EPSI · 2026</p>
      </footer>
    </main>
  );
}

export default App;
