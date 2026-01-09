import os
from algosdk import account, mnemonic
from algokit_utils import (
    get_algocli_localnet_client,
    get_algonode_config,
    get_algokit_config,
)

def create_wallet():
    private_key, address = account.generate_account()
    phrase = mnemonic.from_private_key(private_key)
    return address, private_key, phrase

def get_client():
    return get_algocli_localnet_client()

def get_creator_account():
    mnemonic_secret = "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon art"
    private_key = mnemonic.to_private_key(mnemonic_secret)
    address = account.address_from_private_key(private_key)
    return address, private_key
