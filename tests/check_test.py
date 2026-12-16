"""Run check.py against made-up Azure answers. Usage: python tests/check_test.py"""
import copy
import importlib.util
import io
import pathlib
import unittest
from contextlib import redirect_stdout
from types import SimpleNamespace

spec = importlib.util.spec_from_file_location("check", pathlib.Path(__file__).parents[1] / "public/labs/check.py")
check = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check)
ARGS = SimpleNamespace(resource_group="rg")

SERVER = [{"powerState": "VM running", "publicIps": "203.0.113.9", "osProfile": {"linuxConfiguration": {"disablePasswordAuthentication": True}}}]
RULES = [
    {"direction": "Inbound", "access": "Allow", "priority": 300, "destinationPortRange": "22", "sourceAddressPrefix": "203.0.113.1/32"},
    {"direction": "Inbound", "access": "Allow", "priority": 310, "destinationPortRange": "80", "sourceAddressPrefix": "Internet"},
]
WEB = {"vm list": SERVER, "network vnet": [{"subnets": [{"networkSecurityGroup": {"id": "x"}}]}], "network nsg": [{"securityRules": RULES}]}
STORE = {
    "storage account": [{"name": "secretname", "id": "/subscriptions/secret-id", "allowBlobPublicAccess": False, "allowSharedKeyAccess": False, "enableHttpsTrafficOnly": True, "minimumTlsVersion": "TLS1_2"}],
    "ad signed-in-user": {"id": "me"},
    "role assignment": [{"roleDefinitionName": "Storage Blob Data Contributor"}],
}


def run(lab, answers, status=200, keep=7):
    """Return (all passed, printed text)."""
    def az(*args):
        if "blob-service-properties" in args:
            return {"deleteRetentionPolicy": {"enabled": True, "days": keep}}
        return copy.deepcopy(answers[" ".join(args[:2])])
    check.az, check.status_of = az, lambda url: status
    check.results.clear()
    out = io.StringIO()
    with redirect_stdout(out):
        lab(ARGS)
    return all(check.results), out.getvalue()


class Checks(unittest.TestCase):
    def test_good_server(self):
        self.assertTrue(run(check.linux_web_server, WEB)[0])

    def test_blocked_port_is_found(self):
        bad = copy.deepcopy(WEB)
        bad["network nsg"][0]["securityRules"].append({"direction": "Inbound", "access": "Deny", "priority": 200, "destinationPortRange": "80", "sourceAddressPrefix": "Internet"})
        self.assertIn("FAIL  The first rule that matches web traffic", run(check.linux_web_server, bad, status=None)[1])

    def test_open_ssh_is_found(self):
        for rule in ({"destinationPortRange": "*", "sourceAddressPrefix": "*"}, {"destinationPortRanges": ["20-30"], "sourceAddressPrefix": "Internet"}):
            bad = copy.deepcopy(WEB)
            bad["network nsg"][0]["securityRules"].append({"direction": "Inbound", "access": "Allow", "priority": 400, **rule})
            self.assertIn("FAIL  SSH", run(check.linux_web_server, bad)[1])

    def test_storage(self):
        passed, text = run(check.private_storage, STORE, status=409)
        self.assertTrue(passed, text)
        self.assertNotIn("secret", text)
        self.assertFalse(run(check.private_storage, STORE, status=200)[0])
        self.assertFalse(run(check.private_storage, STORE, status=None)[0])
        self.assertFalse(run(check.private_storage, STORE, status=409, keep=1)[0])

    def test_account(self):
        alert = {"enabled": True, "threshold": 50, "contactEmails": ["a@example.com"]}
        good = {
            "ad signed-in-user": {"id": "me"}, "account show": {"id": "secret-sub"},
            "role assignment": [{"roleDefinitionName": "Contributor"}, {"roleDefinitionName": "Role Based Access Control Administrator", "condition": "x"}],
        }

        def answers(budget, roles=()):
            real = {**good, "role assignment": good["role assignment"] + list(roles)}
            def az(*args):
                if args[0] == "rest":
                    return {"value": []} if "graph" in args[4] else {"value": [budget]}
                return real[" ".join(args[:2])]
            return az

        def go(*a):
            check.az = answers(*a)
            check.results.clear()
            out = io.StringIO()
            with redirect_stdout(out):
                check.account_safety(ARGS)
            return all(check.results), out.getvalue()

        passed, text = go({"properties": {"notifications": {"a": alert}}})
        self.assertTrue(passed, text)
        self.assertNotIn("secret", text)
        self.assertFalse(go({"properties": {}})[0])
        self.assertFalse(go({"properties": {"notifications": {"a": alert}}}, [{"roleDefinitionName": "Owner"}])[0])


if __name__ == "__main__":
    unittest.main()
