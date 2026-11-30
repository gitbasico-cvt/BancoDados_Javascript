// js/venda.js
// Responsável por carregar usuários e produtos e registar vendas na tabela 'vendas'

document.addEventListener('DOMContentLoaded', () => {
    const formVenda = document.getElementById('form-venda');
    const selectUsuario = document.getElementById('id_usuario');
    const selectProduto = document.getElementById('id_produto');
    const btnCadastrarVenda = document.getElementById('btn-cadastrar-venda');
    const btnVoltar = document.getElementById('btn-voltar');
    const mensagem = document.getElementById('mensagem');

    function exibirMensagem(texto, cor = '#b91c1c') {
        if (!mensagem) return;
        mensagem.textContent = texto;
        mensagem.style.color = cor;
    }

    function obterClienteSupabase() {
        if (typeof _supabase !== 'undefined' && _supabase) {
            return _supabase;
        }
        return null;
    }

    function obterIdUsuarioLogado() {
        try {
            const salvo = localStorage.getItem('usuarioLogado');
            if (!salvo) return null;
            const usuario = JSON.parse(salvo);
            return usuario && usuario.id ? Number(usuario.id) : null;
        } catch (err) {
            console.warn('Não foi possível ler usuarioLogado do localStorage:', err);
            return null;
        }
    }

    // Carrega os usuários da tabela 'usuario' para o campo <select id="id_usuario">
    async function carregarUsuarios() {
        if (!selectUsuario) return;

        const cliente = obterClienteSupabase();
        if (!cliente) {
            selectUsuario.innerHTML = '<option value="">Erro de conexão</option>';
            exibirMensagem('Erro de conexão com o Supabase.');
            return;
        }

        try {
            const { data, error } = await cliente
                .from('usuario')
                .select('id, nome, login')
                .order('nome', { ascending: true });

            if (error) {
                console.error('Erro ao carregar usuários:', error);
                selectUsuario.innerHTML = '<option value="">Erro ao carregar usuários</option>';
                exibirMensagem('Erro ao buscar usuários: ' + error.message);
                return;
            }

            selectUsuario.innerHTML = '<option value="">Selecione um usuário</option>';

            if (!data || data.length === 0) {
                selectUsuario.innerHTML = '<option value="">Nenhum usuário cadastrado</option>';
                return;
            }

            const idLogado = obterIdUsuarioLogado();

            data.forEach((usuario) => {
                const option = document.createElement('option');
                option.value = usuario.id;
                const rotulo = usuario.nome ? `${usuario.nome} (${usuario.login})` : usuario.login;
                option.textContent = `${rotulo} (#${usuario.id})`;

                if (idLogado && Number(usuario.id) === idLogado) {
                    option.selected = true;
                }

                selectUsuario.appendChild(option);
            });
        } catch (err) {
            console.error('Erro inesperado ao carregar usuários:', err);
            selectUsuario.innerHTML = '<option value="">Erro ao carregar usuários</option>';
        }
    }

    // Carrega os produtos da tabela 'produtos' para o campo <select id="id_produto">
    async function carregarProdutos() {
        if (!selectProduto) return;

        const cliente = obterClienteSupabase();
        if (!cliente) {
            selectProduto.innerHTML = '<option value="">Erro de conexão</option>';
            exibirMensagem('Erro de conexão com o Supabase.');
            return;
        }

        try {
            const { data, error } = await cliente
                .from('produtos')
                .select('id_produto, produto, quantidade')
                .order('produto', { ascending: true });

            if (error) {
                console.error('Erro ao carregar produtos:', error);
                selectProduto.innerHTML = '<option value="">Erro ao carregar produtos</option>';
                exibirMensagem('Erro ao buscar produtos: ' + error.message);
                return;
            }

            selectProduto.innerHTML = '<option value="">Selecione um produto</option>';

            if (!data || data.length === 0) {
                selectProduto.innerHTML = '<option value="">Nenhum produto cadastrado</option>';
                return;
            }

            data.forEach((item) => {
                const option = document.createElement('option');
                option.value = item.id_produto;
                option.textContent = `${item.produto} (Estoque: ${item.quantidade})`;
                selectProduto.appendChild(option);
            });
        } catch (err) {
            console.error('Erro inesperado ao carregar produtos:', err);
            selectProduto.innerHTML = '<option value="">Erro ao carregar produtos</option>';
        }
    }

    carregarUsuarios();
    carregarProdutos();

    if (formVenda) {
        formVenda.addEventListener('submit', async (event) => {
            event.preventDefault();

            const cliente = obterClienteSupabase();
            if (!cliente) {
                exibirMensagem('Conexão com o banco não inicializada.');
                return;
            }

            const idUsuario = Number(selectUsuario.value);
            const idProduto = Number(selectProduto.value);
            const quantidade = parseInt(document.getElementById('quantidade').value, 10);

            if (!idUsuario || !idProduto || !quantidade || quantidade <= 0) {
                exibirMensagem('Preencha o usuário, o produto e uma quantidade válida.');
                return;
            }

            // id_vendas e created_at são gerados automaticamente no banco
            const novaVenda = {
                id_usuario: idUsuario,
                id_produto: idProduto,
                quantidade: quantidade
            };

            btnCadastrarVenda.disabled = true;
            btnCadastrarVenda.textContent = 'A registar...';
            exibirMensagem('');

            try {
                const { error } = await cliente
                    .from('vendas')
                    .insert([novaVenda])
                    .select();

                if (error) {
                    console.error('Erro ao registar venda:', error);
                    exibirMensagem('Erro ao salvar venda: ' + error.message);
                    return;
                }

                exibirMensagem('Venda registada com sucesso!', '#15803d');
                formVenda.reset();
                await carregarUsuarios();
                await carregarProdutos();
            } catch (err) {
                console.error('Erro inesperado ao registar venda:', err);
                exibirMensagem('Ocorreu um erro inesperado ao registar a venda.');
            } finally {
                btnCadastrarVenda.disabled = false;
                btnCadastrarVenda.textContent = 'Registar Venda';
            }
        });
    }

    if (btnVoltar) {
        btnVoltar.addEventListener('click', () => {
            window.location.href = 'index.html';
        });
    }
});