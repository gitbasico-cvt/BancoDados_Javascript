// js/compras.js
// Loja virtual com carrinho de compras e registro de pedidos na tabela 'vendas'

document.addEventListener('DOMContentLoaded', () => {
    const boasVindas = document.getElementById('boas-vindas-usuario');
    const btnSair = document.getElementById('btn-sair');
    const gridCompras = document.getElementById('grid-compras');
    const itensCarrinhoEl = document.getElementById('itens-carrinho');
    const totalItensEl = document.getElementById('total-itens');
    const totalValorEl = document.getElementById('total-valor');
    const btnFinalizar = document.getElementById('btn-finalizar-compra');
    const mensagem = document.getElementById('mensagem');

    const IMAGEM_PADRAO = 'https://placehold.co/400x300/e2e8f0/334155?text=Sem+Imagem';

    let produtosCatalogo = [];
    let carrinho = []; // { id_produto, produto, preco, imagem, estoque, quantidade }

    function obterClienteSupabase() {
        if (typeof _supabase !== 'undefined' && _supabase) {
            return _supabase;
        }
        return null;
    }

    function obterUsuarioLogado() {
        try {
            const raw = localStorage.getItem('usuarioLogado');
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (!parsed || !parsed.id) return null;
            return parsed;
        } catch (err) {
            console.error('Erro ao ler usuarioLogado:', err);
            return null;
        }
    }

    function exibirMensagem(texto, cor = '#b91c1c') {
        if (!mensagem) return;
        mensagem.textContent = texto;
        mensagem.style.color = cor;
    }

    function formatarMoeda(valor) {
        const num = Number(valor);
        if (Number.isNaN(num)) return 'R$ 0,00';
        return num.toLocaleString('pt-BR', {
            style: 'currency',
            currency: 'BRL'
        });
    }

    // Garante que existe usuário autenticado antes de usar a loja
    const usuarioLogado = obterUsuarioLogado();
    if (!usuarioLogado) {
        window.location.href = 'login.html';
        return;
    }

    if (boasVindas) {
        const nomeExibicao = usuarioLogado.nome || usuarioLogado.login || 'Usuário';
        boasVindas.textContent = `Olá, ${nomeExibicao} (${usuarioLogado.perfil || 'user'}) — monte seu carrinho`;
    }

    if (btnSair) {
        btnSair.addEventListener('click', () => {
            localStorage.removeItem('usuarioLogado');
            window.location.href = 'login.html';
        });
    }

    function adicionarAoCarrinho(produtoObj) {
        const idProd = Number(produtoObj.id_produto);
        const estoqueMax = Number(produtoObj.quantidade ?? 0);

        if (estoqueMax <= 0) {
            exibirMensagem(`"${produtoObj.produto}" está sem estoque disponível.`);
            return;
        }

        const existente = carrinho.find((item) => Number(item.id_produto) === idProd);

        if (existente) {
            if (existente.quantidade >= estoqueMax) {
                exibirMensagem(`Quantidade máxima em estoque atingida para "${produtoObj.produto}".`);
                return;
            }
            existente.quantidade += 1;
        } else {
            carrinho.push({
                id_produto: idProd,
                produto: produtoObj.produto,
                preco: Number(produtoObj.preco ?? 0),
                imagem: produtoObj.imagem,
                estoque: estoqueMax,
                quantidade: 1
            });
        }

        exibirMensagem('');
        renderizarCarrinho();
    }

    function alterarQuantidade(idProd, delta) {
        const idx = carrinho.findIndex((item) => Number(item.id_produto) === Number(idProd));
        if (idx === -1) return;

        const item = carrinho[idx];
        const novaQtd = item.quantidade + delta;

        if (novaQtd <= 0) {
            carrinho.splice(idx, 1);
        } else if (novaQtd > item.estoque) {
            exibirMensagem(`Só há ${item.estoque} unidade(s) de "${item.produto}" em estoque.`);
            return;
        } else {
            item.quantidade = novaQtd;
        }

        exibirMensagem('');
        renderizarCarrinho();
    }

    function removerDoCarrinho(idProd) {
        carrinho = carrinho.filter((item) => Number(item.id_produto) !== Number(idProd));
        renderizarCarrinho();
    }

    function renderizarCarrinho() {
        if (!itensCarrinhoEl) return;

        if (carrinho.length === 0) {
            itensCarrinhoEl.innerHTML = '<p class="carrinho-vazio">Seu carrinho está vazio.</p>';
            if (totalItensEl) totalItensEl.textContent = '0';
            if (totalValorEl) totalValorEl.textContent = formatarMoeda(0);
            if (btnFinalizar) btnFinalizar.disabled = true;
            return;
        }

        itensCarrinhoEl.innerHTML = '';

        let somaItens = 0;
        let somaValor = 0;

        carrinho.forEach((item) => {
            const subtotal = item.preco * item.quantidade;
            somaItens += item.quantidade;
            somaValor += subtotal;

            const linha = document.createElement('div');
            linha.className = 'carrinho-item';

            linha.innerHTML = `
                <div class="carrinho-item-info">
                    <strong>${item.produto}</strong>
                    <span>${formatarMoeda(item.preco)} un. • Subtotal: ${formatarMoeda(subtotal)}</span>
                </div>
                <div class="carrinho-item-controles">
                    <button type="button" class="btn-qtd btn-menos" aria-label="Diminuir quantidade">-</button>
                    <span class="qtd-valor">${item.quantidade}</span>
                    <button type="button" class="btn-qtd btn-mais" aria-label="Aumentar quantidade">+</button>
                    <button type="button" class="btn-remover" aria-label="Remover item">✕</button>
                </div>
            `;

            linha.querySelector('.btn-menos').addEventListener('click', () => alterarQuantidade(item.id_produto, -1));
            linha.querySelector('.btn-mais').addEventListener('click', () => alterarQuantidade(item.id_produto, 1));
            linha.querySelector('.btn-remover').addEventListener('click', () => removerDoCarrinho(item.id_produto));

            itensCarrinhoEl.appendChild(linha);
        });

        if (totalItensEl) totalItensEl.textContent = String(somaItens);
        if (totalValorEl) totalValorEl.textContent = formatarMoeda(somaValor);
        if (btnFinalizar) btnFinalizar.disabled = false;
    }

    function renderizarCatalogo() {
        if (!gridCompras) return;

        gridCompras.innerHTML = '';

        if (!produtosCatalogo || produtosCatalogo.length === 0) {
            gridCompras.innerHTML = '<p class="vitrine-vazio">Nenhum produto disponível no momento.</p>';
            return;
        }

        produtosCatalogo.forEach((item) => {
            const card = document.createElement('article');
            card.className = 'card-produto card-compra';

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
            preco.textContent = formatarMoeda(item.preco);

            const estoque = document.createElement('span');
            estoque.className = 'card-produto-estoque';
            const qtdEstoque = Number(item.quantidade ?? 0);
            estoque.textContent = qtdEstoque > 0 ? `Disponível: ${qtdEstoque}` : 'Esgotado';

            const btnAdd = document.createElement('button');
            btnAdd.type = 'button';
            btnAdd.className = 'btn-primary btn-add-carrinho';
            btnAdd.textContent = qtdEstoque > 0 ? 'Adicionar ao Carrinho' : 'Sem Estoque';
            btnAdd.disabled = qtdEstoque <= 0;
            btnAdd.addEventListener('click', () => adicionarAoCarrinho(item));

            corpo.appendChild(titulo);
            corpo.appendChild(preco);
            corpo.appendChild(estoque);
            corpo.appendChild(btnAdd);

            card.appendChild(img);
            card.appendChild(corpo);
            gridCompras.appendChild(card);
        });
    }

    async function carregarProdutos() {
        const cliente = obterClienteSupabase();
        if (!cliente) {
            gridCompras.innerHTML = '<p class="vitrine-vazio">Conexão com o banco não inicializada.</p>';
            exibirMensagem('Verifique js/conectar.js e o SDK do Supabase.');
            return;
        }

        try {
            const { data, error } = await cliente
                .from('produtos')
                .select('id_produto, produto, quantidade, preco, imagem')
                .order('produto', { ascending: true });

            if (error) {
                console.error('Erro ao buscar produtos:', error);
                gridCompras.innerHTML = '<p class="vitrine-vazio">Erro ao carregar produtos.</p>';
                exibirMensagem('Erro ao carregar produtos: ' + error.message);
                return;
            }

            produtosCatalogo = data || [];
            renderizarCatalogo();
        } catch (err) {
            console.error('Erro inesperado ao carregar produtos:', err);
            gridCompras.innerHTML = '<p class="vitrine-vazio">Erro inesperado ao carregar produtos.</p>';
        }
    }

    // Finaliza a compra inserindo cada item do carrinho na tabela 'vendas'
    // Colunas enviadas: id_usuario, id_produto, quantidade (id_vendas e created_at são automáticos)
    if (btnFinalizar) {
        btnFinalizar.addEventListener('click', async () => {
            if (carrinho.length === 0) {
                exibirMensagem('Adicione pelo menos um produto ao carrinho antes de finalizar.');
                return;
            }

            const cliente = obterClienteSupabase();
            if (!cliente) {
                exibirMensagem('Conexão com o banco não inicializada.');
                return;
            }

            const registrosVenda = carrinho.map((item) => ({
                id_usuario: Number(usuarioLogado.id),
                id_produto: Number(item.id_produto),
                quantidade: Number(item.quantidade)
            }));

            btnFinalizar.disabled = true;
            btnFinalizar.textContent = 'Finalizando...';
            exibirMensagem('');

            try {
                const { error } = await cliente
                    .from('vendas')
                    .insert(registrosVenda)
                    .select();

                if (error) {
                    console.error('Erro ao inserir venda:', error);
                    exibirMensagem('Erro ao finalizar compra: ' + error.message);
                    btnFinalizar.disabled = false;
                    btnFinalizar.textContent = 'Finalizar Compra';
                    return;
                }

                carrinho = [];
                renderizarCarrinho();
                await carregarProdutos();

                exibirMensagem('Compra finalizada e registrada em vendas com sucesso!', '#15803d');
            } catch (err) {
                console.error('Erro inesperado ao finalizar compra:', err);
                exibirMensagem('Ocorreu um erro inesperado ao finalizar a compra.');
            } finally {
                if (carrinho.length > 0) {
                    btnFinalizar.disabled = false;
                }
                btnFinalizar.textContent = 'Finalizar Compra';
            }
        });
    }

    carregarProdutos();
    renderizarCarrinho();
});