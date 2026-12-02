// js/admin.js
// Painel administrativo: protege a rota para 'admin', lista produtos em tabela,
// mostra didaticamente como capturar o id_produto para atualizar.html
// e alterna a coluna booleana 'status' (Ativo / Inativo) via UPDATE no Supabase

document.addEventListener('DOMContentLoaded', () => {
    const infoAdmin = document.getElementById('info-admin');
    const btnSair = document.getElementById('btn-sair');
    const corpoTabela = document.getElementById('corpo-tabela-produtos');
    const painelIdDidatico = document.getElementById('painel-id-didatico');
    const mensagem = document.getElementById('mensagem');

    let produtosCache = [];
    let alternandoId = null;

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
        const partes = String(dataIso).slice(0, 10).split('-');
        if (partes.length === 3) {
            return `${partes[2]}/${partes[1]}/${partes[0]}`;
        }
        return dataIso;
    }

    // Normaliza coluna 'status' (bool): se vier null/undefined em registro antigo, considera true (Ativo)
    function normalizarStatus(valorStatus) {
        if (valorStatus === false || valorStatus === 'false' || valorStatus === 0) {
            return false;
        }
        return true;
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

    function prepararAtualizacaoPorId(produtoObj) {
        const idProduto = produtoObj.id_produto;

        try {
            localStorage.setItem('idProdutoSelecionado', String(idProduto));
        } catch (err) {
            console.warn('Não foi possível salvar idProdutoSelecionado:', err);
        }

        const urlDestino = `atualizar.html?id=${encodeURIComponent(idProduto)}`;

        if (painelIdDidatico) {
            painelIdDidatico.innerHTML =
                `ID capturado: <strong>${idProduto}</strong> (${produtoObj.produto}) → ` +
                `Redirecionando para <code>${urlDestino}</code>...`;
        }

        window.location.href = urlDestino;
    }

    // Atualiza apenas a coluna 'status' (bool) na tabela 'produtos' (sem executar DELETE)
    async function alternarStatusProduto(produtoObj) {
        const cliente = obterClienteSupabase();
        if (!cliente) {
            exibirMensagem('Conexão com o banco não inicializada.');
            return;
        }

        const idNum = Number(produtoObj.id_produto);
        if (!idNum || alternandoId === idNum) return;

        const statusAtual = normalizarStatus(produtoObj.status);
        const novoStatus = !statusAtual;

        alternandoId = idNum;
        exibirMensagem('');
        renderizarTabela();

        try {
            const { error } = await cliente
                .from('produtos')
                .update({ status: novoStatus })
                .eq('id_produto', idNum);

            if (error) {
                console.error('Erro ao atualizar status do produto:', error);
                exibirMensagem('Erro ao atualizar status: ' + error.message);
                return;
            }

            produtosCache = produtosCache.map((item) => {
                if (Number(item.id_produto) === idNum) {
                    return { ...item, status: novoStatus };
                }
                return item;
            });

            const rotuloNovo = novoStatus ? 'Ativo' : 'Inativo';

            if (painelIdDidatico) {
                painelIdDidatico.innerHTML =
                    `Produto <strong>#${idNum}</strong> (${produtoObj.produto}) atualizado via ` +
                    `<code>UPDATE produtos SET status = ${novoStatus}</code> → Status atual: <strong>${rotuloNovo}</strong>.`;
            }

            exibirMensagem(
                `Produto "${produtoObj.produto}" (#${idNum}) agora está ${rotuloNovo}.`,
                '#15803d'
            );
        } catch (err) {
            console.error('Erro inesperado ao atualizar status:', err);
            exibirMensagem('Erro inesperado ao atualizar o status do produto.');
        } finally {
            alternandoId = null;
            renderizarTabela();
        }
    }

    function criarLinhaProduto(item) {
        const tr = document.createElement('tr');
        const idProd = Number(item.id_produto);
        const isAtivo = normalizarStatus(item.status);
        const estaSalvando = alternandoId === idProd;

        tr.dataset.idProduto = idProd;

        const rotuloStatus = isAtivo ? 'Ativo' : 'Inativo';
        const classeBadge = isAtivo ? 'badge-ativo' : 'badge-inativo';
        const classeBotaoStatus = isAtivo ? 'btn-status-ativo' : 'btn-status-inativo';

        tr.innerHTML = `
            <td><strong>#${item.id_produto}</strong></td>
            <td>${item.produto || '—'}</td>
            <td>${item.quantidade ?? 0}</td>
            <td>${item.lote ?? '—'}</td>
            <td>${formatarData(item.validade)}</td>
            <td>${formatarMoeda(item.preco)}</td>
            <td>${item.id_fornecedor ?? '—'}</td>
            <td><span class="badge-status ${classeBadge}">${rotuloStatus}</span></td>
            <td class="celula-acoes">
                <button type="button" class="btn-acao btn-atualizar" data-id="${item.id_produto}">
                    Atualizar
                </button>
                <button type="button" class="btn-acao btn-status ${classeBotaoStatus}" data-id="${item.id_produto}" ${estaSalvando ? 'disabled' : ''}>
                    ${estaSalvando ? 'Salvando...' : rotuloStatus}
                </button>
            </td>
        `;

        const btnAtualizar = tr.querySelector('.btn-atualizar');
        btnAtualizar.addEventListener('click', () => {
            prepararAtualizacaoPorId(item);
        });

        const btnStatus = tr.querySelector('.btn-status');
        btnStatus.addEventListener('click', () => {
            alternarStatusProduto(item);
        });

        return tr;
    }

    function renderizarTabela() {
        if (!corpoTabela) return;

        corpoTabela.innerHTML = '';

        if (!produtosCache || produtosCache.length === 0) {
            corpoTabela.innerHTML = '<tr><td colspan="9" class="tabela-vazia">Nenhum produto cadastrado na tabela produtos.</td></tr>';
            return;
        }

        produtosCache.forEach((item) => {
            corpoTabela.appendChild(criarLinhaProduto(item));
        });
    }

    async function carregarProdutosTabela() {
        if (!corpoTabela) return;

        const cliente = obterClienteSupabase();
        if (!cliente) {
            corpoTabela.innerHTML = '<tr><td colspan="9" class="tabela-vazia">Conexão com o banco não inicializada.</td></tr>';
            exibirMensagem('Verifique js/conectar.js e o SDK do Supabase.');
            return;
        }

        try {
            const { data, error } = await cliente
                .from('produtos')
                .select('id_produto, produto, quantidade, lote, validade, id_fornecedor, preco, status')
                .order('id_produto', { ascending: true });

            if (error) {
                console.error('Erro ao buscar produtos:', error);
                corpoTabela.innerHTML = '<tr><td colspan="9" class="tabela-vazia">Erro ao carregar produtos.</td></tr>';
                exibirMensagem('Erro ao buscar produtos: ' + error.message);
                return;
            }

            produtosCache = data || [];
            renderizarTabela();
        } catch (err) {
            console.error('Erro inesperado ao carregar tabela:', err);
            corpoTabela.innerHTML = '<tr><td colspan="9" class="tabela-vazia">Erro inesperado ao carregar produtos.</td></tr>';
        }
    }

    carregarProdutosTabela();
});