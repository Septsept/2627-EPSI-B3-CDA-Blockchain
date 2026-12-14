
import {
  BrowserProvider,
  Contract,
  Interface,
  isAddress,
  type TransactionResponse,
} from "ethers";

import abi from "../contracts/TraceLot.abi.json";

export const LOCAL_CHAIN_ID = 31337n;

export const ROLE_NAMES = [
  "Producteur",
  "Transporteur",
  "Distributeur",
] as const;

export type Role = 0 | 1 | 2;

export type WalletInfo = {
  address: string;
  chainId: bigint;
  roles: Role[];
  isAdmin: boolean;
};

const CONTRACT_ADDRESS = import.meta.env.VITE_TRACELOT_CONTRACT_ADDRESS;
const contractInterface = new Interface(abi);

export function getContractAddress(): string {
  if (!CONTRACT_ADDRESS || !isAddress(CONTRACT_ADDRESS)) {
    throw new Error("Adresse du contrat absente ou invalide. Vérifiez le fichier .env.");
  }

  return CONTRACT_ADDRESS;
}

export function getBrowserProvider(): BrowserProvider {
  if (!window.ethereum) {
    throw new Error("MetaMask n'est pas installé.");
  }

  return new BrowserProvider(window.ethereum);
}

export async function requestWalletConnection(): Promise<string> {
  const provider = getBrowserProvider();
  const accounts = await provider.send("eth_requestAccounts", []);

  if (!accounts.length) {
    throw new Error("Aucun compte MetaMask disponible.");
  }

  return accounts[0] as string;
}

function getReadOnlyContract(provider: BrowserProvider): Contract {
  return new Contract(getContractAddress(), abi, provider);
}

async function getWritableContract(): Promise<Contract> {
  const provider = getBrowserProvider();
  const network = await provider.getNetwork();

  if (network.chainId !== LOCAL_CHAIN_ID) {
    throw new Error("Veuillez sélectionner le réseau local Hardhat (Chain ID 31337).");
  }

  const signer = await provider.getSigner();
  return new Contract(getContractAddress(), abi, signer);
}

export async function readWalletInfo(
  provider: BrowserProvider,
  address: string,
): Promise<WalletInfo> {
  const network = await provider.getNetwork();

  if (network.chainId !== LOCAL_CHAIN_ID) {
    return {
      address,
      chainId: network.chainId,
      roles: [],
      isAdmin: false,
    };
  }

  const contract = getReadOnlyContract(provider);

  const [adminAddress, ...roleChecks] = await Promise.all([
    contract.admin() as Promise<string>,
    ...ROLE_NAMES.map((_, index) =>
      contract.roles(address, index) as Promise<boolean>
    ),
  ]);

  const roles = roleChecks.reduce<Role[]>((result, hasRole, index) => {
    if (hasRole) result.push(index as Role);
    return result;
  }, []);

  return {
    address,
    chainId: network.chainId,
    roles,
    isAdmin: adminAddress.toLowerCase() === address.toLowerCase(),
  };
}

async function executeRoleTransaction(
  method: "attribuerRole" | "retirerRole",
  address: string,
  role: Role,
): Promise<TransactionResponse> {
  if (!isAddress(address)) {
    throw new Error("Adresse Ethereum invalide.");
  }

  const contract = await getWritableContract();
  return contract[method](address, role) as Promise<TransactionResponse>;
}

export function assignRole(
  address: string,
  role: Role,
): Promise<TransactionResponse> {
  return executeRoleTransaction("attribuerRole", address, role);
}

export function removeRole(
  address: string,
  role: Role,
): Promise<TransactionResponse> {
  return executeRoleTransaction("retirerRole", address, role);
}

function extractErrorData(error: unknown): string | undefined {
  if (!error || typeof error !== "object") return undefined;

  const value = error as {
    data?: unknown;
    error?: { data?: unknown };
    info?: { error?: { data?: unknown } };
  };

  if (typeof value.data === "string") return value.data;
  if (typeof value.error?.data === "string") return value.error.data;
  if (typeof value.info?.error?.data === "string") {
    return value.info.error.data;
  }

  return undefined;
}

export function getErrorMessage(error: unknown): string {
  const message =
    error instanceof Error ? error.message : String(error);

  if (message.includes("ACTION_REJECTED")) {
    return "Transaction refusée dans MetaMask.";
  }

  if (message.includes("MetaMask n'est pas installé")) {
    return message;
  }

  if (message.includes("Adresse du contrat absente")) {
    return message;
  }

  const data = extractErrorData(error);

  if (data) {
    try {
      const parsedError = contractInterface.parseError(data);

      if (parsedError) {
        switch (parsedError.name) {
          case "NonAutorise":
            return "Vous n'avez pas les autorisations nécessaires.";
          case "RoleManquant":
            return "Vous ne possédez pas le rôle requis.";
          case "LotInconnu":
            return "Ce lot n'existe pas.";
          case "LotDejaExistant":
            return "Ce lot existe déjà.";
          case "EtapeHorsOrdre":
            return "Cette opération n'est pas autorisée à cette étape.";
        }
      }
    } catch {
      // L'erreur ne correspond pas à une erreur personnalisée du contrat.
    }
  }

  return message || "Une erreur inattendue est survenue.";
}
