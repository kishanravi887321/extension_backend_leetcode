# Private FastAPI server

This service listens on `127.0.0.1:8179` by default. The `/server-secret`
route is available only to loopback callers that send:

```http
X-Internal-Port: 8178
```

The header identifies the configured caller service. It is not a substitute
for authentication, so keep this service bound to loopback and set a strong
`SERVER_SECRET` in `.env`.

## Run

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
python run.py
```

The existing JavaScript service should call:

```js
fetch("http://127.0.0.1:8179/server-secret", {
  headers: { "X-Internal-Port": "8178" }
});
```