// js/index.js
// Carrega os produtos da tabela 'produtos' em um grid e redireciona para login.html ao clicar

document.addEventListener('DOMContentLoaded', () => {
    const gridProdutos = document.getElementById('grid-produtos');
    const mensagem = document.getElementById('mensagem');

    // Imagem padrão caso o produto não tenha URL/caminho definido ou falhe ao carregar
    const IMAGEM_PADRAO = 'https://placehold.co/400x300/e2e8f0/334155?text=Sem+Imagem';

    function exibirMensagem(texto, cor = '#b91c1c') {
        if (!mensagem) return;
        mensagem.textContent = texto;
        mensagem.style.color = cor;
    }

    function formatarPreco(valor) {
        const numero = Number(valor);
        if (Number.isNaN(numero)) return 'R$ 0,00';
        return numero.toLocaleString('pt-BR', {
            style: 'currency',
            currency: 'BRL'
        });
    }

    function obterClienteSupabase() {
        if (typeof _supabase !== 'undefined' && _supabase) {
            return _supabase;
        }
        return null;
    }

    function irParaLoginComProduto(item) {
        try {
            localStorage.setItem('produtoSelecionado', JSON.stringify({
                id_produto: item.id_produto,
                produto: item.produto,
                preco: item.preco
            }));
        } catch (err) {
            console.warn('Não foi possível salvar produtoSelecionado no localStorage:', err);
        }
        window.location.href = 'login.html';
    }

    function criarCardProduto(item) {
        const card = document.createElement('article');
        card.className = 'card-produto';
        card.tabIndex = 0;
        card.setAttribute('role', 'button');
        card.setAttribute('aria-label', `Ver ${item.produto} e ir para login`);

        const img = document.createElement('img');
        img.className = 'card-produto-img';
        img.src = item.imagem && String(item.imagem).trim() !== '' ? item.imagem.trim() : IMAGEM_PADRAO;
        img.alt = item.produto || 'Produto';
        img.loading = 'lazy';
        img.addEventListener('error', () => {
            if (img.src !== IMAGEM_PADRAO) {
                img.src = IMAGEM_PADRAO;
            }
        });

        const corpo = document.createElement('div');
        corpo.className = 'card-produto-corpo';

        const titulo = document.createElement('h3');
        titulo.className = 'card-produto-titulo';
        titulo.textContent = item.produto || 'Produto sem nome';

        const preco = document.createElement('p');
        preco.className = 'card-produto-preco';
        preco.textContent = formatarPreco(item.preco);

        const estoque = document.createElement('span');
        estoque.className = 'card-produto-estoque';
        const qtd = Number(item.quantidade ?? 0);
        estoque.textContent = qtd > 0 ? `Em estoque: ${qtd}` : 'Sem estoque';

        corpo.appendChild(titulo);
        corpo.appendChild(preco);
        corpo.appendChild(estoque);

        card.appendChild(img);
        card.appendChild(corpo);

        card.addEventListener('click', () => irParaLoginComProduto(item));
        card.addEventListener('keydown', (event) => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                irParaLoginComProduto(item);
            }
        });

        return card;
    }

    async function carregarProdutosVitrine() {
        if (!gridProdutos) return;

        const cliente = obterClienteSupabase();
        if (!cliente) {
            gridProdutos.innerHTML = '<p class="vitrine-vazio">Conexão com o banco não inicializada.</p>';
            exibirMensagem('Verifique o arquivo js/conectar.js e o SDK do Supabase.');
            return;
        }

        try {
            const { data, error } = await cliente
                .from('produtos')
                .select('id_produto, produto, quantidade, preco, imagem')
                .order('id_produto', { ascending: false });

            if (error) {
                console.error('Erro ao carregar produtos na vitrine:', error);
                gridProdutos.innerHTML = '<p class="vitrine-vazio">Não foi possível carregar os produtos.</p>';
                exibirMensagem('Erro ao buscar produtos: ' + error.message);
                return;
            }

            gridProdutos.innerHTML = '';

            if (!data || data.length === 0) {
                gridProdutos.innerHTML = '<p class="vitrine-vazio">Nenhum produto cadastrado no momento.</p>';
                return;
            }

            data.forEach((item) => {
                gridProdutos.appendChild(criarCardProduto(item));
            });
        } catch (err) {
            console.error('Erro inesperado ao carregar vitrine:', err);
            gridProdutos.innerHTML = '<p class="vitrine-vazio">Erro inesperado ao carregar produtos.</p>';
        }
    }

    carregarProdutosVitrine();
});