import { readFile } from "node:fs/promises";
import { network } from "hardhat";

const { ethers } = await network.getOrCreate();
const { adresse } = JSON.parse(await readFile("front/src/contrat.json", "utf8"));
const traceLot = await ethers.getContractAt("TraceLot", adresse);
const [, producteur, transporteur, distributeur] = await ethers.getSigners();

const lots = [
  ["LOT-2026-0001", 3],
  ["LOT-2026-0002", 2],
  ["LOT-2026-0003", 1],
] as const;

const ETATS = ["Inexistant", "Créé", "En transit", "Livré"];

for (const [reference, etatVise] of lots) {
  const refLot = ethers.encodeBytes32String(reference);
  const existant = await traceLot.lireLot(refLot).catch(() => null);
  if (existant) {
    console.log(`${reference}  déjà présent (${ETATS[Number(existant.etat)]})`);
    continue;
  }

  await (await traceLot.connect(producteur).creerLot(refLot)).wait();
  if (etatVise >= 2) await (await traceLot.connect(transporteur).prendreEnCharge(refLot)).wait();
  if (etatVise >= 3) await (await traceLot.connect(distributeur).receptionner(refLot)).wait();
  console.log(`${reference}  ${ETATS[etatVise]}`);
}
