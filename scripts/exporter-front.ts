import { readFile, writeFile } from "node:fs/promises";
import { network } from "hardhat";

const { ethers } = await network.getOrCreate();
const { chainId } = await ethers.provider.getNetwork();

const adresses = JSON.parse(
  await readFile(`ignition/deployments/chain-${chainId}/deployed_addresses.json`, "utf8"),
);
const artefact = JSON.parse(await readFile("artifacts/contracts/TraceLot.sol/TraceLot.json", "utf8"));

const contrat = {
  chainId: Number(chainId),
  adresse: adresses["TraceLotModule#TraceLot"],
  abi: artefact.abi,
};

await writeFile("front/src/contrat.json", JSON.stringify(contrat, null, 2) + "\n");
console.log(`Contrat ${contrat.adresse} (chaîne ${contrat.chainId}) exporté vers front/src/contrat.json`);
