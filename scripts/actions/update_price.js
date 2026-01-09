
import algosdk from 'algosdk';
import fs from 'fs';

const token = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const server = "http://localhost";
const port = 4001;
const client = new algosdk.Algodv2(token, server, port);

const mnemonic = "rich omit cost lizard huge region broken hero loan slam reunion social glad siege this best derive quantum gorilla legend wisdom post fashion about pride";
const creator = algosdk.mnemonicToSecretKey(mnemonic);

// --- ID DE HOLDINGS APP (1006) ---
const HOLDINGS_APP_ID = 1006;

async function main() {
  try {
    const params = await client.getTransactionParams().do();
    const signer = algosdk.makeBasicAccountTransactionSigner(creator);

    console.log("--- Actualizando Precio en Holdings ---");

    // Cargamos el contrato para obtener el método ABI
    const contractJson = JSON.parse(fs.readFileSync('./artifacts/HoldingsApp/contract.json', 'utf8'));
    const contract = new algosdk.ABIContract(contractJson);

    const atc = new algosdk.AtomicTransactionComposer();
    atc.addMethodCall({
      appID: HOLDINGS_APP_ID,
      method: algosdk.getMethodByName(contract.methods, "update_price"),
      methodArgs: [10000000], // Nuevo precio: 10 ALGOs (10,000,000 microAlgos)
      sender: creator.addr,
      signer: signer,
      suggestedParams: params
    });

    console.log("🚀 Enviando transacción de cambio de precio...");
    await atc.execute(client, 4);
    console.log("✅ ¡Precio actualizado con éxito a 10 ALGOs!");

  } catch (e) {
    console.error("❌ Error al actualizar precio:", e.message);
  }
}

main();
