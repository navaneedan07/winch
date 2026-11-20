"""Production-oriented Exotel stream gateway and customer session resolver."""
import asyncio
import base64
import binascii
import hmac
import json
import logging
import os
import re
import secrets
import time
from aiohttp import WSMessageTypeError, web

log=logging.getLogger("winch.gateway")
def routing_number(value):
    # Exotel may present the same Indian number with a domestic trunk prefix.
    digits = value.replace(" ", "").replace("-", "")
    if re.fullmatch(r"0[1-9][0-9]{9}", digits):
        return "+91" + digits[1:]
    return digits

def secret(name,minimum=32):
    value=os.environ.get(name,"")
    if len(value)<minimum or len(value)>256:raise RuntimeError("Invalid deployment secret: "+name)
    return value

class Session:
    def __init__(self,call=None,expected_from="",expected_to="",expires=900):
        self.call=call;self.id=secrets.token_urlsafe(20);self.key=secrets.token_urlsafe(32)
        self.expected_from=expected_from;self.expected_to=expected_to
        self.expires=time.monotonic()+expires;self.window=None;self.version=0;self.socket=None;self.ended=False
    def close(self):
        self.ended=True;self.window=None;self.key=""

def app(admin,provider_user,provider_password,account):
    if len(admin)<24 or not account:raise ValueError("Invalid gateway credentials")
    sessions={};sessions_lock=asyncio.Lock()
    base=os.environ.get("WINCH_PUBLIC_BASE","").rstrip("/")
    origin=os.environ.get("WINCH_CUSTOMER_ORIGIN","")
    if base:
        from urllib.parse import urlparse
        if urlparse(base).scheme!="https" or not urlparse(base).netloc:raise ValueError("Public base URL must use HTTPS")
    if origin:
        from urllib.parse import urlparse
        if urlparse(origin).scheme!="https" or not urlparse(origin).netloc:raise ValueError("Customer origin must use HTTPS")
    def authorized(req,expected):
        got=req.headers.get("Authorization","")
        if not hmac.compare_digest(got.encode(),expected.encode()):raise web.HTTPUnauthorized()
    async def end(s):
        s.close()
        if s.socket is not None and not s.socket.closed:await s.socket.close()
        sessions.pop(s.id,None)
    async def cleanup(application):
        async def sweep():
            while True:
                await asyncio.sleep(2)
                async with sessions_lock:
                    for s in list(sessions.values()):
                        if s.expires<=time.monotonic():await end(s)
        task=asyncio.create_task(sweep());yield;task.cancel()
        try:await task
        except asyncio.CancelledError:pass
        for s in list(sessions.values()):await end(s)
    async def create(req):
        authorized(req,"Bearer "+admin)
        if req.content_type!="application/json":raise web.HTTPUnsupportedMediaType()
        data=await req.json()
        if not isinstance(data,dict):raise web.HTTPBadRequest()
        if data.get("caller_consented") is not True or data.get("customer_consented") is not True:raise web.HTTPForbidden()
        call=str(data.get("call_sid") or "")
        expected_from=str(data.get("expected_from") or "")
        expected_to=str(data.get("expected_to") or "")
        if call and not re.fullmatch(r"[A-Za-z0-9_-]{6,128}",call):raise web.HTTPBadRequest()
        for number in (expected_from,expected_to):
            if number and not re.fullmatch(r"\+?[0-9*# -]{5,24}",number):raise web.HTTPBadRequest()
        if not call and not (expected_from or expected_to):raise web.HTTPBadRequest(text="An armed session must be bound to an expected caller or destination")
        async with sessions_lock:
            if len(sessions)>=16 or any(not s.call and not s.ended for s in sessions.values()):raise web.HTTPConflict(text="A call is already armed")
            if call and any(s.call==call for s in sessions.values()):raise web.HTTPConflict()
            s=Session(call,expected_from,expected_to);sessions[s.id]=s
        url=f"{base}/listen/{s.id}#{s.key}" if base else f"/listen/{s.id}#{s.key}"
        return web.json_response({"url":url,"token":s.key,"path":f"/listen/{s.id}","expires_in":900},headers={"Cache-Control":"no-store"})
    async def resolve(req):
        if not base:raise web.HTTPServiceUnavailable(text="Public HTTPS host is not configured")
        if origin and req.headers.get("Origin")!=origin:raise web.HTTPForbidden()
        # Exotel appends CallSid to the configured HTTPS resolver URL. Bind the
        # customer grant to that exact call before returning its WSS endpoint.
        call=req.query.get("CallSid") or req.query.get("call_sid")
        if not call or not re.fullmatch(r"[A-Za-z0-9_-]{6,128}",call):raise web.HTTPBadRequest(text="Missing or invalid CallSid")
        call_from=req.query.get("CallFrom","");call_to=req.query.get("CallTo","")
        async with sessions_lock:
            s=next((x for x in sessions.values() if x.call==call and not x.ended and x.expires>time.monotonic()),None)
            if s is None:
                armed=[x for x in sessions.values() if not x.call and not x.ended and x.expires>time.monotonic() and
                    (not x.expected_from or routing_number(x.expected_from)==routing_number(call_from)) and
                    (not x.expected_to or routing_number(x.expected_to)==routing_number(call_to))]
                if len(armed)==1:
                    s=armed[0];s.call=call
                elif len(armed)>1:raise web.HTTPConflict(text="Ambiguous consent grants")
            if not s or s.socket is not None:raise web.HTTPForbidden(text="No active consent grant for this call")
        ws_base = "wss://" + base.removeprefix("https://")
        ws_url=f"{ws_base}/media?sid={s.id}&grant={s.key}"
        return web.json_response({"url":ws_url},headers={"Cache-Control":"no-store","Referrer-Policy":"no-referrer"})
    async def health(req):return web.json_response({"status":"ok" if base else "awaiting_public_host"},headers={"Cache-Control":"no-store"})
    async def listen(req):
        s=sessions.get(req.match_info["id"])
        if not s or s.ended or s.expires<=time.monotonic():raise web.HTTPGone()
        authorized(req,"Bearer "+s.key)
        if req.method=="DELETE":await end(s);return web.Response(status=204)
        try:after=int(req.query.get("after","0"))
        except ValueError:raise web.HTTPBadRequest()
        for _ in range(16):
            if s.ended:raise web.HTTPGone()
            if s.window is not None and s.version>after:
                return web.Response(body=s.window,content_type="application/octet-stream",headers={"Cache-Control":"no-store","X-Window":str(s.version)})
            await asyncio.sleep(.25)
        return web.Response(status=204,headers={"Cache-Control":"no-store"})
    async def media(req):
        candidate=sessions.get(req.query.get("sid",""))
        if (not candidate or candidate.ended or candidate.expires<=time.monotonic() or
            not hmac.compare_digest(req.query.get("grant","").encode(),candidate.key.encode()) or candidate.socket is not None):
            raise web.HTTPUnauthorized()
        ws=web.WebSocketResponse(max_msg_size=128000,heartbeat=15);await ws.prepare(req)
        s=None;sid=None;pending=bytearray();last=None;rate=0
        try:
            async with asyncio.timeout(900):
                while not ws.closed:
                    packet=await ws.receive_json(timeout=15);event=packet.get("event")
                    if event=="connected":continue
                    if event=="start" and not s:
                        start=packet["start"]
                        async with sessions_lock:
                            candidate=sessions.get(req.query.get("sid",""))
                            if (not candidate or candidate.call!=start.get("call_sid") or
                                not hmac.compare_digest(req.query.get("grant","").encode(),candidate.key.encode()) or
                                candidate.socket is not None or start.get("account_sid")!=account):break
                            fmt=start["media_format"];rate=int(fmt["sample_rate"])
                            if rate not in (8000,16000) or str(fmt.get("encoding","")).lower() not in ("raw/slin","audio/l16","audio/x-l16","audio/pcm","pcm","slin","pcm_s16le","base64"):break
                            sid=packet.get("stream_sid")
                            if not isinstance(sid,str) or not sid or sid!=start.get("stream_sid"):break
                            s=candidate;s.socket=ws
                        continue
                    if not s or s.ended or packet.get("stream_sid")!=sid:break
                    if event=="stop":break
                    if event!="media":continue
                    chunk=packet["media"];seq=int(chunk["chunk"])
                    if last is not None and seq<=last:continue
                    if last is not None and seq!=last+1:pending.clear()
                    last=seq
                    raw=base64.b64decode(chunk["payload"],validate=True)
                    if len(raw)%2 or len(raw)>rate*2:break
                    if rate==8000:
                        import array
                        samples=array.array("h");samples.frombytes(raw)
                        raw=array.array("h",(x for sample in samples for x in (sample,sample))).tobytes()
                    pending.extend(raw)
                    while len(pending)>=192000:
                        s.window=bytes(pending[:192000]);s.version+=1;del pending[:160000]
        except (ValueError,TypeError,KeyError,TimeoutError,binascii.Error,WSMessageTypeError):pass
        except Exception:
            log.exception("Unexpected stream error")
        finally:
            pending.clear()
            if s is not None:
                async with sessions_lock:
                    await end(s)
            await ws.close()
        return ws
    async def error_middleware(app,handler):
        async def wrapped(req):
            try:return await handler(req)
            except web.HTTPException as e:
                headers=dict(e.headers)
                headers.pop("Content-Type",None)
                return web.json_response({"error":e.reason},status=e.status,headers=headers)
            except Exception:
                log.exception("Gateway request failed")
                return web.json_response({"error":"Gateway unavailable"},status=500)
        return wrapped
    application=web.Application(client_max_size=16384,middlewares=[error_middleware])
    application.cleanup_ctx.append(cleanup)
    application.router.add_get("/health",health)
    application.router.add_post("/sessions",create)
    application.router.add_get("/resolve",resolve)
    application.router.add_get("/media",media)
    application.router.add_get("/listen/{id}",listen,allow_head=False)
    application.router.add_delete("/listen/{id}",listen)
    return application

if __name__=="__main__":
    logging.basicConfig(level=os.getenv("LOG_LEVEL","WARNING"),format="%(levelname)s %(message)s")
    web.run_app(app(secret("WINCH_GATEWAY_ADMIN"),"","",secret("WINCH_EXOTEL_ACCOUNT",1)),host=os.getenv("WINCH_BIND_HOST","0.0.0.0"),port=int(os.getenv("PORT","8080")),access_log=None)
