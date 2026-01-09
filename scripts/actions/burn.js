import algosdk from 'algosdk';

const token = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const server = "http://localhost";
const port = 4001;
const client = new algosdk.Algodv2(token, server, port);

const mnemonic = "rich omit cost lizard huge region broken hero loan slam reunion social glad siege this best derive quantum gorilla legend wisdom post fashion about pride";
const creator = algosdk.mnemonicToSecretKey(mnemonic);

// --- CAMBIA ESTOS IDS SI TU TERMINAL DICE OTROS ---
const MINT_APP_ID = 1005;
const BURN_APP_ID = 1007;
const ASSET_ID = 1012;

async function main() {
  try {
    const params = await client.getTransactionParams().do();
    const signer = algosdk.makeBasicAccountTransactionSigner(creator);
    const burnAddr = algosdk.getApplicationAddress(BURN_APP_ID);

    console.log("--- Iniciando Proceso de Quema ---");

    // PASO 1: Inicializar el contrato de quema
    console.log(`⚙️  Llamando a init_burn...`);
    const atcInit = new algosdk.AtomicTransactionComposer();
    atcInit.addMethodCall({
      appID: BURN_APP_ID,
      method: algosdk.getMethodByName(new algosdk.ABIContract(JSON.parse(await (await import('fs')).readFileSync('./artifacts/BurnApp/contract.json', 'utf8'))).methods, "init_burn"),
      methodArgs: [ASSET_ID],
      sender: creator.addr, signer: signer,
      suggestedParams: params
    });
    await atcInit.execute(client, 4);
    console.log("✅ BurnApp inicializado.");

    // PASO 2: Opt-in (Para que el contrato acepte el token)
    console.log("🙋 Haciendo Opt-in...");
    const atcOptIn = new algosdk.AtomicTransactionComposer();
    atcOptIn.addMethodCall({
      appID: BURN_APP_ID,
      method: algosdk.getMethodByName(new algosdk.ABIContract(JSON.parse(await (await import('fs')).readFileSync('./artifacts/BurnApp/contract.json', 'utf8'))).methods, "opt_in_to_asset"),
      methodArgs: [ASSET_ID],
      sender: creator.addr, signer: signer,
      suggestedParams: { ...params, fee: 2000, flatFee: true }
    });
    await atcOptIn.execute(client, 4);
    console.log("✅ Opt-in completado.");

    // PASO 3: La quema real (Llamando a MintApp para que envíe al BurnApp)
    console.log("🔥 Ejecutando burn_supply desde MintApp...");
    const atcBurn = new algosdk.AtomicTransactionComposer();
    atcBurn.addMethodCall({
      appID: MINT_APP_ID,
      method: algosdk.getMethodByName(new algosdk.ABIContract(JSON.parse(await (await import('fs')).readFileSync('./artifacts/MintApp/contract.json', 'utf8'))).methods, "burn_supply"),
      methodArgs: [burnAddr, 100000, ASSET_ID],
      sender: creator.addr, signer: signer,
      suggestedParams: { ...params, fee: 2000, flatFee: true }
    });
    await atcBurn.execute(client, 4);
    console.log("✅ ¡Quema exitosa!");

  } catch (e) {
    console.error("❌ Error:", e.message);
  }
}
main();
