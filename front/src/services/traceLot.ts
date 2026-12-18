
import {
    decodeBytes32String,
    encodeBytes32String,
    toUtf8Bytes,
    BrowserProvider,
    Contract,
    EventLog,
    Interface,
    isAddress,
    isError,
    isHexString,
    JsonRpcProvider,
    keccak256,
    Network,
    ZeroHash,
    type ContractEventPayload,
    type Provider,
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
const RPC_URL: string =
    import.meta.env.VITE_RPC_URL || "http://127.0.0.1:8545";
const contractInterface = new Interface(abi);

let rpcProvider: JsonRpcProvider | null = null;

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

function getReadOnlyContract(provider: Provider): Contract {
    return new Contract(getContractAddress(), abi, provider);
}

/**
 * Fournisseur de lecture (RG-08 : la consultation ne nécessite pas de wallet).
 * MetaMask est utilisé s'il est présent et déjà sur le réseau local ;
 * sinon, lecture directe sur le nœud RPC (VITE_RPC_URL).
 */
async function getReadProvider(): Promise<Provider> {
    if (window.ethereum) {
        try {
            const provider = new BrowserProvider(window.ethereum);
            const network = await provider.getNetwork();
            if (network.chainId === LOCAL_CHAIN_ID) return provider;
        } catch {
            // MetaMask indisponible : on bascule sur le nœud RPC.
        }
    }

    // Réseau fixé pour éviter une boucle de détection si le nœud est arrêté.
    rpcProvider ??= new JsonRpcProvider(RPC_URL, undefined, {
        staticNetwork: Network.from(LOCAL_CHAIN_ID),
        pollingInterval: 1000, // suivi des événements en direct (EF-14)
    });
    return rpcProvider;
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

/**
 * Recherche récursive dans l'objet d'erreur (ethers v6 / MetaMask imbriquent
 * les données à des profondeurs variables : data, error.data, info.error.data,
 * info.error.data.data, cause...).
 */
function findInError<T>(
    error: unknown,
    match: (value: Record<string, unknown>) => T | undefined,
    depth = 0,
): T | undefined {
    if (!error || typeof error !== "object" || depth > 6) return undefined;

    const value = error as Record<string, unknown>;
    const found = match(value);
    if (found !== undefined) return found;

    for (const key of ["data", "error", "info", "cause", "payload"]) {
        const result = findInError(value[key], match, depth + 1);
        if (result !== undefined) return result;
    }

    return undefined;
}

/** Nom et arguments de l'erreur personnalisée du contrat, s'il y en a une. */
function decodeContractError(
    error: unknown,
): { name: string; args: readonly unknown[] } | undefined {
    // Erreur déjà décodée par ethers (lecture via Contract).
    const revert = findInError(error, (value) => {
        const candidate = value.revert as
            | { name?: unknown; args?: readonly unknown[] }
            | null
            | undefined;
        return typeof candidate?.name === "string"
            ? { name: candidate.name, args: candidate.args ?? [] }
            : undefined;
    });
    if (revert) return revert;

    // Données brutes de revert (estimation de gas, envoi de transaction).
    return findInError(error, (value) => {
        if (!isHexString(value.data) || value.data.length < 10) return undefined;
        try {
            const parsed = contractInterface.parseError(value.data);
            return parsed ? { name: parsed.name, args: parsed.args } : undefined;
        } catch {
            return undefined;
        }
    });
}

function isUserRejection(error: unknown): boolean {
    if (isError(error, "ACTION_REJECTED")) return true;

    // Code EIP-1193 4001 renvoyé par MetaMask, parfois imbriqué.
    return Boolean(
        findInError(error, (value) => (value.code === 4001 ? true : undefined)),
    );
}

export function getErrorMessage(error: unknown): string {
    const message =
        error instanceof Error ? error.message : String(error);

    if (isUserRejection(error)) {
        return "Signature refusée dans MetaMask : la transaction n'a pas été envoyée.";
    }

    const contractError = decodeContractError(error);

    if (contractError) {
        switch (contractError.name) {
            case "NonAutorise":
                return "Action réservée à l'administrateur du contrat.";
            case "RoleManquant": {
                const role = ROLE_NAMES[Number(contractError.args[0])];
                return role
                    ? `Action refusée : le rôle ${role} est requis.`
                    : "Action refusée : vous ne possédez pas le rôle requis.";
            }
            case "LotInconnu":
                return "Ce lot n'existe pas : aucune référence correspondante.";
            case "LotDejaExistant":
                return "Un lot avec cette référence existe déjà.";
            case "EtapeHorsOrdre":
                return "Étape hors ordre : l'état actuel du lot ne permet pas cette opération.";
        }
    }

    if (isError(error, "CALL_EXCEPTION")) {
        return "La transaction a été rejetée par le contrat.";
    }

    if (isError(error, "BAD_DATA")) {
        return "Contrat introuvable à cette adresse sur ce réseau. Vérifiez le réseau et l'adresse du contrat.";
    }

    // Historique MetaMask d'une ancienne chaîne locale (nœud Hardhat redémarré).
    if (isError(error, "NONCE_EXPIRED") || /nonce too (high|low)/i.test(message)) {
        return "Nonce MetaMask désynchronisé (le réseau local a été redémarré). Dans MetaMask : Paramètres → Avancé → « Effacer les données de l'onglet Activité », puis réessayez.";
    }

    if (isError(error, "NETWORK_ERROR") || /failed to fetch/i.test(message)) {
        return "Impossible de joindre le nœud blockchain. Vérifiez que le réseau local est démarré.";
    }

    // Messages déjà rédigés en français par ce service (réseau, adresse...).
    return message || "Une erreur inattendue est survenue.";
}


export type LotInfo = {
    etat: number;
    producteur: string;
    dateCreation: bigint;
    transporteur: string;
    datePriseEnCharge: bigint;
    distributeur: string;
    dateLivraison: bigint;
    empreinte: string;
};

/** Empreinte « vide » : aucun document associé au lot. */
export const NO_FINGERPRINT = ZeroHash;

/**
 * Empreinte keccak256 d'un fichier, calculée dans le navigateur (EF-15) :
 * le fichier est lu localement et n'est jamais envoyé.
 */
export async function computeFileFingerprint(file: File): Promise<string> {
    const content = new Uint8Array(await file.arrayBuffer());
    return keccak256(content);
}

export function encodeLotReference(reference: string): string {
    const normalized = reference.trim();

    if (!normalized) {
        throw new Error("Veuillez saisir une référence de lot.");
    }

    if (toUtf8Bytes(normalized).length > 31) {
        throw new Error("La référence ne doit pas dépasser 31 octets UTF-8.");
    }

    return encodeBytes32String(normalized);
}

export async function readLot(reference: string): Promise<LotInfo | null> {
    const encodedReference = encodeLotReference(reference);
    const contract = getReadOnlyContract(await getReadProvider());

    try {
        const result = await contract.consulter(encodedReference);

        return {
            etat: Number(result.etat),
            producteur: result.producteur,
            dateCreation: BigInt(result.dateCreation),
            transporteur: result.transporteur,
            datePriseEnCharge: BigInt(result.datePriseEnCharge),
            distributeur: result.distributeur,
            dateLivraison: BigInt(result.dateLivraison),
            empreinte: result.empreinte as string,
        };
    } catch (error) {
        // Un lot inexistant n'est pas une erreur pour l'interface.
        if (decodeContractError(error)?.name === "LotInconnu") return null;

        throw error;
    }
}

export async function createLot(
    reference: string,
    fingerprint: string = NO_FINGERPRINT,
): Promise<TransactionResponse> {
    const contract = await getWritableContract();
    return contract.creerLot(
        encodeLotReference(reference),
        fingerprint,
    ) as Promise<TransactionResponse>;
}

export async function takeChargeOfLot(
    reference: string,
): Promise<TransactionResponse> {
    const contract = await getWritableContract();
    return contract.prendreEnCharge(
        encodeLotReference(reference),
    ) as Promise<TransactionResponse>;
}

export async function receiveLot(
    reference: string,
): Promise<TransactionResponse> {
    const contract = await getWritableContract();
    return contract.receptionner(
        encodeLotReference(reference),
    ) as Promise<TransactionResponse>;
}

// ---------- Étapes en direct (EF-14) ----------

export type StepEvent = {
    key: string;
    reference: string;
    acteur: string;
    etat: number;
    blockNumber: number;
    transactionHash: string;
};

function decodeLotReference(encoded: string): string {
    try {
        return decodeBytes32String(encoded);
    } catch {
        return encoded; // référence non textuelle : affichée en hexadécimal
    }
}

function toStepEvent(log: EventLog): StepEvent {
    const [refLot, acteur, nouvelEtat] = log.args;

    return {
        key: `${log.transactionHash}-${log.index}`,
        reference: decodeLotReference(refLot as string),
        acteur: acteur as string,
        etat: Number(nouvelEtat),
        blockNumber: log.blockNumber,
        transactionHash: log.transactionHash,
    };
}

/** Dernières étapes déclarées, de la plus récente à la plus ancienne. */
export async function readRecentSteps(limit = 10): Promise<StepEvent[]> {
    const provider = await getReadProvider();
    const contract = getReadOnlyContract(provider);
    const latest = await provider.getBlockNumber();

    // Fenêtre bornée pour rester raisonnable sur un réseau public.
    const logs = await contract.queryFilter(
        contract.filters.EtapeDeclaree(),
        Math.max(0, latest - 5000),
        latest,
    );

    return logs
        .filter((log): log is EventLog => log instanceof EventLog)
        .slice(-limit)
        .reverse()
        .map(toStepEvent);
}

/**
 * Écoute l'événement EtapeDeclaree ; renvoie la fonction de désabonnement.
 * Fonctionne sans wallet, comme la consultation (RG-08).
 */
export async function watchSteps(
    onStep: (step: StepEvent) => void,
): Promise<() => void> {
    const contract = getReadOnlyContract(await getReadProvider());

    const listener = (...args: unknown[]) => {
        const payload = args[args.length - 1] as ContractEventPayload;
        if (payload.log instanceof EventLog) onStep(toStepEvent(payload.log));
    };

    await contract.on("EtapeDeclaree", listener);

    return () => {
        void contract.off("EtapeDeclaree", listener);
    };
}
