"""Gera o index.html. Requer: npm i pdfjs-dist@3.11.174 fflate@0.8.2 (na pasta src)."""
import pathlib
src = pathlib.Path(__file__).parent
lib = src / 'node_modules/pdfjs-dist/legacy/build'
safe = lambda p: p.read_text().replace('</script', '<\\/script')
html = (src / 'app.html').read_text()
html = html.replace('/*PDFJS*/', safe(lib / 'pdf.min.js') + '\n;' + safe(src / 'node_modules/fflate/umd/index.js')).replace('/*WORKER*/', safe(lib / 'pdf.worker.min.js'))
html = html.replace('/*GESTAO*/', (src / 'gestao.js').read_text())
html = html.replace('/*TROCAS*/', (src / 'trocas.js').read_text())
html = html.replace('/*PARSER*/', (src / 'parser.js').read_text().split('if(typeof module')[0])
import base64
sig = src / 'assinatura.jpg'
html = html.replace('/*SIGN*/', base64.b64encode(sig.read_bytes()).decode() if sig.exists() else '')
opt = lambda n: (src / n).read_text().replace('</', '<\\/') if (src / n).exists() else 'null'
html = html.replace('/*FICHAS*/', (src / 'fichas.js').read_text().split('if(typeof module')[0])
html = html.replace('/*CARTA*/', (src / 'carta.js').read_text())
html = html.replace('/*SEED*/null', opt('seed.json')).replace('/*MODELO*/null', opt('modelo.json'))
(src.parent / 'index.html').write_text(html)
