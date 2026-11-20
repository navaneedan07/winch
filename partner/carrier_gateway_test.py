"""Contract test for consented, dynamically resolved Exotel media sessions."""
import base64
import os
import unittest
from urllib.parse import urlsplit
from aiohttp.test_utils import TestClient,TestServer
try:
    from carrier_gateway import app,secret
except ModuleNotFoundError:
    from partner.carrier_gateway import app,secret

class GatewayTest(unittest.IsolatedAsyncioTestCase):
    def test_short_exotel_account_sid_is_valid_configuration(self):
        previous=os.environ.get('WINCH_TEST_EXOTEL_SID')
        os.environ['WINCH_TEST_EXOTEL_SID']='sid1'
        try:self.assertEqual(secret('WINCH_TEST_EXOTEL_SID',1),'sid1')
        finally:
            if previous is None:os.environ.pop('WINCH_TEST_EXOTEL_SID',None)
            else:os.environ['WINCH_TEST_EXOTEL_SID']=previous

    async def test_consent_resolver_pcm_and_stop(self):
        secret='demo-'+'x'*32
        previous=os.environ.get('WINCH_PUBLIC_BASE')
        os.environ['WINCH_PUBLIC_BASE']='https://gateway.example'
        try:
            async with TestClient(TestServer(app(secret,'','', 'account'))) as client:
                admin={'Authorization':'Bearer '+secret}
                grant=dict(caller_consented=False,customer_consented=True)
                self.assertEqual((await client.post('/sessions',json=grant,headers=admin)).status,403)
                grant['caller_consented']=True
                response=await client.post('/sessions',json=grant,headers=admin)
                self.assertEqual(response.status,400)
                grant['expected_from']='+919999999999'
                response=await client.post('/sessions',json=grant,headers=admin)
                self.assertEqual(response.status,200)
                invitation=await response.json()
                phone={'Authorization':'Bearer '+invitation['token']}
                self.assertEqual((await client.get(invitation['path'])).status,401)
                unmatched=await client.get('/resolve?CallSid=other-123&CallFrom=%2B918888888888')
                self.assertEqual(unmatched.status,403)
                resolved=await client.get('/resolve?CallSid=call-123&CallFrom=09999999999')
                self.assertEqual(resolved.status,200)
                media=urlsplit((await resolved.json())['url'])
                self.assertEqual(media.scheme, "wss")
                async with client.ws_connect(media.path+'?'+media.query) as ws:
                    await ws.send_json({'event':'start','stream_sid':'s1','start':{'stream_sid':'s1','call_sid':'call-123','account_sid':'account',
                        'media_format':{'encoding':'raw/slin','sample_rate':8000}}})
                    data=base64.b64encode(b'\x01\x02'*8000).decode()
                    for i in range(6):await ws.send_json({'event':'media','stream_sid':'s1','media':{'chunk':i+1,'payload':data}})
                    response=await client.get(invitation['path'],headers=phone)
                    self.assertEqual(response.status,200)
                    self.assertEqual(await response.read(),b'\x01\x02'*96000)
                    await ws.send_json({'event':'stop','stream_sid':'s1'})
                    await ws.receive()
                self.assertEqual((await client.get(invitation['path'],headers=phone)).status,410)
        finally:
            if previous is None:os.environ.pop('WINCH_PUBLIC_BASE',None)
            else:os.environ['WINCH_PUBLIC_BASE']=previous

if __name__=='__main__':unittest.main()
