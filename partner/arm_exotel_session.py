"""Arm an Exotel stream gateway session and output the Android test invitation."""
import argparse
import json
import os
import sys
import urllib.request
from pathlib import Path

def load_gateway_env():
    env_path = Path(__file__).parent / "gateway.env"
    env_vars = {}
    if env_path.exists():
        for line in env_path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                env_vars[k.strip()] = v.strip()
    return env_vars

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--caller", default="+919876543210", help="Expected caller SIM phone number (e.g. +919876543210)")
    parser.add_argument("--dest", default="08047291454", help="Configured Exophone destination (default: 08047291454)")
    parser.add_argument("--gateway", default="http://127.0.0.1:8772", help="Local carrier gateway address")
    args = parser.parse_args()

    env_vars = load_gateway_env()
    admin_token = env_vars.get("WINCH_GATEWAY_ADMIN", "")
    public_base = env_vars.get("WINCH_PUBLIC_BASE", "")

    if not admin_token:
        print("[!] Error: WINCH_GATEWAY_ADMIN not found in partner/gateway.env")
        sys.exit(1)

    payload = {
        "caller_consented": True,
        "customer_consented": True,
        "expected_from": args.caller,
        "expected_to": args.dest
    }

    req = urllib.request.Request(
        f"{args.gateway}/sessions",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {admin_token}",
            "Content-Type": "application/json"
        },
        method="POST"
    )

    try:
        with urllib.request.urlopen(req) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            print("=" * 64)
            print("  WINCH Exotel Session Armed Successfully")
            print("=" * 64)
            print(f"\n[+] Private Handset Invitation:\n    {data['url']}")
            print(f"\n[+] Valid For: {data.get('expires_in', 900)} seconds (15 minutes)")
            print(f"\n[+] Exotel Applet Stream URL:\n    {public_base}/resolve")
            print("\n[+] Handset Steps (Aster Bank Demo APK):")
            print("    1. Open 'Call speech protection' in Aster Bank Demo.")
            print("    2. Paste the Private Handset Invitation URL above.")
            print("    3. Tap 'Set up one-tap conference test'.")
            print("    4. Ensure Aster Bank is set as Default Phone App.")
            print("    5. Receive incoming call and tap 'Protect this call'.")
            print("=" * 64)
    except urllib.error.HTTPError as e:
        error_body = e.read().decode("utf-8")
        print(f"[!] Gateway Error ({e.code}): {error_body}")
        sys.exit(1)
    except Exception as e:
        print(f"[!] Connection failed: {e}")
        sys.exit(1)

if __name__ == "__main__":
    main()
