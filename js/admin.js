// js/admin.js
// Painel administrativo: protege a rota para 'admin', lista produtos em tabela,
// mostra didaticamente como capturar o id_produto para atualizar.html,
// alterna a coluna booleana 'status' (Ativo / Inativo) em 'produtos'
// e gerencia fornecedores (tabela 'fornecedor') em modal com filtros "Ativos" e "Inativos"

document.addEventListener('DOMContentLoaded', () => {
    const infoAdmin = document.getElementById('info-admin');
    const btnSair = document.getElementById('btn-sair');
    const corpoTabela = document.getElementById('corpo-tabela-produtos');
    const painelIdDidatico = document.getElementById('painel-id-didatico');
    const mensagem = document.getElementById('mensagem');

    // Elementos do modal de fornecedores
    const btnAbrirModalFornecedores = document.getElementById('btn-abrir-modal-fornecedores');
    const modalFornecedores = document.getElementById('modal-fornecedores');
    const btnFecharModalFornecedores = document.getElementById('btn-fechar-modal-fornecedores');
    const btnFornecedoresAtivos = document.getElementById('btn-fornecedores-ativos');
    const btnFornecedoresInativos = document.getElementById('btn-fornecedores-inativos');
    const contadorFornecedores = document.getElementById('contador-fornecedores');
    const mensagemModalFornecedores = document.getElementById('mensagem-modal-fornecedores');
    const corpoTabelaFornecedores = document.getElementById('corpo-tabela-fornecedores');

    let produtosCache = [];
    let alternandoId = null;

    let fornecedoresCache = [];
    let filtroFornecedorAtual = 'ativos'; // 'ativos' | 'inativos'
    let alternandoFornecedorId = null;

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

    function exibirMensagemModal(texto, cor = '#b91c1c') {
        if (!mensagemModalFornecedores) return;
        mensagemModalFornecedores.textContent = texto;
        mensagemModalFornecedores.style.color = cor;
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

    function obterIdFornecedor(fornecedorObj) {
        if (!fornecedorObj) return null;
        return fornecedorObj.id_fornecedor ?? null;
    }

    function obterNomeFornecedor(fornecedorObj) {
        if (!fornecedorObj) return '—';
        return fornecedorObj.nome || '—';
    }

    function obterContatoFornecedor(fornecedorObj) {
        if (!fornecedorObj) return '—';
        const partes = [
            fornecedorObj.fone,
            fornecedorObj.email,
            fornecedorObj.cnpj
        ].filter((v) => v !== null && v !== undefined && String(v).trim() !== '');

        return partes.length > 0 ? partes.join(' • ') : '—';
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

    // --- Modal de Fornecedores (tabela 'fornecedor') ---

    function atualizarBotoesFiltroFornecedor() {
        if (btnFornecedoresAtivos) {
            btnFornecedoresAtivos.classList.toggle('ativo', filtroFornecedorAtual === 'ativos');
        }
        if (btnFornecedoresInativos) {
            btnFornecedoresInativos.classList.toggle('ativo', filtroFornecedorAtual === 'inativos');
        }
    }

    async function alternarStatusFornecedor(fornecedorObj) {
        const cliente = obterClienteSupabase();
        if (!cliente) {
            exibirMensagemModal('Conexão com o banco não inicializada.');
            return;
        }

        const idBruto = obterIdFornecedor(fornecedorObj);
        if (idBruto === null || idBruto === undefined) {
            exibirMensagemModal('Não foi possível identificar o id_fornecedor.');
            return;
        }

        const idNum = Number(idBruto);
        const filtroId = Number.isNaN(idNum) ? idBruto : idNum;
        const idComparacao = String(idBruto);

        if (alternandoFornecedorId === idComparacao) return;

        const statusAtual = normalizarStatus(fornecedorObj.status);
        const novoStatus = !statusAtual;
        const nomeExibicao = obterNomeFornecedor(fornecedorObj);

        alternandoFornecedorId = idComparacao;
        exibirMensagemModal('');
        renderizarListaFornecedores();

        try {
            const { error } = await cliente
                .from('fornecedor')
                .update({ status: novoStatus })
                .eq('id_fornecedor', filtroId);

            if (error) {
                console.error('Erro ao atualizar status do fornecedor:', error);
                exibirMensagemModal('Erro ao atualizar status: ' + error.message);
                return;
            }

            fornecedoresCache = fornecedoresCache.map((item) => {
                if (String(obterIdFornecedor(item)) === idComparacao) {
                    return { ...item, status: novoStatus };
                }
                return item;
            });

            const rotuloNovo = novoStatus ? 'Ativo' : 'Inativo';
            exibirMensagemModal(
                `Fornecedor "${nomeExibicao}" (#${idBruto}) agora está ${rotuloNovo}.`,
                '#15803d'
            );
        } catch (err) {
            console.error('Erro inesperado ao atualizar status do fornecedor:', err);
            exibirMensagemModal('Erro inesperado ao atualizar status do fornecedor.');
        } finally {
            alternandoFornecedorId = null;
            renderizarListaFornecedores();
        }
    }

    function criarLinhaFornecedor(fornecedorObj) {
        const tr = document.createElement('tr');
        const idBruto = obterIdFornecedor(fornecedorObj);
        const isAtivo = normalizarStatus(fornecedorObj.status);
        const estaSalvando = alternandoFornecedorId === String(idBruto);

        const rotuloStatus = isAtivo ? 'Ativo' : 'Inativo';
        const rotuloAcao = isAtivo ? 'Inativar' : 'Ativar';
        const classeBadge = isAtivo ? 'badge-ativo' : 'badge-inativo';
        const classeBotao = isAtivo ? 'btn-status-inativo' : 'btn-status-ativo';

        tr.innerHTML = `
            <td><strong>#${idBruto ?? '—'}</strong></td>
            <td>${obterNomeFornecedor(fornecedorObj)}</td>
            <td>${obterContatoFornecedor(fornecedorObj)}</td>
            <td><span class="badge-status ${classeBadge}">${rotuloStatus}</span></td>
            <td>
                <button
                    type="button"
                    class="btn-acao ${classeBotao}"
                    ${estaSalvando ? 'disabled' : ''}
                >
                    ${estaSalvando ? 'Salvando...' : rotuloAcao}
                </button>
            </td>
        `;

        const btnAcao = tr.querySelector('button');
        btnAcao.addEventListener('click', () => {
            alternarStatusFornecedor(fornecedorObj);
        });

        return tr;
    }

    function renderizarListaFornecedores() {
        atualizarBotoesFiltroFornecedor();

        if (!corpoTabelaFornecedores) return;

        const filtrados = fornecedoresCache.filter((item) => {
            const ativo = normalizarStatus(item.status);
            return filtroFornecedorAtual === 'ativos' ? ativo : !ativo;
        });

        if (contadorFornecedores) {
            const rotuloFiltro = filtroFornecedorAtual === 'ativos' ? 'ativo(s)' : 'inativo(s)';
            contadorFornecedores.textContent = `${filtrados.length} fornecedor(es) ${rotuloFiltro}`;
        }

        corpoTabelaFornecedores.innerHTML = '';

        if (filtrados.length === 0) {
            const vazioMsg =
                filtroFornecedorAtual === 'ativos'
                    ? 'Nenhum fornecedor ativo encontrado.'
                    : 'Nenhum fornecedor inativo encontrado.';
            corpoTabelaFornecedores.innerHTML = `<tr><td colspan="5" class="tabela-vazia">${vazioMsg}</td></tr>`;
            return;
        }

        filtrados.forEach((fornecedorObj) => {
            corpoTabelaFornecedores.appendChild(criarLinhaFornecedor(fornecedorObj));
        });
    }

    async function carregarFornecedoresModal() {
        if (!corpoTabelaFornecedores) return;

        const cliente = obterClienteSupabase();
        if (!cliente) {
            corpoTabelaFornecedores.innerHTML =
                '<tr><td colspan="5" class="tabela-vazia">Conexão com o banco não inicializada.</td></tr>';
            exibirMensagemModal('Verifique js/conectar.js e o SDK do Supabase.');
            return;
        }

        corpoTabelaFornecedores.innerHTML =
            '<tr><td colspan="5" class="tabela-vazia">Carregando fornecedores...</td></tr>';

        try {
            const { data, error } = await cliente
                .from('fornecedor')
                .select('id_fornecedor, nome, email, cnpj, fone, status')
                .order('id_fornecedor', { ascending: true });

            if (error) {
                console.error('Erro ao buscar fornecedores:', error);
                corpoTabelaFornecedores.innerHTML =
                    '<tr><td colspan="5" class="tabela-vazia">Erro ao carregar fornecedores.</td></tr>';
                exibirMensagemModal('Erro ao buscar fornecedores: ' + error.message);
                return;
            }

            fornecedoresCache = Array.isArray(data) ? data : [];
            renderizarListaFornecedores();
        } catch (err) {
            console.error('Erro inesperado ao carregar fornecedores:', err);
            corpoTabelaFornecedores.innerHTML =
                '<tr><td colspan="5" class="tabela-vazia">Erro inesperado ao carregar fornecedores.</td></tr>';
            exibirMensagemModal('Erro inesperado ao carregar fornecedores.');
        }
    }

    function abrirModalFornecedores() {
        if (!modalFornecedores) return;
        filtroFornecedorAtual = 'ativos';
        exibirMensagemModal('');
        modalFornecedores.classList.remove('oculto');
        carregarFornecedoresModal();
    }

    function fecharModalFornecedores() {
        if (!modalFornecedores) return;
        modalFornecedores.classList.add('oculto');
        exibirMensagemModal('');
    }

    if (btnAbrirModalFornecedores) {
        btnAbrirModalFornecedores.addEventListener('click', abrirModalFornecedores);
    }

    if (btnFecharModalFornecedores) {
        btnFecharModalFornecedores.addEventListener('click', fecharModalFornecedores);
    }

    if (modalFornecedores) {
        modalFornecedores.addEventListener('click', (event) => {
            if (event.target === modalFornecedores) {
                fecharModalFornecedores();
            }
        });
    }

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && modalFornecedores && !modalFornecedores.classList.contains('oculto')) {
            fecharModalFornecedores();
        }
    });

    if (btnFornecedoresAtivos) {
        btnFornecedoresAtivos.addEventListener('click', () => {
            filtroFornecedorAtual = 'ativos';
            exibirMensagemModal('');
            renderizarListaFornecedores();
        });
    }

    if (btnFornecedoresInativos) {
        btnFornecedoresInativos.addEventListener('click', () => {
            filtroFornecedorAtual = 'inativos';
            exibirMensagemModal('');
            renderizarListaFornecedores();
        });
    }

    carregarProdutosTabela();
});
