// js/produto.js
// Responsável por carregar apenas fornecedores ativos (status !== false)
// e cadastrar produtos na tabela 'produtos'

const formProduto = document.getElementById('form-produto');
const selectFornecedor = document.getElementById('id_fornecedor');
const btnCadastrarProduto = document.getElementById('btn-cadastrar-produto');
const btnVoltar = document.getElementById('btn-voltar');
const mensagem = document.getElementById('mensagem');

// Retorna false apenas quando status for explicitamente false (inativo);
// true ou null/undefined (registros antigos sem status) são tratados como ativos
function fornecedorEstaAtivo(fornecedor) {
    if (!fornecedor) return false;
    const st = fornecedor.status;
    if (st === false || st === 'false' || st === 0) {
        return false;
    }
    return true;
}

// Carrega apenas os fornecedores ativos da tabela 'fornecedor' para o campo <select>
async function carregarFornecedores() {
    if (!selectFornecedor) return;

    if (typeof _supabase === 'undefined' || !_supabase) {
        selectFornecedor.innerHTML = '<option value="">Erro de conexão</option>';
        return;
    }

    try {
        const { data, error } = await _supabase
            .from('fornecedor')
            .select('id_fornecedor, nome, status')
            .not('status', 'is', false)
            .order('nome', { ascending: true });

        if (error) {
            console.error('Erro ao carregar fornecedores:', error.message);
            selectFornecedor.innerHTML = '<option value="">Erro ao carregar fornecedores</option>';
            return;
        }

        const fornecedoresAtivos = (data || []).filter((f) => fornecedorEstaAtivo(f));

        selectFornecedor.innerHTML = '<option value="">Selecione um fornecedor</option>';

        if (fornecedoresAtivos.length === 0) {
            selectFornecedor.innerHTML = '<option value="">Nenhum fornecedor ativo disponível</option>';
            return;
        }

        fornecedoresAtivos.forEach((fornecedor) => {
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
            imagem: valorImagem !== '' ? valorImagem : null,
            status: true
        };

        if (!novoProduto.id_fornecedor) {
            mensagem.textContent = 'Selecione um fornecedor ativo antes de cadastrar o produto.';
            mensagem.style.color = '#b91c1c';
            return;
        }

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