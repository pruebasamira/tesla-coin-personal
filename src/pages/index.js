import Head from "next/head";
import styles from "@/styles/Home.module.css";
import Navbar from "@/components/Navbar";
import TokenForm from "@/components/TokenForm";
import { useEffect, useState } from "react";
import algosdk from "algosdk"; // Importamos algosdk para obtener la dirección del contrato
import { getAlgodClient, HOLDINGS_APP_ID, ASSET_ID } from "../clients";

const network = process.env.NEXT_PUBLIC_NETWORK || "SandNet";
const algodClient = getAlgodClient(network);

export default function Home() {
  const [availableTokens, setAvailableTokens] = useState(0);

  useEffect(() => {
    updateAvailableTokens();
  }, []);

  const updateAvailableTokens = async () => {
    try {
      // 1. Obtenemos la dirección de la billetera del Smart Contract de Holdings
      const holdingsAddr = algosdk.getApplicationAddress(HOLDINGS_APP_ID);

      // 2. Consultamos la información del Asset (TSLA) en esa cuenta
      const assetInfo = await algodClient.accountAssetInformation(holdingsAddr, ASSET_ID).do();

      // 3. Actualizamos el estado con la cantidad disponible
      const amount = assetInfo["asset-holding"]["amount"];
      setAvailableTokens(amount);

    } catch (error) {
      console.error("No se pudo obtener el balance de TSLA:", error);
      // Si el contrato aún no tiene el asset o no se ha fondeado, lo dejamos en 0
      setAvailableTokens(0);
    }
  };

  return (
    <>
      <Head>
        <title>Tesla Coin DApp</title>
        <meta name="description" content="Tesla Token Developer Assessment" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/favicon.ico" />
      </Head>
      <Navbar />
      <main className={styles.main}>
        <div className="text-center mb-8">
          <h1 className="text-5xl font-bold mb-4">Buy TESLA Tokens</h1>
          <div className="bg-gray-100 p-4 rounded-lg inline-block border border-gray-200">
            <h4 className="text-gray-600 font-medium uppercase tracking-wider text-sm">
              Network: <span className="text-blue-600">{network}</span>
            </h4>
            <h4 className="text-2xl font-black mt-2">
              Available Tokens: <span className="text-green-600">{availableTokens} TSLA</span>
            </h4>
          </div>
        </div>

        {/* El formulario ahora llama a updateAvailableTokens automáticamente tras comprar */}
        <div className="max-w-md mx-auto w-full">
          <TokenForm onPurchase={updateAvailableTokens} />
        </div>
      </main>
    </>
  );
}
