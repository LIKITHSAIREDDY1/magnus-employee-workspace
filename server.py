from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs
from pathlib import Path
from datetime import date
import sqlite3, json, os, secrets, hashlib, hmac, time, base64, binascii, re, mimetypes
from contextlib import contextmanager

ROOT = Path(__file__).resolve().parent
DB = Path(os.environ.get("MAGNUS_DB", ROOT / "magnus.sqlite3"))
SKILLS = ["AWS", "DevOps", "Full Stack Developer", "Middleware", "QA-Automation", "WebServices"]
CITIES = {"Bangladesh":["Dhaka"], "Canada":["Toronto","Vancouver"], "China":["Beijing","Shanghai"], "France":["Paris"], "India":["Bengaluru","Chennai","Delhi","Hyderabad","Mumbai","Pune"], "Japan":["Tokyo"], "Nepal":["Kathmandu"], "Sri Lanka":["Colombo"], "UK":["London"], "USA":["New York","San Francisco","Seattle"]}
SESSIONS = {}
@contextmanager
def connect():
    c = sqlite3.connect(DB, timeout=10)
    c.row_factory = sqlite3.Row
    try:
        with c: yield c
    finally:
        c.close()
def init():
    with connect() as c:
        c.executescript("""
        CREATE TABLE IF NOT EXISTS employees(id INTEGER PRIMARY KEY AUTOINCREMENT, firstName TEXT NOT NULL, lastName TEXT NOT NULL, email TEXT NOT NULL UNIQUE COLLATE NOCASE, mobile TEXT NOT NULL, dob TEXT NOT NULL, gender TEXT NOT NULL, address TEXT NOT NULL, country TEXT NOT NULL, city TEXT NOT NULL, skills TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS images(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, mime TEXT NOT NULL, data BLOB NOT NULL);
        """)
def employee(row):
    d = dict(row)
    d["skills"] = json.loads(d["skills"])
    return d
def validate(d):
    if not isinstance(d, dict): raise ValueError("Expected an object")
    fields = ["firstName","lastName","email","mobile","dob","gender","address","country","city"]
    v = {k:str(d.get(k,"")).strip() for k in fields}
    if not all(v[k] for k in ["firstName","lastName","email","mobile"]): raise ValueError("Name, email and mobile are required")
    if any(len(x)>1000 for x in v.values()): raise ValueError("Field too long")
    if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+",v["email"]): raise ValueError("Invalid email")
    if not re.fullmatch(r"[+0-9 ()-]{7,25}",v["mobile"]): raise ValueError("Invalid mobile number")
    if v["dob"]:
        try:
            if date.fromisoformat(v["dob"]) > date.today(): raise ValueError()
        except ValueError: raise ValueError("Invalid birth date")
    if v["gender"] not in ["","Male","Female","Other"]: raise ValueError("Invalid gender")
    if v["country"] and v["country"] not in CITIES: raise ValueError("Invalid country")
    if v["city"] and not v["country"]: raise ValueError("Select a country first")
    s = d.get("skills",[])
    if not isinstance(s,list) or any(x not in SKILLS for x in s): raise ValueError("Invalid skills")
    v["skills"] = json.dumps(list(dict.fromkeys(s)))
    return v

class Handler(BaseHTTPRequestHandler):
    def reply(self, status, obj, headers=None):
        raw = json.dumps(obj).encode()
        self.send_response(status)
        self.send_header("Content-Type","application/json; charset=utf-8")
        self.send_header("Content-Length",str(len(raw)))
        self.send_header("Cache-Control","no-store")
        for k,v in (headers or {}).items(): self.send_header(k,v)
        self.end_headers()
        self.wfile.write(raw)
    def binary(self, data, mime):
        self.send_response(200)
        self.send_header("Content-Type",mime)
        self.send_header("Content-Length",str(len(data)))
        self.send_header("X-Content-Type-Options","nosniff")
        self.end_headers()
        self.wfile.write(data)
    def token(self):
        m = re.search(r"(?:^|;\s*)magnus_session=([a-f0-9]+)",self.headers.get("Cookie",""))
        return m.group(1) if m else ""
    def authenticated(self):
        return SESSIONS.get(self.token(),0)>time.time()
    def body(self):
        if self.headers.get_content_type() != "application/json": raise ValueError("JSON required")
        n=int(self.headers.get("Content-Length","0"))
        if n<1 or n>4_000_000: raise ValueError("Invalid request size")
        try: return json.loads(self.rfile.read(n))
        except (ValueError, UnicodeError): raise ValueError("Invalid JSON")
    def do_GET(self): self.dispatch("GET")
    def do_POST(self): self.dispatch("POST")
    def do_PUT(self): self.dispatch("PUT")
    def do_DELETE(self): self.dispatch("DELETE")
    def dispatch(self, method):
        u=urlparse(self.path); p=u.path; q=parse_qs(u.query)
        if method=="GET" and p.startswith("/demo/"):
            if p=="/demo/image.svg":
                return self.binary(b'<svg xmlns="http://www.w3.org/2000/svg" width="120" height="70"><rect width="120" height="70" fill="#245d85"/><text x="15" y="40" fill="white">Demo image</text></svg>',"image/svg+xml")
            match=re.fullmatch(r"/demo/status/(200|201|301|404|500)",p)
            if match:
                code=int(match[1])
                if code==301:
                    self.send_response(301); self.send_header("Location","/demo/status/200"); self.end_headers(); return
                return self.reply(code,{"status":code,"message":"Local status demonstration"})
            return self.reply(404,{"error":"Demo resource not found"})
        if not p.startswith("/api/"):
            if method!="GET": return self.reply(405,{"error":"Method not allowed"})
            name={"/":"index.html","/app.js":"app.js","/style.css":"style.css","/frame.html":"frame.html"}.get(p)
            if not name: return self.reply(404,{"error":"Not found"})
            f=ROOT/"static"/name
            return self.binary(f.read_bytes(),mimetypes.guess_type(name)[0] or "application/octet-stream")
        if method!="GET":
            origin=self.headers.get("Origin")
            if origin and urlparse(origin).netloc != self.headers.get("Host"):
                return self.reply(403,{"error":"Cross-origin request rejected"})
        try:
            if p=="/api/login" and method=="POST":
                d=self.body()
                email=os.environ.get("MAGNUS_EMAIL","training@jalaacademy.com")
                password=os.environ.get("MAGNUS_PASSWORD","jobprogram")
                if not isinstance(d,dict) or not hmac.compare_digest(str(d.get("email","")).encode(),email.encode()) or not hmac.compare_digest(str(d.get("password","")).encode(),password.encode()):
                    return self.reply(401,{"error":"Invalid credentials"})
                token=secrets.token_hex(32); SESSIONS[token]=time.time()+86400
                return self.reply(200,{"ok":True},{"Set-Cookie":f"magnus_session={token}; HttpOnly; SameSite=Strict; Path=/" + ("; Max-Age=86400" if d.get("remember") else "")})
            if not self.authenticated(): return self.reply(401,{"error":"Please sign in"})
            if p=="/api/logout" and method=="POST":
                SESSIONS.pop(self.token(),None)
                return self.reply(200,{"ok":True},{"Set-Cookie":"magnus_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0"})
            if p=="/api/meta" and method=="GET": return self.reply(200,{"cities":CITIES,"skills":SKILLS})
            if p=="/api/suggestions" and method=="GET":
                term=q.get("q",[""])[0].lower()[:100]
                with connect() as c:
                    names=[r[0] for r in c.execute("SELECT firstName || ' ' || lastName FROM employees ORDER BY firstName")]
                return self.reply(200,{"items":[x for x in sorted(set(SKILLS+list(CITIES)+names)) if term in x.lower()][:12]})
            if p=="/api/employees":
                if method=="GET":
                    name=q.get("name",[""])[0]; mobile=q.get("mobile",[""])[0]
                    page=max(1,int(q.get("page",["1"])[0])); size=10
                    with connect() as c:
                        args=("%"+name+"%","%"+mobile+"%")
                        where=" WHERE (firstName || ' ' || lastName) LIKE ? AND mobile LIKE ?"
                        total=c.execute("SELECT count(*) FROM employees"+where,args).fetchone()[0]
                        page=min(page,max(1,(total+size-1)//size))
                        rows=c.execute("SELECT * FROM employees"+where+" ORDER BY id DESC LIMIT ? OFFSET ?",(*args,size,(page-1)*size)).fetchall()
                    return self.reply(200,{"items":[employee(r) for r in rows],"total":total,"page":page,"pages":max(1,(total+size-1)//size)})
                if method=="POST":
                    v=validate(self.body())
                    with connect() as c:
                        cur=c.execute("INSERT INTO employees ("+",".join(v)+") VALUES ("+",".join("?" for _ in v)+")",list(v.values()))
                        row=c.execute("SELECT * FROM employees WHERE id=?",(cur.lastrowid,)).fetchone()
                    return self.reply(201,employee(row))
            m=re.fullmatch(r"/api/employees/(\d+)",p)
            if m:
                ident=int(m[1])
                with connect() as c:
                    row=c.execute("SELECT * FROM employees WHERE id=?",(ident,)).fetchone()
                    if not row: return self.reply(404,{"error":"Employee not found"})
                    if method=="GET": return self.reply(200,employee(row))
                    if method=="PUT":
                        v=validate(self.body())
                        c.execute("UPDATE employees SET "+",".join(k+"=?" for k in v)+" WHERE id=?",(*v.values(),ident))
                        return self.reply(200,employee(c.execute("SELECT * FROM employees WHERE id=?",(ident,)).fetchone()))
                    if method=="DELETE":
                        c.execute("DELETE FROM employees WHERE id=?",(ident,))
                        return self.reply(200,{"ok":True})
            if p=="/api/images":
                if method=="GET":
                    with connect() as c: rows=c.execute("SELECT id,name,mime,length(data) AS size FROM images ORDER BY id DESC").fetchall()
                    return self.reply(200,{"items":[dict(r) for r in rows]})
                if method=="POST":
                    d=self.body(); name=str(d.get("name","")).strip()
                    if not name or len(name)>150: raise ValueError("Image name required (max 150 characters)")
                    try: data=base64.b64decode(d.get("data",""),validate=True)
                    except (ValueError,binascii.Error): raise ValueError("Invalid image data")
                    mime="image/png" if data.startswith(b"\x89PNG\r\n\x1a\n") else "image/jpeg" if data.startswith(b"\xff\xd8\xff") else "image/gif" if data.startswith((b"GIF87a",b"GIF89a")) else ""
                    if not mime or len(data)>2_000_000: raise ValueError("Use PNG, JPEG or GIF up to 2 MB")
                    with connect() as c: ident=c.execute("INSERT INTO images(name,mime,data) VALUES(?,?,?)",(name,mime,data)).lastrowid
                    return self.reply(201,{"id":ident})
            m=re.fullmatch(r"/api/images/(\d+)",p)
            if m:
                ident=int(m[1])
                with connect() as c:
                    row=c.execute("SELECT * FROM images WHERE id=?",(ident,)).fetchone()
                    if not row: return self.reply(404,{"error":"Image not found"})
                    if method=="GET": return self.binary(row["data"],row["mime"])
                    if method=="PUT":
                        name=str(self.body().get("name","")).strip()
                        if not name or len(name)>150: raise ValueError("Invalid image name")
                        c.execute("UPDATE images SET name=? WHERE id=?",(name,ident))
                        return self.reply(200,{"ok":True})
                    if method=="DELETE":
                        c.execute("DELETE FROM images WHERE id=?",(ident,))
                        return self.reply(200,{"ok":True})
            return self.reply(404,{"error":"Endpoint not found"})
        except sqlite3.IntegrityError: return self.reply(409,{"error":"Email already exists"})
        except (ValueError,TypeError,AttributeError) as e: return self.reply(400,{"error":str(e)})
        except sqlite3.Error: return self.reply(500,{"error":"Database error"})
    def log_message(self, fmt, *args): pass

if __name__=="__main__":
    init()
    host=os.environ.get("HOST","127.0.0.1"); port=int(os.environ.get("PORT","8000"))
    import sys, webbrowser, threading
    try:
        httpd=ThreadingHTTPServer((host,port),Handler)
    except OSError as e:
        if "--open" not in sys.argv or e.errno not in (98, 48, 10048): raise
        httpd=ThreadingHTTPServer((host,0),Handler)
    url=f"http://127.0.0.1:{httpd.server_port}"
    print(f"Magnus running at {url}  (Ctrl+C to stop)",flush=True)
    if "--open" in sys.argv:
        threading.Timer(0.5,lambda: webbrowser.open(url)).start()
    try: httpd.serve_forever()
    except KeyboardInterrupt: pass
    finally: httpd.server_close()
