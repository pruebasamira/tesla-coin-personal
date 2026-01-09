import algosdk from 'algosdk';

const token = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const server = "http://localhost";
const port = 4001;
const client = new algosdk.Algodv2(token, server, port);

const mnemonic = "rich omit cost lizard huge region broken hero loan slam reunion social glad siege this best derive quantum gorilla legend wisdom post fashion about pride";
const creator = algosdk.mnemonicToSecretKey(mnemonic);

// IDs de las aplicaciones según tu despliegue exitoso
const MINT_APP_ID = 1005;
const HOLDINGS_APP_ID = 1006;
const BURN_APP_ID = 1007;

async function main() {
  try {
    const params = await client.getTransactionParams().do();
    const holdingsAddr = algosdk.getApplicationAddress(HOLDINGS_APP_ID);
    const burnAddr = algosdk.getApplicationAddress(BURN_APP_ID);
    const signer = algosdk.makeBasicAccountTransactionSigner(creator);

    console.log("--- Iniciando Configuración del Ecosistema ---");

    // 1. VINCULAR DIRECCIONES EN MINT APP
    // Esto soluciona el error "cannot compare ([]byte to uint64)"
    console.log("⚙️  Configurando direcciones de Holdings y Burn en MintApp...");
    const methodUpdateAddr = new algosdk.ABIMethod({
      name: "update_app_addresses",
      args: [
        { type: "address", name: "holdings_app" },
        { type: "address", name: "burn_app" }
      ],
      returns: { type: "void" }
    });

    const atcInit = new algosdk.AtomicTransactionComposer();
    atcInit.addMethodCall({
      appID: MINT_APP_ID,
      method: methodUpdateAddr,
      methodArgs: [holdingsAddr, burnAddr],
      sender: creator.addr,
      signer: signer,
      suggestedParams: params
    });

    await atcInit.execute(client, 4);
    console.log("✅ Direcciones vinculadas con éxito.");

    // 2. CREAR EL ACTIVO TESLA COIN (TSLA)
    const appInfo = await client.getApplicationByID(MINT_APP_ID).do();
    const globalState = appInfo.params['global-state'] || [];
    let assetId = 0;
    const assetIdKey = Buffer.from("asset_id").toString('base64');
    const stateEntry = globalState.find(e => e.key === assetIdKey);

    if (stateEntry && stateEntry.value.uint > 0) {
      assetId = stateEntry.value.uint;
      console.log(`ℹ️  El activo ya existe. ID: ${assetId}`);
    } else {
      console.log("🪙  Creando Tesla Coin (TSLA)...");
      const methodCreate = new algosdk.ABIMethod({
        name: "create_tesla_coin",
        args: [
          { type: "string", name: "asset_name" },
          { type: "string", name: "unit_name" },
          { type: "uint64", name: "total_supply" },
          { type: "uint64", name: "decimals" }
        ],
        returns: { type: "uint64" }
      });

      const atcCreate = new algosdk.AtomicTransactionComposer();
      atcCreate.addMethodCall({
        appID: MINT_APP_ID,
        method: methodCreate,
        methodArgs: ["Tesla Coin", "TSLA", 1000000, 0],
        sender: creator.addr,
        signer: signer,
        suggestedParams: { ...params, fee: 2000, flatFee: true }
      });
      const result = await atcCreate.execute(client, 4);
      assetId = Number(result.methodResults[0].returnValue);
      console.log(`✅ Activo creado con éxito. ID: ${assetId}`);
    }

    // 3. INICIALIZAR HOLDINGS Y HACER OPT-IN
    console.log(`⚙️  Configurando Asset ID ${assetId} en HoldingsApp...`);
    const methodInitHoldings = new algosdk.ABIMethod({
      name: "init_holdings",
      args: [{ type: "uint64", name: "asset" }, { type: "uint64", name: "initial_price" }],
      returns: { type: "void" }
    });

    const atcInitHoldings = new algosdk.AtomicTransactionComposer();
    atcInitHoldings.addMethodCall({
      appID: HOLDINGS_APP_ID,
      method: methodInitHoldings,
      methodArgs: [assetId, 5000000], // ID del asset y precio inicial (5 ALGOs)
      sender: creator.addr, signer: signer,
      suggestedParams: params
    });

    try {
      await atcInitHoldings.execute(client, 4);
      console.log("✅ HoldingsApp configurado.");
    } catch (e) {
      console.log("ℹ️  HoldingsApp ya estaba configurado.");
    }

    console.log(`🙋 Realizando Opt-in de HoldingsApp al Asset ${assetId}...`);
    const methodOptIn = new algosdk.ABIMethod({
      name: "opt_in_to_asset",
      args: [{ type: "asset", name: "asset" }],
      returns: { type: "void" }
    });

    const atcOptIn = new algosdk.AtomicTransactionComposer();
    atcOptIn.addMethodCall({
      appID: HOLDINGS_APP_ID,
      method: methodOptIn,
      methodArgs: [assetId],
      sender: creator.addr, signer: signer,
      suggestedParams: { ...params, fee: 2000, flatFee: true }
    });

    await atcOptIn.execute(client, 4);
    console.log("✅ Opt-in de Holdings exitoso.");

    // 4. TRANSFERIR 500,000 TSLA A HOLDINGS
    console.log(`🚚 Transfiriendo 500,000 TSLA a HoldingsApp...`);
    const methodTransfer = new algosdk.ABIMethod({
      name: "transfer_to_holdings",
      args: [
        { type: "account", name: "receiver" },
        { type: "uint64", name: "amount" },
        { type: "asset", name: "asset" }
      ],
      returns: { type: "void" }
    });

    const atcTransfer = new algosdk.AtomicTransactionComposer();
    atcTransfer.addMethodCall({
      appID: MINT_APP_ID,
      method: methodTransfer,
      methodArgs: [holdingsAddr, 500000, assetId],
      sender: creator.addr,
      signer: signer,
      suggestedParams: { ...params, fee: 2000, flatFee: true }
    });

    await atcTransfer.execute(client, 4);
    console.log("✅ Stock enviado con éxito. ¡Ecosistema listo!");

  } catch (error) {
    console.error("❌ Error detallado:", error);
  }
}

main();
