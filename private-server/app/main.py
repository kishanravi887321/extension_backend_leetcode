import os
from ipaddress import ip_address

from fastapi import FastAPI, Header, HTTPException, Request, status

app = FastAPI(title="Private Server", version="1.0.0")

ALLOWED_CALLER_PORT = os.getenv("ALLOWED_CALLER_PORT", "8178")
SERVER_SECRET = os.getenv("SERVER_SECRET", "123456")


def is_loopback(host: str | None) -> bool:
    if not host:
        return False
    try:
        return ip_address(host).is_loopback
    except ValueError:
        return False


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/server-secret")
async def server_secret(
    request: Request,
    x_internal_port: str | None = Header(default=None),
) -> dict[str, str]:
    # A local service cannot reliably identify the caller's listening port from
    # the TCP connection. The loopback check is the actual network boundary;
    # the header lets the caller declare its configured service port.
    caller_host = request.client.host if request.client else None
    if not is_loopback(caller_host) or x_internal_port != ALLOWED_CALLER_PORT:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the local service on the allowed port may access this route",
        )

    print("Private server route accessed successfully")
    return {
        "message": "Server secret retrieved successfully",
        "key": SERVER_SECRET,
    }