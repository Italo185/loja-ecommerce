import sqlite3
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

DB = "loja.db"
app = FastAPI(title="Loja API")

def db():
    con = sqlite3.connect(DB)
    con.row_factory = sqlite3.Row
    return con

def init():
    con = db()
    with con:
        con.execute("CREATE TABLE IF NOT EXISTS produtos (id INTEGER PRIMARY KEY, nome TEXT, preco_centavos INTEGER, estoque INTEGER)")
        con.execute("CREATE TABLE IF NOT EXISTS pedidos (id INTEGER PRIMARY KEY, total_centavos INTEGER)")
        if not con.execute("SELECT 1 FROM produtos").fetchone():
            con.executemany("INSERT INTO produtos (nome, preco_centavos, estoque) VALUES (?,?,?)",
                [("Ventilador", 18990, 10), ("Liquidificador", 12990, 5), ("Cadeira", 8990, 20)])
    con.close()

init()

class Item(BaseModel):
    produto_id: int
    quantidade: int = Field(gt=0)

class Pedido(BaseModel):
    itens: list[Item] = Field(min_length=1)

@app.get("/produtos")
def listar(busca: str = ""):
    con = db()
    rows = con.execute("SELECT * FROM produtos WHERE nome LIKE ?", (f"%{busca}%",)).fetchall()
    con.close()
    return [dict(r) for r in rows]

@app.post("/pedidos", status_code=201)
def criar(pedido: Pedido):
    con = db()
    try:
        with con:
            total = 0
            for i in pedido.itens:
                cur = con.execute("UPDATE produtos SET estoque = estoque - ? WHERE id = ? AND estoque >= ?",
                                  (i.quantidade, i.produto_id, i.quantidade))
                if cur.rowcount == 0:
                    raise HTTPException(409, f"Produto {i.produto_id} inexistente ou sem estoque")
                preco = con.execute("SELECT preco_centavos FROM produtos WHERE id = ?", (i.produto_id,)).fetchone()[0]
                total += preco * i.quantidade
            pid = con.execute("INSERT INTO pedidos (total_centavos) VALUES (?)", (total,)).lastrowid
        return {"id": pid, "total_centavos": total}
    finally:
        con.close()