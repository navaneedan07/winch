# Exotel stream gateway deployment

This service is the public HTTPS/WSS bridge between an Exotel **unidirectional Stream** applet and the customer-side on-device speech monitor. It does not record calls or send audio to a cloud speech model. Audio is kept in a short in-memory ring buffer and fetched by the customer monitor over TLS.

## Hosting requirements

- A public host with HTTPS/WSS, valid TLS, and a stable hostname (the resolver endpoint must be reachable by Exotel).
- Docker or Python 3.12; outbound/inbound WebSocket support; at least 256 MB RAM.
- Two secret values configured in the host's secret manager: `WINCH_GATEWAY_ADMIN` (32+ random chars) and `WINCH_EXOTEL_ACCOUNT` (the account SID from Exotel's Stream `start` event).
- `WINCH_PUBLIC_BASE` set to the service's HTTPS origin. `WINCH_CUSTOMER_ORIGIN` may be set to the customer app origin. Do not put secrets in source control, URLs shared publicly, or client-side code.

## Run locally or in a container

Run the synthetic local contract check before deployment:

```powershell
python -m unittest partner.carrier_gateway_test -v
```

This verifies the consent gate, one-call resolver binding, Exotel 8 kHz PCM windowing, and session cleanup. It does not verify Exotel account access, public TLS/WSS reachability, or a cellular call.

Copy `gateway.env.example` to a private env file, replace every placeholder, then run:

```powershell
docker build -f partner/Dockerfile -t winch-stream-gateway partner
docker run --rm --env-file partner/gateway.env -p 8080:8080 winch-stream-gateway
```

For a local-only smoke check, `http://127.0.0.1:8080/health` should return `awaiting_public_host` until `WINCH_PUBLIC_BASE` is configured. A public deployment should return `ok`.

## Exotel Stream applet

1. Confirm Exotel has enabled the **Stream** applet for this account and required Mumbai/KYC approvals. The applet's access/allow-list behavior is account-specific and must be confirmed with Exotel; the WSS endpoint uses a short-lived, one-call bearer grant.
2. Configure the Stream URL as `https://YOUR-HOST/resolve` (Exotel appends call metadata, including `CallSid`). Select **Once the second leg is connected** where that option is available, so the monitor does not start on ringing audio. Use the `Connect` applet as the next applet as needed by your call flow.
3. The resolver and one-use WSS grant bind the stream to an explicitly consented session and the returned `CallSid`. Avoid logging resolver/WSS query strings at the hosting proxy: they contain short-lived credentials.
4. The resolver returns the documented JSON shape `{"url":"wss://YOUR-HOST/media?..."}`. It only returns a stream URL when there is an unexpired, consented session bound to that exact `CallSid`; otherwise it returns HTTP 403 and does not authorize audio.
5. Obtain consent from every participant before starting a session and retain that consent event in your bank/application consent workflow. Do not test with real credentials, OTPs, or payments.

## Important integration gap

`POST /sessions` creates the private customer invitation after explicit consent booleans. If armed before a call, it requires at least an expected caller or destination number; the Exotel resolver only binds a session when those values match the call metadata and then binds it to that `CallSid`. A trusted bank/admin backend must call it and deliver the returned private `url` to the customer's authenticated app. Do not expose the admin bearer secret in the mobile app. Multiple simultaneous armed calls are deliberately rejected. Implement and security-review the bank-side consent/session broker before production; the demo gateway alone is not a complete bank integration.

## Privacy and operational limits

- This relay uses process memory only and has no audio file/recording path. A process restart drops all active sessions.
- It accepts Exotel's 8 kHz/16 kHz linear PCM variants, bounds message size, expires sessions after 15 minutes, and retains only a rolling speech window. Verify exact codec and tenant access behavior against the enabled Exotel account.
- It is a prototype integration, not RBI/NPCI approval or a production security certification. A bank must determine its lawful basis, consent wording, retention policy, data-flow/vendor review, incident controls, and applicable RBI/NPCI/DPDP obligations before deployment.
