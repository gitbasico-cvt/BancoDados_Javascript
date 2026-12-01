// js/produto.js
// Responsável por carregar fornecedores e cadastrar produtos na tabela 'produtos'

const formProduto = document.getElementById('form-produto');
const selectFornecedor = document.getElementById('id_fornecedor');
const btnCadastrarProduto = document.getElementById('btn-cadastrar-produto');
const btnVoltar = document.getElementById('btn-voltar');
const mensagem = document.getElementById('mensagem');

// Carrega os fornecedores cadastrados na tabela 'fornecedor' para o campo <select>
async function carregarFornecedores() {
    if (!selectFornecedor) return;

    if (typeof _supabase === 'undefined' || !_supabase) {
        selectFornecedor.innerHTML = '<option value="">Erro de conexão</option>';
        return;
    }

    try {
        const { data, error } = await _supabase
            .from('fornecedor')
            .select('id_fornecedor, nome')
            .order('nome', { ascending: true });

        if (error) {
            console.error('Erro ao carregar fornecedores:', error.message);
            selectFornecedor.innerHTML = '<option value="">Erro ao carregar fornecedores</option>';
            return;
        }

        selectFornecedor.innerHTML = '<option value="">Selecione um fornecedor</option>';

        if (!data || data.length === 0) {
            selectFornecedor.innerHTML = '<option value="">Nenhum fornecedor cadastrado</option>';
            return;
        }

        data.forEach((fornecedor) => {
            const option = document.createElement('option');
            option.value = fornecedor.id_fornecedor;
            option.textContent = `${fornecedor.nome} (#${fornecedor.id_fornecedor})`;
            selectFornecedor.appendChild(option);
        });
    } catch (err) {
        console.error('Erro inesperado ao buscar fornecedores:', err);
        selectFornecedor.innerHTML = '<option value="">Erro ao carregar fornecedores</option>';
    }
}

carregarFornecedores();

if (formProduto) {
    formProduto.addEventListener('submit', async (event) => {
        event.preventDefault();

        const valorImagem = document.getElementById('imagem').value.trim();

        // Coleta e converte os valores conforme os tipos da tabela 'produtos'
        const novoProduto = {
            produto: document.getElementById('produto').value.trim(),
            id_fornecedor: Number(document.getElementById('id_fornecedor').value),
            quantidade: parseInt(document.getElementById('quantidade').value, 10),
            lote: parseInt(document.getElementById('lote').value, 10),
            validade: document.getElementById('validade').value,
            preco: parseFloat(document.getElementById('preco').value),
            imagem: valorImagem !== '' ? valorImagem : null
        };

        if (typeof _supabase === 'undefined' || !_supabase) {
            mensagem.textContent = 'Conexão com o banco não inicializada.';
            mensagem.style.color = '#b91c1c';
            return;
        }

        btnCadastrarProduto.disabled = true;
        btnCadastrarProduto.textContent = 'Cadastrando...';
        mensagem.textContent = '';

        try {
            // Insere na tabela 'produtos' (id_produto e created_at são gerados automaticamente)
            const { data, error } = await _supabase
                .from('produtos')
                .insert([novoProduto])
                .select();

            if (error) {
                console.error('Erro ao cadastrar produto:', error.message);
                mensagem.textContent = 'Erro ao salvar produto: ' + error.message;
                mensagem.style.color = '#b91c1c';
                return;
            }

            mensagem.textContent = 'Produto cadastrado com sucesso!';
            mensagem.style.color = '#15803d';
            formProduto.reset();
            carregarFornecedores();
        } catch (err) {
            console.error('Erro inesperado:', err);
            mensagem.textContent = 'Ocorreu um erro inesperado ao cadastrar o produto.';
            mensagem.style.color = '#b91c1c';
        } finally {
            btnCadastrarProduto.disabled = false;
            btnCadastrarProduto.textContent = 'Cadastrar Produto';
        }
    });
}

if (btnVoltar) {
    btnVoltar.addEventListener('click', () => {
        window.location.href = 'admin.html';
    });
}