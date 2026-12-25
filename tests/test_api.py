import unittest, tempfile, threading, json, urllib.request, urllib.error, http.cookiejar, os, sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import server

class ApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp=tempfile.TemporaryDirectory()
        server.DB=Path(cls.tmp.name)/"test.sqlite3"
        server.init()
        cls.http=server.ThreadingHTTPServer(("127.0.0.1",0),server.Handler)
        cls.thread=threading.Thread(target=cls.http.serve_forever,daemon=True)
        cls.thread.start()
        cls.base="http://127.0.0.1:"+str(cls.http.server_port)
    @classmethod
    def tearDownClass(cls):
        cls.http.shutdown();cls.http.server_close();cls.thread.join();cls.tmp.cleanup()
    def setUp(self):
        self.op=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
    def call(self,path,method="GET",data=None,headers=None):
        h=dict(headers or {})
        if data is not None: h["Content-Type"]="application/json"
        req=urllib.request.Request(self.base+path,data=json.dumps(data).encode() if data is not None else None,headers=h,method=method)
        try:
            with self.op.open(req) as r: return r.status,json.load(r)
        except urllib.error.HTTPError as e: return e.code,json.load(e)
    def login(self):
        self.assertEqual(self.call("/api/login","POST",{"email":os.environ.get("MAGNUS_EMAIL","training@jalaacademy.com"),"password":os.environ.get("MAGNUS_PASSWORD","jobprogram")})[0],200)
    def test_employee_lifecycle(self):
        self.assertEqual(self.call("/api/employees")[0],401)
        self.login()
        d=dict(firstName="Ada",lastName="Test",email="ada@example.test",mobile="1234567890",dob="1990-01-01",gender="Female",address="Test",country="India",city="Pune",skills=["AWS"])
        code,row=self.call("/api/employees","POST",d);self.assertEqual(code,201)
        ident=row["id"];path="/api/employees/"+str(ident)
        self.assertEqual(self.call("/api/employees","POST",d)[0],409)
        self.assertEqual(self.call("/api/employees?name=Ada")[1]["total"],1)
        self.assertEqual(self.call(path)[1]["skills"],["AWS"])
        d["city"]="Delhi";self.assertEqual(self.call(path,"PUT",d)[1]["city"],"Delhi")
        self.assertEqual(self.call(path,"DELETE")[0],200)
        self.assertEqual(self.call(path)[0],404)
    def test_validation_and_security(self):
        self.login()
        self.assertEqual(self.call("/api/employees","POST",{})[0],400)
        self.assertEqual(self.call("/api/logout","POST",headers={"Origin":"https://evil.example"})[0],403)
        self.assertEqual(self.call("/api/suggestions?q=AWS")[1]["items"],["AWS"])
        self.assertEqual(self.call("/api/meta")[0],200)
        self.assertEqual(self.call("/api/logout","POST")[0],200)
        self.assertEqual(self.call("/api/meta")[0],401)
    def test_images(self):
        self.login()
        import base64
        data=base64.b64encode(b"GIF89a"+b"test").decode()
        code,r=self.call("/api/images","POST",{"name":"test.gif","data":data})
        self.assertEqual(code,201)
        path="/api/images/"+str(r["id"])
        self.assertEqual(self.call(path,"PUT",{"name":"renamed.gif"})[0],200)
        self.assertEqual(self.call("/api/images")[1]["items"][0]["name"],"renamed.gif")
        with self.op.open(self.base+path) as r: self.assertEqual(r.headers["Content-Type"],"image/gif")
        self.assertEqual(self.call(path,"DELETE")[0],200)
        self.assertEqual(self.call("/api/images","POST",{"name":"bad","data":"AAAA"})[0],400)

if __name__=="__main__": unittest.main()
