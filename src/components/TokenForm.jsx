import { useWallet } from "@txnlab/use-wallet";
import { useState } from "react";
import algosdk from "algosdk";
import { getAlgodClient, HOLDINGS_APP_ID, ASSET_ID } from "../clients";
import Button from "./Button";

const network = process.env.NEXT_PUBLIC_NETWORK || "SandNet";
const algod = getAlgodClient(network);

export default function TokenForm({ onPurchase }) {
  const { activeAddress, signer, signTransactions, sendTransactions } = useWallet();
  const [txnref, setTxnRef] = useState("");
  const [loading, setLoading] = useState(false);

  // --- FUNCIÓN DE OPT-IN ---
  // Requerido para que el usuario pueda recibir el ASSET_ID 1012
  const handleOptIn = async () => {
    if (!activeAddress) return alert("Please connect your wallet first");

    setLoading(true);
    try {
      const params = await algod.getTransactionParams().do();

      // Un Opt-in es una transferencia de 0 unidades del activo a uno mismo
      const optInTxn = algosdk.makeAssetTransferTxnWithSuggestedParamsFromObject({
        from: activeAddress,
        to: activeAddress,
        assetIndex: ASSET_ID,
        amount: 0,
        suggestedParams: params,
      });

      const encodedTxn = algosdk.encodeUnsignedTransaction(optInTxn);
      const signedTxns = await signTransactions([encodedTxn]);
      const { txId } = await sendTransactions(signedTxns);

      setTxnRef(txId);
      alert("Opt-in successful! Now you can purchase TSLA.");
    } catch (error) {
      console.error("Opt-in failed:", error);
      alert("Opt-in error: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  // --- FUNCIÓN DE COMPRA (ARC4) ---
  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!activeAddress) return alert("Please connect your wallet");

    const formData = new FormData(event.currentTarget);
    const amount = parseInt(formData.get("asset_amount"));

    if (!amount || amount <= 0) return alert("Please enter a valid amount");

    setLoading(true);
    try {
      const params = await algod.getTransactionParams().do();
      const holdingsAddr = algosdk.getApplicationAddress(HOLDINGS_APP_ID);

      // Costo definido en el assessment: 1 TSLA = 5 Algos (5,000,000 microAlgos)
      const totalCost = amount * 5000000;

      // 1. Transacción de pago del usuario al contrato
      const payTxn = algosdk.makePaymentTxnWithSuggestedParamsFromObject({
        from: activeAddress,
        to: holdingsAddr,
        amount: totalCost,
        suggestedParams: params,
      });

      // 2. Cargar el contrato ABI
      const response = await fetch("/artifacts/HoldingsApp/contract.json");
      const contractJson = await response.json();
      const contract = new algosdk.ABIContract(contractJson);

      const atc = new algosdk.AtomicTransactionComposer();

      // 3. Agregar llamada al método 'buy_tesla' agrupada con el pago
      atc.addMethodCall({
        appID: HOLDINGS_APP_ID,
        method: algosdk.getMethodByName(contract.methods, "buy_tesla"),
        methodArgs: [
          { txn: payTxn, signer }, // El pago como argumento de tipo txn
          ASSET_ID,
          amount,
        ],
        sender: activeAddress,
        signer: signer,
        // Fee de 2000 para cubrir la llamada y la transacción interna del contrato
        suggestedParams: { ...params, fee: 2000, flatFee: true },
      });

      const result = await atc.execute(algod, 4);

      setTxnRef(result.txIDs[0]);
      alert("Purchase successful! Check your wallet.");
      if (onPurchase) onPurchase(); // Actualiza el balance en la UI
    } catch (error) {
      console.error("Purchase failed:", error);
      alert("Error: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full bg-white p-6 rounded-xl shadow-sm border border-gray-100">
      {txnref && (
        <div className="mb-4 p-2 bg-blue-50 border border-blue-100 rounded text-blue-700 text-xs break-all font-mono">
          Last Txn: {txnref}
        </div>
      )}

      <div className="space-y-6">
        {/* Sección 1: Preparación */}
        <div>
          <h3 className="text-sm font-semibold text-gray-500 uppercase mb-2">Step 1: Preparation</h3>
          <Button
            label={loading ? "Processing..." : "Opt-in to TSLA Token"}
            onClick={handleOptIn}
            disabled={loading}
            className="w-full bg-gray-800 hover:bg-black"
          />
        </div>

        <div className="border-t border-gray-100 pt-4">
          <h3 className="text-sm font-semibold text-gray-500 uppercase mb-2">Step 2: Purchase</h3>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-gray-700 text-sm font-medium mb-1">
                Amount of TSLA
              </label>
              <input
                className="w-full border border-gray-300 rounded-lg p-3 focus:ring-2 focus:ring-blue-500 outline-none transition"
                name="asset_amount"
                type="number"
                min="1"
                placeholder="0"
                required
              />
              <p className="mt-1 text-xs text-gray-400 italic">Rate: 5 Algos per token</p>
            </div>

            <Button
              label={loading ? "Sending..." : "Buy TSLA Coins"}
              type="submit"
              disabled={loading || !activeAddress}
              className="w-full"
            />
          </form>
        </div>
      </div>
    </div>
  );
}
