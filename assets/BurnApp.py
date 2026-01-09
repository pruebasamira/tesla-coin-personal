from beaker import Application, Authorize, GlobalStateValue
from pyteal import (
    Assert,
    Expr,
    InnerTxnBuilder,
    Int,
    Seq,
    TealType,
    TxnField,
    TxnType,
    Global,
    abi,
)

class BurnState:
    # Estado global para guardar el ID del token que vamos a quemar
    asset_id = GlobalStateValue(
        stack_type=TealType.uint64,
        default=Int(0),
        descr="ID del Tesla Coin Asset a quemar"
    )

app = Application("BurnApp", state=BurnState())

@app.external(authorize=Authorize.only_creator())
def init_burn(asset: abi.Uint64) -> Expr:
    """Configura el ID del asset que el contrato va a recibir."""
    return app.state.asset_id.set(asset.get())

@app.external(authorize=Authorize.only_creator())
def opt_in_to_asset(asset: abi.Asset) -> Expr:
    """Permite que el contrato haga Opt-in para poder recibir el token."""
    return Seq(
        # Verificamos que el asset pasado sea el mismo que configuramos en init_burn
        Assert(asset.asset_id() == app.state.asset_id.get()),
        InnerTxnBuilder.Begin(),
        InnerTxnBuilder.SetFields({
            TxnField.type_enum: TxnType.AssetTransfer,
            TxnField.xfer_asset: asset.asset_id(),
            TxnField.asset_receiver: Global.current_application_address(),
            TxnField.asset_amount: Int(0), # El opt-in es una transferencia de 0
        }),
        InnerTxnBuilder.Submit()
    )

if __name__ == "__main__":
    # Esto genera el archivo de artefactos necesario para el despliegue
    app.build().export("./artifacts/BurnApp")
