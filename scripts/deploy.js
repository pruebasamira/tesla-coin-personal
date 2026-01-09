import algosdk from 'algosdk';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Configuración para usar __dirname en ES Modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 1. Configuración de conexión (LocalNet)
const token = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const server = "http://localhost";
const port = 4001;
const client = new algosdk.Algodv2(token, server, port);

// Mnemonic por defecto de Algokit LocalNet
const mnemonic = "rich omit cost lizard huge region broken hero loan slam reunion social glad siege this best derive quantum gorilla legend wisdom post fashion about pride";
const creator = algosdk.mnemonicToSecretKey(mnemonic);

async function compileProgram(filePath) {
  const data = fs.readFileSync(filePath, 'utf8');
  const compileResponse = await client.compile(data).do();
  return new Uint8Array(Buffer.from(compileResponse.result, "base64"));
}

async function deployApp(name, approvalPath, clearPath) {
  console.log(`Desplegando ${name}...`);
  const params = await client.getTransactionParams().do();
  const txn = algosdk.makeApplicationCreateTxnFromObject({
    from: creator.addr,
    suggestedParams: params,
    onComplete: algosdk.OnApplicationComplete.NoOpOC,
    approvalProgram: await compileProgram(approvalPath),
    clearProgram: await compileProgram(clearPath),
    numLocalInts: 0,
    numLocalByteSlices: 0,
    numGlobalInts: 10,
    numGlobalByteSlices: 10,
  });

  const signed = txn.signTxn(creator.sk);
  const { txId } = await client.sendRawTransaction(signed).do();
  const result = await algosdk.waitForConfirmation(client, txId, 4);
  const appId = result['application-index'];
  console.log(`✅ ${name} ID: ${appId} | Address: ${algosdk.getApplicationAddress(appId)}`);
  return appId;
}

async function main() {
  try {
    const mintId = await deployApp("MintApp",
      path.join(__dirname, '../artifacts/MintApp/approval.teal'),
      path.join(__dirname, '../artifacts/MintApp/clear.teal'));

    const holdingsId = await deployApp("HoldingsApp",
      path.join(__dirname, '../artifacts/HoldingsApp/approval.teal'),
      path.join(__dirname, '../artifacts/HoldingsApp/clear.teal'));

    const burnId = await deployApp("BurnApp",
      path.join(__dirname, '../artifacts/BurnApp/approval.teal'),
      path.join(__dirname, '../artifacts/BurnApp/clear.teal'));

    console.log("\n--- Configurando Ecosistema ---");

    const mintAddr = algosdk.getApplicationAddress(mintId);
    const holdingsAddr = algosdk.getApplicationAddress(holdingsId);
    const burnAddr = algosdk.getApplicationAddress(burnId);

    const params = await client.getTransactionParams().do();
    const apps = [holdingsAddr, burnAddr, mintAddr];

    for (let addr of apps) {
      const fundTxn = algosdk.makePaymentTxnWithSuggestedParamsFromObject({
        from: creator.addr,
        to: addr,
        amount: 1000000,
        suggestedParams: params
      });
      await client.sendRawTransaction(fundTxn.signTxn(creator.sk)).do();
    }

    console.log("\n🚀 ¡Despliegue Exitoso!");

  } catch (error) {
    console.error("Error en deploy:", error.message);
  }
}

main();
