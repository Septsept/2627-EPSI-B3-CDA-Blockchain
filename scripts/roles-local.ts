import { readFile } from "node:fs/promises";
import { network } from "hardhat";

const { ethers } = await network.getOrCreate();
const { adresse } = JSON.parse(await readFile("front/src/contrat.json", "utf8"));
const traceLot = await ethers.getContractAt("TraceLot", adresse);
const [, producteur, transporteur, distributeur] = await ethers.getSigners();

const roles = [
  ["Producteur", await traceLot.PRODUCTEUR_ROLE(), producteur],
  ["Transporteur", await traceLot.TRANSPORTEUR_ROLE(), transporteur],
  ["Distributeur", await traceLot.DISTRIBUTEUR_ROLE(), distributeur],
] as const;

for (const [nom, role, compte] of roles) {
  await (await traceLot.grantRole(role, compte.address)).wait();
  console.log(`${nom.padEnd(12)} ${compte.address}`);
}
