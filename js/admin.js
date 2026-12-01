// js/admin.js
// Painel administrativo: protege a rota para 'admin', lista produtos em tabela
// e mostra didaticamente como capturar o id_produto para atualizar.html e deletar.html

document.addEventListener('DOMContentLoaded', () => {
    const infoAdmin = document.getElementById('info-admin');
    const btnSair = document.getElementById('btn-sair');
    const corpoTabela = document.getElementById('corpo-tabela-produtos');
    const painelIdDidatico = document.getElementById('painel-id-didatico');
    const mensagem = document.getElementById('mensagem');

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
            return JSON.parse(raw);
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

    function formatarData(dataIso) {
        if (!dataIso) return '—';
        const partes = String(dataIso).split('-');
        if (partes.length === 3) {
            return `${partes[2]}/${partes[1]}/${partes[0]}`;
        }
        return dataIso;
    }

    // PASSO 0 (Segurança): Garante que apenas usuário com perfil 'admin' acesse admin.html
    const usuario = obterUsuarioLogado();
    if (!usuario) {
        window.location.href = 'login.html';
        return;
    }

    const perfil = String(usuario.perfil || '').trim().toLowerCase();
    if (perfil !== 'admin') {
        window.location.href = 'compras.html';
        return;
    }

    if (infoAdmin) {
        const nomeExibicao = usuario.nome || usuario.login || 'Administrador';
        infoAdmin.textContent = `Administrador: ${nomeExibicao} (perfil: admin)`;
    }

    if (btnSair) {
        btnSair.addEventListener('click', () => {
            localStorage.removeItem('usuarioLogado');
            window.location.href = 'login.html';
        });
    }

    /**
     * PASSO 2 & 3 (Didático): Recebe o ID do produto clicado e a página destino
     * ('atualizar.html' ou 'deletar.html'), mostra na tela como o ID foi capturado
     * e envia o ID na URL via query string (?id=...).
     */
    function prepararAcaoPorId(paginaDestino, produtoObj) {
        // Garante que estamos trabalhando com o número/identificador exato do registro
        const idProduto = produtoObj.id_produto;

        // Opcional didático: também salva no localStorage caso a turma prefira ler de lá
        try {
            localStorage.setItem('idProdutoSelecionado', String(idProduto));
        } catch (err) {
            console.warn('Não foi possível salvar idProdutoSelecionado:', err);
        }

        // Monta a URL com parâmetro de query: ex. atualizar.html?id=5
        const urlDestino = `${paginaDestino}?id=${encodeURIComponent(idProduto)}`;

        if (painelIdDidatico) {
            painelIdDidatico.innerHTML =
                `ID capturado: <strong>${idProduto}</strong> (${produtoObj.produto}) → ` +
                `Redirecionando para <code>${urlDestino}</code>...`;
        }

        window.location.href = urlDestino;
    }

    // PASSO 1 (Didático): Cria uma linha <tr> para cada produto vindo do Supabase
    // e liga cada botão ("Atualizar" / "Deletar") ao id_produto daquela linha.
    function criarLinhaProduto(item) {
        const tr = document.createElement('tr');

        // Guardamos também o ID no atributo data-id da linha para facilitar a leitura no DOM
        tr.dataset.idProduto = item.id_produto;

        tr.innerHTML = `
            <td><strong>#${item.id_produto}</strong></td>
            <td>${item.produto || '—'}</td>
            <td>${item.quantidade ?? 0}</td>
            <td>${item.lote ?? '—'}</td>
            <td>${formatarData(item.validade)}</td>
            <td>${formatarMoeda(item.preco)}</td>
            <td>${item.id_fornecedor ?? '—'}</td>
            <td class="celula-acoes">
                <button type="button" class="btn-acao btn-atualizar" data-id="${item.id_produto}">
                    Atualizar
                </button>
                <button type="button" class="btn-acao btn-deletar" data-id="${item.id_produto}">
                    Deletar
                </button>
            </td>
        `;

        // Captura o botão "Atualizar" desta linha específica
        const btnAtualizar = tr.querySelector('.btn-atualizar');
        btnAtualizar.addEventListener('click', () => {
            // Aqui pegamos o ID direto do objeto (ou poderíamos ler btnAtualizar.dataset.id)
            prepararAcaoPorId('atualizar.html', item);
        });

        // Captura o botão "Deletar" desta linha específica
        const btnDeletar = tr.querySelector('.btn-deletar');
        btnDeletar.addEventListener('click', () => {
            prepararAcaoPorId('deletar.html', item);
        });

        return tr;
    }

    async function carregarProdutosTabela() {
        if (!corpoTabela) return;

        const cliente = obterClienteSupabase();
        if (!cliente) {
            corpoTabela.innerHTML = '<tr><td colspan="8" class="tabela-vazia">Conexão com o banco não inicializada.</td></tr>';
            exibirMensagem('Verifique js/conectar.js e o SDK do Supabase.');
            return;
        }

        try {
            const { data, error } = await cliente
                .from('produtos')
                .select('id_produto, produto, quantidade, lote, validade, id_fornecedor, preco')
                .order('id_produto', { ascending: true });

            if (error) {
                console.error('Erro ao buscar produtos:', error);
                corpoTabela.innerHTML = '<tr><td colspan="8" class="tabela-vazia">Erro ao carregar produtos.</td></tr>';
                exibirMensagem('Erro ao buscar produtos: ' + error.message);
                return;
            }

            corpoTabela.innerHTML = '';

            if (!data || data.length === 0) {
                corpoTabela.innerHTML = '<tr><td colspan="8" class="tabela-vazia">Nenhum produto cadastrado na tabela produtos.</td></tr>';
                return;
            }

            data.forEach((item) => {
                corpoTabela.appendChild(criarLinhaProduto(item));
            });
        } catch (err) {
            console.error('Erro inesperado ao carregar tabela:', err);
            corpoTabela.innerHTML = '<tr><td colspan="8" class="tabela-vazia">Erro inesperado ao carregar produtos.</td></tr>';
        }
    }

    carregarProdutosTabela();
});