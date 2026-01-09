from beaker import Application, Authorize, GlobalStateValue
from pyteal import (
    Assert,
    AssetHolding,
    Expr,
    Global,
    InnerTxnBuilder,
    Int,
    Seq,
    Subroutine,
    TealType,
    TxnField,
    TxnType,
    abi,
    Txn  # Añadimos Txn para usar el sender
)

class HoldingsState:
    asset_id = GlobalStateValue(
        stack_type=TealType.uint64,
        default=Int(0),
        descr="ID del Tesla Coin Asset"
    )
    price = GlobalStateValue(
        stack_type=TealType.uint64,
        default=Int(5_000_000),
        descr="Precio de 1 TSLA en microAlgos"
    )

app = Application("HoldingsApp", state=HoldingsState())

@app.external(authorize=Authorize.only_creator())
def init_holdings(asset: abi.Uint64, initial_price: abi.Uint64) -> Expr:
    return Seq(
        app.state.asset_id.set(asset.get()),
        app.state.price.set(initial_price.get())
    )

@app.external(authorize=Authorize.only_creator())
def opt_in_to_asset(asset: abi.Asset) -> Expr:
    return Seq(
        Assert(asset.asset_id() == app.state.asset_id.get()),
        InnerTxnBuilder.Begin(),
        InnerTxnBuilder.SetFields({
            TxnField.type_enum: TxnType.AssetTransfer,
            TxnField.xfer_asset: asset.asset_id(),
            TxnField.asset_receiver: Global.current_application_address(),
            TxnField.asset_amount: Int(0),
        }),
        InnerTxnBuilder.Submit()
    )

@Subroutine(TealType.uint64)
def get_contract_balance() -> Expr:
    return Seq(
        (balance := AssetHolding.balance(
            Global.current_application_address(),
            app.state.asset_id.get()
        )),
        Assert(balance.hasValue()),
        balance.value()
    )

@app.external
def buy_tesla(
    payment: abi.PaymentTransaction,
    quantity: abi.Uint64,
    asset: abi.Asset
) -> Expr:
    return Seq(
        Assert(app.state.asset_id.get() != Int(0)),
        Assert(asset.asset_id() == app.state.asset_id.get()),
        Assert(payment.get().receiver() == Global.current_application_address()),
        Assert(payment.get().amount() == (quantity.get() * app.state.price.get())),
        Assert(get_contract_balance() >= quantity.get()),
        InnerTxnBuilder.Begin(),
        InnerTxnBuilder.SetFields({
            TxnField.type_enum: TxnType.AssetTransfer,
            TxnField.xfer_asset: app.state.asset_id.get(),
            TxnField.asset_amount: quantity.get(),
            TxnField.asset_receiver: Txn.sender(),  # CORREGIDO: Txn.sender() en vez de Global.caller()
            TxnField.fee: Int(1000),
        }),
        InnerTxnBuilder.Submit()
    )
@app.external(authorize=Authorize.only_creator())
def update_price(new_price: abi.Uint64) -> Expr:
    """Permite al creador actualizar el precio de 1 TSLA."""
    return app.state.price.set(new_price.get())
 
if __name__ == "__main__":
    app.build().export("./artifacts/HoldingsApp")
