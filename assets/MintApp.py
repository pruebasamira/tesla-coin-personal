from beaker import Application, Authorize, GlobalStateValue
from pyteal import (
    Assert,
    AssetHolding,
    Expr,
    Global,
    InnerTxn,
    InnerTxnBuilder,
    Int,
    Seq,
    Subroutine,
    TealType,
    TxnField,
    TxnType,
    abi,
)


class MintState:
    asset_id = GlobalStateValue(
        stack_type=TealType.uint64,
        default=Int(0),
        descr="ID del Tesla Coin Asset"
    )
    holdings_address = GlobalStateValue(
        stack_type=TealType.bytes,  # CORREGIDO: De TealType.addr a TealType.bytes
        descr="Dirección del contrato de Holdings"
    )
    burn_address = GlobalStateValue(
        stack_type=TealType.bytes,  # CORREGIDO: De TealType.addr a TealType.bytes
        descr="Dirección del contrato de Burn"
    )


app = Application("MintApp", state=MintState())


@Subroutine(TealType.uint64)
def get_asset_supply() -> Expr:
    """Obtiene el balance de TSLA actual en este contrato."""
    return Seq(
        (supply := AssetHolding.balance(
            Global.current_application_address(),
            app.state.asset_id.get()
        )),
        Assert(supply.hasValue()),
        supply.value(),
    )


@app.external(authorize=Authorize.only_creator())
def create_tesla_coin(
    asset_name: abi.String,
    unit_name: abi.String,
    total_supply: abi.Uint64,
    decimals: abi.Uint64,
    *,
    output: abi.Uint64
) -> Expr:
    """Crea el asset TSLA."""
    return Seq(
        Assert(app.state.asset_id.get() == Int(0)),
        InnerTxnBuilder.Begin(),
        InnerTxnBuilder.SetFields({
            TxnField.type_enum: TxnType.AssetConfig,
            TxnField.config_asset_total: total_supply.get(),
            TxnField.config_asset_decimals: decimals.get(),
            TxnField.config_asset_name: asset_name.get(),
            TxnField.config_asset_unit_name: unit_name.get(),
            TxnField.config_asset_manager: Global.current_application_address(),
        }),
        InnerTxnBuilder.Submit(),
        app.state.asset_id.set(InnerTxn.created_asset_id()),
        output.set(app.state.asset_id.get())
    )


@app.external(authorize=Authorize.only_creator())
def update_app_addresses(
    holdings_app: abi.Address,
    burn_app: abi.Address
) -> Expr:
    """Almacena las direcciones de los otros contratos."""
    return Seq(
        app.state.holdings_address.set(holdings_app.get()),
        app.state.burn_address.set(burn_app.get())
    )


@app.external(authorize=Authorize.only_creator())
def transfer_to_holdings(
    receiver: abi.Account,
    amount: abi.Uint64,
    asset: abi.Asset
) -> Expr:
    """Transfiere TSLA al contrato de Holdings."""
    return Seq(
        Assert(app.state.asset_id.get() != Int(0)),
        Assert(receiver.address() == app.state.holdings_address.get()),
        Assert(get_asset_supply() >= amount.get()),
        InnerTxnBuilder.Begin(),
        InnerTxnBuilder.SetFields({
            TxnField.type_enum: TxnType.AssetTransfer,
            TxnField.xfer_asset: app.state.asset_id.get(),
            TxnField.asset_amount: amount.get(),
            TxnField.asset_receiver: receiver.address(),
        }),
        InnerTxnBuilder.Submit()
    )


@app.external(authorize=Authorize.only_creator())
def burn_supply(
    receiver: abi.Account,
    amount: abi.Uint64,
    asset: abi.Asset
) -> Expr:
    """Transfiere TSLA al contrato de Burn."""
    return Seq(
        Assert(app.state.asset_id.get() != Int(0)),
        Assert(receiver.address() == app.state.burn_address.get()),
        Assert(get_asset_supply() >= amount.get()),
        InnerTxnBuilder.Begin(),
        InnerTxnBuilder.SetFields({
            TxnField.type_enum: TxnType.AssetTransfer,
            TxnField.xfer_asset: app.state.asset_id.get(),
            TxnField.asset_amount: amount.get(),
            TxnField.asset_receiver: receiver.address(),
        }),
        InnerTxnBuilder.Submit()
    )


if __name__ == "__main__":
    app.build().export("./artifacts/MintApp")
