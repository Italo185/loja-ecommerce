import { useEffect, useState } from 'react';
import { Alert, Button, FlatList, SafeAreaView, StyleSheet, Text, TextInput, View } from 'react-native';


const API = 'http://192.168.0.10:8000';
const reais = (c) => 'R$ ' + (c / 100).toFixed(2).replace('.', ',');

export default function App() {
  const [produtos, setProdutos] = useState([]);
  const [busca, setBusca] = useState('');
  const [carrinho, setCarrinho] = useState({});
  const [erro, setErro] = useState('');
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    fetch(`${API}/produtos?busca=${encodeURIComponent(busca)}`)
      .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then((d) => { setProdutos(d); setErro(''); })
      .catch(() => setErro('Não foi possível carregar os produtos. Confira se a API está rodando.'));
  }, [busca, versao]);

  const itens = Object.values(carrinho);
  const total = itens.reduce((s, i) => s + i.preco * i.quantidade, 0);

  const adicionar = (p) => setCarrinho((c) => {
    const q = c[p.id]?.quantidade ?? 0;
    if (q >= p.estoque) return c;
    return { ...c, [p.id]: { produto_id: p.id, preco: p.preco_centavos, quantidade: q + 1 } };
  });

  async function finalizar() {
    try {
      const r = await fetch(`${API}/pedidos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itens }),
      });
      const d = await r.json();
      if (!r.ok) return Alert.alert('Pedido não concluído', String(d.detail));
      setCarrinho({});
      setVersao((v) => v + 1);
      Alert.alert('Pedido feito', `Nº ${d.id}: ${reais(d.total_centavos)}`);
    } catch {
      Alert.alert('Sem conexão', 'Tente novamente.');
    }
  }

  return (
    <SafeAreaView style={s.tela}>
      <Text style={s.titulo}>Loja</Text>
      <TextInput style={s.busca} placeholder="Buscar produto" value={busca} onChangeText={setBusca} />
      {!!erro && <Text>{erro}</Text>}
      <FlatList
        data={produtos}
        keyExtractor={(p) => String(p.id)}
        renderItem={({ item }) => (
          <View style={s.linha}>
            <View>
              <Text style={s.nome}>{item.nome}</Text>
              <Text>{reais(item.preco_centavos)} (estoque: {item.estoque})</Text>
              <Text>No carrinho: {carrinho[item.id]?.quantidade ?? 0}</Text>
            </View>
            <Button title="Adicionar" onPress={() => adicionar(item)} />
          </View>
        )}
      />
      <Button title={`Finalizar pedido: ${reais(total)}`} onPress={finalizar} disabled={!itens.length} />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  tela: { flex: 1, padding: 16, paddingTop: 48, backgroundColor: '#fff' },
  titulo: { fontSize: 28, fontWeight: 'bold' },
  busca: { borderWidth: 1, borderColor: '#999', borderRadius: 8, padding: 10, marginVertical: 12 },
  linha: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderColor: '#ddd' },
  nome: { fontSize: 18, fontWeight: '600' },
});
