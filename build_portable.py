"""Build a portable HTML edition that runs without a server."""
from pathlib import Path
import json, sys
import server
root=Path(__file__).resolve().parent
static=root/"static"
def read(name): return (static/name).read_text(encoding="utf-8-sig")
def script(s): return "<script>\n"+s.replace("</script","<\\/script")+"\n</script>\n"
meta=json.dumps({"cities":server.CITIES,"skills":server.SKILLS},ensure_ascii=True)
frame=json.dumps(read("frame.html"),ensure_ascii=True)
html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Magnus Portable</title><style>'+read("style.css")+'</style></head><body><header><strong>Magnus</strong><span id="session"></span></header><div id="layout"><aside id="nav"></aside><main id="main"></main></div><div id="notice" role="status" aria-live="polite"></div>'
html+=script("window.magnusMeta="+meta+";window.magnusFrame="+frame+";")
html+=script(read("offline.js"))+script(read("app.js"))+"</body></html>"
out=Path(sys.argv[1]) if len(sys.argv)>1 else root/"magnus-offline.html"
out.write_text(html,encoding="utf-8")
print(out)
