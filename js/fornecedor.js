// js/fornecedor.js
// Responsável pelo cadastro de fornecedores na tabela 'fornecedor' e preenchimento automático via CEP

const formFornecedor = document.getElementById('form-fornecedor');
const btnCadastrarFornecedor = document.getElementById('btn-cadastrar-fornecedor');
const btnVoltar = document.getElementById('btn-voltar');
const mensagem = document.getElementById('mensagem');

// Ativa a busca automática de CEP preenchendo endereço e bairro e focando o número
if (typeof configurarBuscaCep === 'function') {
    configurarBuscaCep({
        cepId: 'cep',
        enderecoId: 'endereco',
        bairroId: 'bairro',
        numeroId: 'numero',
        mensagemId: 'mensagem'
    });
}

if (formFornecedor) {
    formFornecedor.addEventListener('submit', async (event) => {
        event.preventDefault();

        // Coleta e limpa os valores dos campos da tabela 'fornecedor'
        const novoFornecedor = {
            nome: document.getElementById('nome').value.trim(),
            cnpj: document.getElementById('cnpj').value.trim(),
            fone: document.getElementById('fone').value.trim(),
            cep: document.getElementById('cep').value.trim(),
            endereco: document.getElementById('endereco').value.trim(),
            bairro: document.getElementById('bairro').value.trim(),
            numero: document.getElementById('numero').value.trim(),
            email: document.getElementById('email').value.trim().toLowerCase()
        };

        if (typeof _supabase === 'undefined' || !_supabase) {
            mensagem.textContent = 'Conexão com o banco não inicializada.';
            mensagem.style.color = '#b91c1c';
            return;
        }

        btnCadastrarFornecedor.disabled = true;
        btnCadastrarFornecedor.textContent = 'Cadastrando...';
        mensagem.textContent = '';

        try {
            // Insere na tabela 'fornecedor' (id_fornecedor e created_at são gerados automaticamente)
            const { data, error } = await _supabase
                .from('fornecedor')
                .insert([novoFornecedor])
                .select();

            if (error) {
                console.error('Erro ao cadastrar fornecedor:', error.message);

                // Tratamento amigável caso CNPJ ou e-mail sejam únicos
                if (error.code === '23505') {
                    mensagem.textContent = 'Já existe um fornecedor cadastrado com este CNPJ ou e-mail.';
                } else {
                    mensagem.textContent = 'Erro ao salvar fornecedor: ' + error.message;
                }
                mensagem.style.color = '#b91c1c';
                return;
            }

            mensagem.textContent = 'Fornecedor cadastrado com sucesso!';
            mensagem.style.color = '#15803d';
            formFornecedor.reset();
        } catch (err) {
            console.error('Erro inesperado:', err);
            mensagem.textContent = 'Ocorreu um erro inesperado ao cadastrar o fornecedor.';
            mensagem.style.color = '#b91c1c';
        } finally {
            btnCadastrarFornecedor.disabled = false;
            btnCadastrarFornecedor.textContent = 'Cadastrar Fornecedor';
        }
    });
}

if (btnVoltar) {
    btnVoltar.addEventListener('click', () => {
        window.location.href = 'index.html';
    });
}