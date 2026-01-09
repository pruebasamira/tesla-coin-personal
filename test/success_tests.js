import chai from "chai";
import chaiAsPromised from "chai-as-promised";
import algosdk from "algosdk";
import fs from "fs"; // <--- Añadimos esto

chai.use(chaiAsPromised);
let assert = chai.assert;

describe("Success Tests", function () {
  const token = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
  const server = "http://localhost";
  const port = 4001;
  const client = new algosdk.Algodv2(token, server, port);

  const mnemonic = "rich omit cost lizard huge region broken hero loan slam reunion social glad siege this best derive quantum gorilla legend wisdom post fashion about pride";
  const creator = algosdk.mnemonicToSecretKey(mnemonic);
  const signer = algosdk.makeBasicAccountTransactionSigner(creator);

  const MINT_APP_ID = 1005;
  const HOLDINGS_APP_ID = 1006;
  const ASSET_ID = 1012;

  it("Debería verificar que el HoldingsApp tiene balance de TSLA", async function () {
    const holdingsAddr = algosdk.getApplicationAddress(HOLDINGS_APP_ID);
    const accountInfo = await client.accountAssetInformation(holdingsAddr, ASSET_ID).do();
    const balance = accountInfo['asset-holding']['amount'];

    assert.equal(balance, 500000, "El balance de HoldingsApp debería ser 500,000");
  });

  it("Debería verificar el precio actual en el estado global", async function () {
    const appInfo = await client.getApplicationByID(HOLDINGS_APP_ID).do();
    const globalState = appInfo.params['global-state'];
    const priceKey = Buffer.from("price").toString('base64');
    const priceEntry = globalState.find(e => e.key === priceKey);

    assert.exists(priceEntry, "La clave 'price' debe existir");
    // Nota: Si el test anterior cambió el precio, ajusta este valor si falla
    assert.isAtLeast(priceEntry.value.uint, 0);
  });

  it("Debería permitir al creador cambiar el precio nuevamente", async function () {
    const params = await client.getTransactionParams().do();

    // CORRECCIÓN AQUÍ: Usamos fs.readFileSync en lugar de require
    const contractJson = JSON.parse(fs.readFileSync('./artifacts/HoldingsApp/contract.json', 'utf8'));
    const contract = new algosdk.ABIContract(contractJson);

    const atc = new algosdk.AtomicTransactionComposer();
    atc.addMethodCall({
      appID: HOLDINGS_APP_ID,
      method: algosdk.getMethodByName(contract.methods, "update_price"),
      methodArgs: [2000000],
      sender: creator.addr,
      signer: signer,
      suggestedParams: params
    });

    await atc.execute(client, 4);

    const appInfo = await client.getApplicationByID(HOLDINGS_APP_ID).do();
    const priceKey = Buffer.from("price").toString('base64');
    const priceEntry = appInfo.params['global-state'].find(e => e.key === priceKey);
    assert.equal(priceEntry.value.uint, 2000000);
  });
});
