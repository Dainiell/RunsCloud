#!/usr/bin/env python3
"""Check an Azure lab from your own computer.

It uses the Azure CLI session you already have. It only reads. It sends nothing
to the training site, asks for no password, and prints no IDs, names or emails.

  python3 check.py account-safety
  python3 check.py private-storage --resource-group rg-contracts-dev
  python3 check.py linux-web-server --resource-group rg-status-dev
  python3 check.py teardown
"""
import argparse
import json
import shutil
import subprocess
import sys
import urllib.error
import urllib.request

BUDGET_API = "2026-06-01"
results = []


class CheckError(Exception):
    """A command failed, so the script cannot decide."""


def az(*args):
    """Run one read-only Azure CLI command and return its JSON."""
    exe = shutil.which("az")
    if not exe:
        raise CheckError("Azure CLI is not installed in this shell.")
    run = subprocess.run([exe, *args, "--output", "json", "--only-show-errors"], capture_output=True, text=True)
    if run.returncode:
        lines = run.stderr.strip().splitlines()
        raise CheckError(lines[0][:160] if lines else "The Azure CLI command failed.")
    return json.loads(run.stdout) if run.stdout.strip() else None


def check(text, passed, help_text=""):
    results.append(bool(passed))
    print(("PASS  " if passed else "FAIL  ") + text)
    if not passed and help_text:
        print("      " + help_text)


def status_of(url):
    """Request a URL without signing in. Return the status code, or None when there is no answer."""
    try:
        with urllib.request.urlopen(url, timeout=10) as reply:
            return reply.status
    except urllib.error.HTTPError as error:
        return error.code
    except OSError:
        return None


def alerts(budget):
    """Alerts in a budget that are on and reach at least one person."""
    found = (budget["properties"].get("notifications") or {}).values()
    return [n for n in found if n.get("enabled") and (n.get("contactEmails") or n.get("contactRoles") or n.get("contactGroups"))]


def account_safety(_):
    me = az("ad", "signed-in-user", "show")["id"]
    directory = az("rest", "--method", "get", "--url", "https://graph.microsoft.com/v1.0/me/memberOf/microsoft.graph.directoryRole")
    check("You are not signed in with a directory administrator role", not directory["value"], "Sign in as the daily account, not the first one.")
    roles = az("role", "assignment", "list", "--assignee", me, "--include-groups")
    names = {r["roleDefinitionName"] for r in roles}
    check("The daily account is Contributor", "Contributor" in names)
    check("The daily account is not Owner or User Access Administrator", not names & {"Owner", "User Access Administrator"})
    admin = [r for r in roles if r["roleDefinitionName"] == "Role Based Access Control Administrator"]
    check("Its right to grant access has a condition", admin and all(r.get("condition") for r in admin), "Edit the assignment and limit which roles it can grant.")
    sub = az("account", "show")["id"]
    budgets = az("rest", "--method", "get", "--url", f"https://management.azure.com/subscriptions/{sub}/providers/Microsoft.Consumption/budgets?api-version={BUDGET_API}")["value"]
    check("A budget exists", budgets, "A new subscription can need up to 48 hours.")
    check("Every budget has an alert that reaches someone", budgets and all(alerts(b) for b in budgets), "Find the budget with no alerts.")
    check("One budget warns you before 100%", any(n["threshold"] < 100 for b in budgets for n in alerts(b)))
    print("NOTE  This script cannot see MFA. Sign out, sign in again, and confirm that Azure asks for it.")


def private_storage(args):
    accounts = az("storage", "account", "list", "--resource-group", args.resource_group)
    check("The group has exactly one storage account", len(accounts) == 1)
    if len(accounts) != 1:
        return
    account = accounts[0]
    name = account["name"]
    check("Public access is off", account.get("allowBlobPublicAccess") is False)
    check("Shared key access is off", account.get("allowSharedKeyAccess") is False)
    check("It accepts HTTPS only, with TLS 1.2 or newer", account.get("enableHttpsTrafficOnly") and account.get("minimumTlsVersion") in ("TLS1_2", "TLS1_3"))
    service = az("storage", "account", "blob-service-properties", "show", "--account-name", name, "--resource-group", args.resource_group)
    keep = service.get("deleteRetentionPolicy") or {}
    check("Deleted files are kept for 7 days or more", keep.get("enabled") and (keep.get("days") or 0) >= 7)
    me = az("ad", "signed-in-user", "show")["id"]
    roles = az("role", "assignment", "list", "--scope", account["id"], "--assignee", me)
    check("You can write data through a role on this account", any(r["roleDefinitionName"] == "Storage Blob Data Contributor" for r in roles))
    code = status_of(f"https://{name}.blob.core.windows.net/contracts/contract.txt")
    check("A request without sign-in is refused", code is not None and code >= 400, "No answer, or the file is public.")


def covers(rule, port):
    """True when a security rule applies to this port."""
    ranges = (rule.get("destinationPortRanges") or []) + [rule.get("destinationPortRange")]
    for item in filter(None, ranges):
        low, _, high = item.partition("-")
        if item == "*" or int(low) <= port <= int(high or low):
            return True
    return False


def open_to_all(rule):
    sources = (rule.get("sourceAddressPrefixes") or []) + [rule.get("sourceAddressPrefix")]
    return any(s in ("*", "Internet", "0.0.0.0/0") for s in sources)


def linux_web_server(args):
    group = args.resource_group
    servers = az("vm", "list", "--resource-group", group, "--show-details")
    check("The group has exactly one server", len(servers) == 1)
    if len(servers) != 1:
        return
    server = servers[0]
    linux = (server.get("osProfile") or {}).get("linuxConfiguration") or {}
    check("The server is running", server.get("powerState") == "VM running")
    check("Password sign-in is off", linux.get("disablePasswordAuthentication") is True)
    subnets = [s for n in az("network", "vnet", "list", "--resource-group", group) for s in n["subnets"]]
    check("Every subnet has a security group", subnets and all(s.get("networkSecurityGroup") for s in subnets))
    rules = [r for g in az("network", "nsg", "list", "--resource-group", group) for r in g["securityRules"] if r["direction"] == "Inbound"]
    ssh = [r for r in rules if r["access"] == "Allow" and covers(r, 22)]
    check("SSH is allowed, but not from the whole internet", ssh and not any(open_to_all(r) for r in ssh))
    web = sorted((r for r in rules if covers(r, 80) and open_to_all(r)), key=lambda r: r["priority"])
    check("The first rule that matches web traffic allows it", web and web[0]["access"] == "Allow", "Read the rules in priority order.")
    address = (server.get("publicIps") or "").split(",")[0]
    check("The page answers from your computer", address and status_of(f"http://{address}/") == 200, "It can take a few minutes after creation.")


def teardown(_):
    groups = az("group", "list", "--tag", "purpose=learning")
    check("No lab resource groups are left", not groups, f"{len(groups)} left. Delete them with az group delete.")
    for kind, text in (("Microsoft.Compute/virtualMachines", "servers"), ("Microsoft.Compute/disks", "disks"), ("Microsoft.Network/publicIPAddresses", "public addresses")):
        found = az("resource", "list", "--resource-type", kind)
        check(f"No {text} are left in this subscription", not found, f"{len(found)} found. Ignore this if you use them for something else.")
    print("NOTE  Costs can appear a day late. Look at Cost analysis in the portal tomorrow.")


def main():
    parser = argparse.ArgumentParser(description="Check an Azure lab. Read-only.")
    labs = {"account-safety": account_safety, "private-storage": private_storage, "linux-web-server": linux_web_server, "teardown": teardown}
    parser.add_argument("lab", choices=labs)
    parser.add_argument("--resource-group")
    args = parser.parse_args()
    if args.lab in ("private-storage", "linux-web-server") and not args.resource_group:
        parser.error("this lab needs --resource-group")
    try:
        labs[args.lab](args)
    except CheckError as error:
        print(f"STOP  {error}\n      If you are not signed in, run az login and try again.")
        return 2
    print(f"\n{sum(results)} of {len(results)} checks passed.")
    return 0 if all(results) else 1


if __name__ == "__main__":
    sys.exit(main())
